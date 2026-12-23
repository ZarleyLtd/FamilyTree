/**
 * Change history, undo, deleted items and the "has anything changed?" check.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import {
  loadPerson,
  loadVitals,
  parseGenDate,
  refreshPersonCache,
  setVital,
  type Vitals,
  writeLog,
} from "./genealogy.ts";
import { deleteObject, loadItem, restoreLinks } from "./media.ts";
import { undoMerge } from "./merge.ts";
import { isEmpty, type LinkDiff, reviveFamily, undoLinks } from "./structure.ts";
import { type Auth, inTx, lockTree, requireAdmin, requireId, type Row, statusErr } from "./util.ts";

const FIELDS: Record<string, [string, string][]> = {
  persons: [
    ["given_names", "Given names"], ["surname", "Surname"], ["birth_surname", "Birth surname"],
    ["nickname", "Nickname"], ["suffix", "Suffix"], ["sex", "Sex"], ["is_living", "Living"], ["bio", "About"],
  ],
  events: [["type", "Type"], ["title", "Title"], ["date_text", "Date"], ["place_text", "Place"], ["description", "Details"]],
  media: [["kind", "Kind"], ["title", "Title"], ["caption", "Caption"], ["dateText", "Date"], ["placeText", "Place"]],
  notes: [["kind", "Kind"], ["body", "Text"], ["done_at", "Done"]],
  families: [["relationship_type", "Relationship"], ["status", "Status"], ["notes", "Notes"]],
  contributors: [["displayName", "Display name"], ["role", "Role"], ["disabled", "Disabled"]],
  trees: [["name", "Name"], ["homePersonId", "Starting person"], ["livingAgeLimit", "Age assumed to have died"]],
};
const TABLE_TITLES: Record<string, string> = {
  persons: "person", events: "event", media: "photo", notes: "note", families: "family group",
};

const obj = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? v as Row : {});
const plain = (v: unknown) => (v == null || v === "" ? null : v instanceof Date ? v.toISOString() : v);
const linksOf = (row: Row) => obj(row.after)._links as LinkDiff | undefined;

/** Personal dates and places kept beside a person's own columns. Older entries only have the short form. */
function vitalRows(before: Row, after: Row) {
  const b = before._vitals as Vitals | undefined;
  const a = after._vitals as Vitals | undefined;
  const out: { label: string; before: unknown; after: unknown }[] = [];
  const add = (label: string, x: unknown, y: unknown) => {
    if (plain(x) !== plain(y)) out.push({ label, before: plain(x), after: plain(y) });
  };
  if (a || b) {
    for (const [k, label] of [["birth", "Birth"], ["death", "Death"]] as const) {
      add(label + " date", b?.[k]?.dateText, a?.[k]?.dateText);
      add(label + " place", b?.[k]?.placeText, a?.[k]?.placeText);
    }
  } else {
    add("Birth date", before.birth_date_text, after.birth_date_text);
    add("Birth place", before.birth_place_short, after.birth_place_short);
    add("Death date", before.death_date_text, after.death_date_text);
    add("Death place", before.death_place_short, after.death_place_short);
  }
  return out;
}

export function describe(row: Row) {
  const before = obj(row.before);
  const after = obj(row.after);
  const out: { label: string; before: unknown; after: unknown }[] = [];
  for (const [key, label] of FIELDS[String(row.target_type)] || []) {
    // An entry about family links carries ids, not these fields.
    if (!(key in before) && !(key in after)) continue;
    const x = plain(before[key]);
    const y = plain(after[key]);
    if (x !== y) out.push({ label, before: x, after: y });
  }
  if (row.target_type === "persons" && ("given_names" in before || "given_names" in after)) {
    out.push(...vitalRows(before, after));
  }
  return out;
}

/** Why this change can't be undone, or null when it can. */
export function undoBlock(row: Row): string | null {
  const type = String(row.target_type);
  const action = String(row.action);
  const before = obj(row.before);
  const after = obj(row.after);
  if (row.reverted_by != null) return "Already undone";
  if (after._purged) return "Deleted forever";
  if (!TABLE_TITLES[type]) return "This kind of change can't be undone here";
  if (action === "revert" || action === "restore") return "This is already an undo. Make the change again instead.";
  if (action === "merge") return after._merge ? null : "This kind of change can't be undone";
  const links = linksOf(row);
  if (links && !isEmpty(links)) return null;
  const old = "Made before undo was available";
  if (action === "delete") return null;
  if (action === "create" || action === "upload") return type === "families" ? old : null;
  const key = { persons: "given_names", events: "type", media: "kind", notes: "body", families: "relationship_type" }[type]!;
  if (!(key in before) || !(key in after)) return type === "persons" || type === "families" ? old : "Nothing to undo";
  if (type === "families") return old;
  return null;
}

export async function changeLog(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const limit = Math.min(100, Math.max(1, Number(body.limit) || 30));
  const beforeId = Math.max(0, Math.floor(Number(body.beforeId) || 0));
  const targetId = body.targetId ? requireId(body.targetId, "targetId") : null;
  const r = await pg.queryObject<Row>`
    SELECT * FROM familytree.change_log
    WHERE tree_id = ${tree.id}::uuid
      AND (${String(beforeId)}::bigint = 0 OR id < ${String(beforeId)}::bigint)
      AND (${targetId}::uuid IS NULL OR target_id = ${targetId}::uuid)
    ORDER BY id DESC
    LIMIT ${limit + 1}
  `;
  const page = r.rows.slice(0, limit);
  return {
    changes: page.map((c) => {
      const block = undoBlock(c);
      return {
        id: Number(c.id),
        actorName: c.actor_name,
        action: c.action,
        targetType: c.target_type,
        targetId: c.target_id,
        summary: c.summary,
        createdAt: c.created_at,
        undone: c.reverted_by != null,
        canUndo: !block,
        undoBlock: block,
        fields: describe(c),
      };
    }),
    nextBefore: r.rows.length > limit ? Number(page[page.length - 1].id) : null,
  };
}

/** Only fields this change touched go back, and only if nobody has changed them since. */
function fieldsToUndo(type: string, now: Row, before: Row, after: Row) {
  const set: Row = {};
  for (const [key, label] of FIELDS[type]) {
    const x = plain(before[key]);
    const y = plain(after[key]);
    if (x === y) continue;
    if (plain(now[key]) !== y) {
      throw statusErr(label + " has been changed again since. Undo the later change first.", 409);
    }
    set[key] = x;
  }
  return set;
}

const pick = (set: Row, now: Row, key: string) => (key in set ? set[key] : now[key]) as string | null;

export async function undoPersonFields(pg: Client, treeId: string, id: string, before: Row, after: Row, actor: string) {
  const now = await loadPerson(pg, treeId, id);
  if (!now) throw statusErr("That person has been deleted since. Restore them first.", 409);
  const set = fieldsToUndo("persons", now, before, after);
  const living = "is_living" in set ? set.is_living : now.is_living;
  await pg.queryArray`
    UPDATE familytree.persons SET
      given_names = ${pick(set, now, "given_names") || ""},
      surname = ${pick(set, now, "surname") || ""},
      birth_surname = ${pick(set, now, "birth_surname")},
      nickname = ${pick(set, now, "nickname")},
      suffix = ${pick(set, now, "suffix")},
      sex = ${pick(set, now, "sex") || "U"},
      is_living = ${living == null ? null : living === true}::boolean,
      bio = ${pick(set, now, "bio")},
      updated_by = ${actor}
    WHERE id = ${id}::uuid
  `;
  const cur = await loadVitals(pg, id);
  const b = before._vitals as Vitals | undefined;
  const a = after._vitals as Vitals | undefined;
  for (const kind of ["birth", "death"] as const) {
    const have = cur[kind];
    let was: Vitals["birth"];
    let then: Vitals["birth"];
    if (a && b) {
      was = b[kind];
      then = a[kind];
    } else {
      // Older entry: it has the date, but only the first part of the place. Keep the place unless that part changed.
      const v = (row: Row) => {
        const dateText = plain(row[kind + "_date_text"]) as string | null;
        const placeText = plain(row[kind + "_place_short"]) as string | null;
        return dateText || placeText ? { dateText, placeText } : null;
      };
      was = v(before);
      then = v(after);
      if (was && then && have && was.placeText === then.placeText) {
        was = { ...was, placeText: have.placeText };
        then = { ...then, placeText: have.placeText };
      } else if (then && have && String(have.placeText || "").split(",")[0].trim() === (then.placeText || "")) {
        then = { ...then, placeText: have.placeText };
      }
    }
    const eq = (x: Vitals["birth"], y: Vitals["birth"]) =>
      plain(x?.dateText) === plain(y?.dateText) && plain(x?.placeText) === plain(y?.placeText);
    if (eq(was, then)) continue;
    if (!eq(have, then)) {
      throw statusErr(`The ${kind} details have been changed again since. Undo the later change first.`, 409);
    }
    await setVital(pg, treeId, id, actor, kind, was);
  }
  await refreshPersonCache(pg, id);
}

async function undoEvent(pg: Client, treeId: string, id: string, before: Row, after: Row, actor: string) {
  const r = await pg.queryObject<Row>`
    SELECT * FROM familytree.events WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NULL
  `;
  const now = r.rows[0];
  if (!now) throw statusErr("That event has been deleted since. Restore it first.", 409);
  const set = fieldsToUndo("events", now, before, after);
  const dateText = pick(set, now, "date_text");
  const d = parseGenDate(dateText);
  await pg.queryArray`
    UPDATE familytree.events SET
      date_text = ${dateText},
      date_sort = ${d ? d.sort : null}::date,
      date_end_sort = ${d ? d.end : null}::date,
      date_qualifier = ${d ? d.qualifier : "unknown"},
      place_text = ${pick(set, now, "place_text")},
      description = ${pick(set, now, "description")},
      updated_by = ${actor}
    WHERE id = ${id}::uuid
  `;
  if (now.person_id) await refreshPersonCache(pg, String(now.person_id));
}

async function undoMedia(pg: Client, treeId: string, id: string, before: Row, after: Row) {
  const now = await loadItem(pg, treeId, id).catch(() => null) as Row | null;
  if (!now) throw statusErr("That photo has been deleted since. Restore it first.", 409);
  const set = fieldsToUndo("media", now, before, after);
  const dateText = pick(set, now, "dateText");
  const d = parseGenDate(dateText);
  await pg.queryArray`
    UPDATE familytree.media SET
      kind = ${pick(set, now, "kind")},
      title = ${pick(set, now, "title")},
      caption = ${pick(set, now, "caption")},
      place_text = ${pick(set, now, "placeText")},
      date_text = ${dateText},
      date_sort = ${d ? d.sort : null}::date,
      date_end_sort = ${d ? d.end : null}::date,
      date_qualifier = ${d ? d.qualifier : null}
    WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid
  `;
  await restoreLinks(pg, treeId, id, now, before, after);
}

async function undoNote(pg: Client, treeId: string, id: string, before: Row, after: Row, actor: string) {
  const r = await pg.queryObject<Row>`
    SELECT * FROM familytree.notes WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NULL
  `;
  const now = r.rows[0];
  if (!now) throw statusErr("That note has been deleted since. Restore it first.", 409);
  const set = fieldsToUndo("notes", now, before, after);
  const done = "done_at" in set ? set.done_at : now.done_at;
  await pg.queryArray`
    UPDATE familytree.notes SET
      kind = ${pick(set, now, "kind")}, body = ${pick(set, now, "body")},
      done_at = ${done ? new Date(String(done instanceof Date ? done.toISOString() : done)).toISOString() : null}::timestamptz,
      updated_by = ${actor}
    WHERE id = ${id}::uuid
  `;
}

async function softDelete(pg: Client, treeId: string, type: string, id: string, actor: string) {
  if (type === "persons") {
    const p = await loadPerson(pg, treeId, id);
    if (!p) throw statusErr("Already deleted", 409);
    await pg.queryArray`UPDATE familytree.persons SET deleted_at = now(), updated_by = ${actor} WHERE id = ${id}::uuid`;
  } else if (type === "events") {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.events SET deleted_at = now(), updated_by = ${actor}
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NULL RETURNING person_id
    `;
    if (!r.rows[0]) throw statusErr("Already deleted", 409);
    if (r.rows[0].person_id) await refreshPersonCache(pg, String(r.rows[0].person_id));
  } else if (type === "media") {
    await pg.queryArray`UPDATE familytree.persons SET profile_media_id = NULL WHERE profile_media_id = ${id}::uuid`;
    const r = await pg.queryObject<Row>`
      UPDATE familytree.media SET deleted_at = now()
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NULL RETURNING id
    `;
    if (!r.rows[0]) throw statusErr("Already deleted", 409);
  } else {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.notes SET deleted_at = now(), updated_by = ${actor}
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NULL RETURNING id
    `;
    if (!r.rows[0]) throw statusErr("Already deleted", 409);
  }
}

async function mergedInto(pg: Client, treeId: string, id: string) {
  const r = await pg.queryObject<Row>`
    SELECT id FROM familytree.change_log
    WHERE tree_id = ${treeId}::uuid AND action = 'merge' AND reverted_by IS NULL
      AND after->'_merge'->>'droppedId' = ${id} LIMIT 1
  `;
  return !!r.rows[0];
}

/** Bring one deleted item back. Returns its name for the log. */
async function revive(pg: Client, treeId: string, type: string, id: string, actor: string): Promise<string> {
  const gone = () => statusErr("That item is not deleted, or has been deleted forever", 409);
  if (type === "persons") {
    if (await mergedInto(pg, treeId, id)) {
      throw statusErr("This person was merged into another. Undo the merge under Changes instead.", 409);
    }
    const r = await pg.queryObject<Row>`
      UPDATE familytree.persons SET deleted_at = NULL, updated_by = ${actor}
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING given_names, surname
    `;
    if (!r.rows[0]) throw gone();
    return [r.rows[0].given_names, r.rows[0].surname].filter(Boolean).join(" ");
  }
  if (type === "events") {
    const r = await pg.queryObject<Row>`
      SELECT * FROM familytree.events
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL
    `;
    const ev = r.rows[0];
    if (!ev) throw gone();
    if (ev.person_id && (ev.type === "birth" || ev.type === "death")) {
      const cur = await loadVitals(pg, String(ev.person_id));
      if (cur[ev.type as "birth" | "death"]) throw statusErr(`This person has another ${ev.type} recorded now`, 409);
    }
    await pg.queryArray`UPDATE familytree.events SET deleted_at = NULL, updated_by = ${actor} WHERE id = ${id}::uuid`;
    if (ev.person_id) await refreshPersonCache(pg, String(ev.person_id));
    return String(ev.type) + " event";
  }
  if (type === "media") {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.media SET deleted_at = NULL
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING title
    `;
    if (!r.rows[0]) throw gone();
    // It was someone's profile photo when it was deleted: make it that again if they have no other.
    await pg.queryArray`
      UPDATE familytree.persons p SET profile_media_id = ${id}::uuid
      FROM familytree.media_links ml
      WHERE ml.media_id = ${id}::uuid AND ml.target_type = 'person' AND ml.is_primary
        AND p.id = ml.target_id AND p.profile_media_id IS NULL
    `;
    return "“" + (r.rows[0].title || "Untitled") + "”";
  }
  if (type === "notes") {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.notes SET deleted_at = NULL, updated_by = ${actor}
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING id
    `;
    if (!r.rows[0]) throw gone();
    return "a note";
  }
  if (type === "families") {
    const r = await pg.queryObject<Row>`
      SELECT id FROM familytree.families
      WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL
    `;
    if (!r.rows[0]) throw gone();
    await reviveFamily(pg, treeId, id, actor);
    return "a family group";
  }
  throw statusErr("Unknown type", 400);
}

export async function revertChange(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const changeId = Math.floor(Number(body.changeId) || 0);
  if (changeId < 1) throw statusErr("changeId is required", 400);
  const treeId = String(tree.id);
  const actor = String(auth.contributor.display_name);
  return await inTx(pg, async () => {
    await lockTree(pg, treeId);
    const r = await pg.queryObject<Row>`
      SELECT * FROM familytree.change_log WHERE id = ${String(changeId)}::bigint AND tree_id = ${treeId}::uuid
    `;
    const row = r.rows[0];
    if (!row) throw statusErr("Change not found", 404);
    const block = undoBlock(row);
    if (block) throw statusErr(block, 409);
    const type = String(row.target_type);
    const id = String(row.target_id);
    const before = obj(row.before);
    const after = obj(row.after);
    const links = linksOf(row);
    if (row.action === "merge") await undoMerge(pg, treeId, id, before, after, actor);
    else if (links && !isEmpty(links)) await undoLinks(pg, treeId, links, actor);
    else if (row.action === "delete") await revive(pg, treeId, type, id, actor);
    else if (row.action === "create" || row.action === "upload") await softDelete(pg, treeId, type, id, actor);
    else if (type === "persons") await undoPersonFields(pg, treeId, id, before, after, actor);
    else if (type === "events") await undoEvent(pg, treeId, id, before, after, actor);
    else if (type === "media") await undoMedia(pg, treeId, id, before, after);
    else await undoNote(pg, treeId, id, before, after, actor);
    const logId = await writeLog(pg, {
      treeId,
      actorId: String(auth.contributor.id),
      actorName: actor,
      action: "revert",
      targetType: type,
      targetId: id,
      summary: "Undid: " + String(row.summary || row.action),
      // Swapped, so the entry reads as what the undo itself did. Links and merge data stay with the original.
      before: { ...after, _links: undefined, _merge: undefined },
      after: before,
    });
    await pg.queryArray`
      UPDATE familytree.change_log SET reverted_by = ${String(logId)}::bigint WHERE id = ${String(changeId)}::bigint
    `;
    return { ok: true };
  });
}

export async function listDeleted(pg: Client, tree: Row, auth: Auth) {
  requireAdmin(auth);
  return { items: await deletedItems(pg, String(tree.id)) };
}

async function deletedItems(pg: Client, treeId: string) {
  const r = await pg.queryObject<Row>`
    SELECT 'persons' AS type, p.id, p.deleted_at, p.updated_by AS by,
      trim(p.given_names || ' ' || p.surname) AS title, p.birth_date_text AS detail,
      EXISTS (
        SELECT 1 FROM familytree.change_log l
        WHERE l.tree_id = p.tree_id AND l.action = 'merge' AND l.reverted_by IS NULL
          AND l.after->'_merge'->>'droppedId' = p.id::text
      ) AS merged
    FROM familytree.persons p WHERE p.tree_id = ${treeId}::uuid AND p.deleted_at IS NOT NULL
    UNION ALL
    SELECT 'events', e.id, e.deleted_at, e.updated_by, e.type || coalesce(' of ' || trim(p.given_names || ' ' || p.surname), ''),
      concat_ws(', ', e.date_text, e.place_text), false
    FROM familytree.events e LEFT JOIN familytree.persons p ON p.id = e.person_id
    WHERE e.tree_id = ${treeId}::uuid AND e.deleted_at IS NOT NULL
    UNION ALL
    SELECT 'media', m.id, m.deleted_at, NULL, coalesce(m.title, 'Untitled'), m.kind, false
    FROM familytree.media m WHERE m.tree_id = ${treeId}::uuid AND m.deleted_at IS NOT NULL
    UNION ALL
    SELECT 'notes', n.id, n.deleted_at, n.updated_by, left(n.body, 80), n.kind, false
    FROM familytree.notes n WHERE n.tree_id = ${treeId}::uuid AND n.deleted_at IS NOT NULL
    UNION ALL
    SELECT 'families', f.id, f.deleted_at, f.updated_by,
      coalesce(nullif(concat_ws(' and ', nullif(trim(a.given_names || ' ' || a.surname), ''), nullif(trim(b.given_names || ' ' || b.surname), '')), ''), 'Family group'),
      f.relationship_type, false
    FROM familytree.families f
    LEFT JOIN familytree.persons a ON a.id = f.partner1_id
    LEFT JOIN familytree.persons b ON b.id = f.partner2_id
    WHERE f.tree_id = ${treeId}::uuid AND f.deleted_at IS NOT NULL
    ORDER BY 3 DESC
  `;
  return r.rows.map((x) => ({
    type: String(x.type),
    id: String(x.id),
    title: x.title || "Unnamed",
    detail: x.detail || null,
    deletedAt: x.deleted_at,
    deletedBy: x.by || null,
    merged: x.merged === true,
  }));
}

export async function restoreDeleted(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const type = String(body.type || "");
  const id = requireId(body.id);
  const treeId = String(tree.id);
  const actor = String(auth.contributor.display_name);
  return await inTx(pg, async () => {
    await lockTree(pg, treeId);
    const name = await revive(pg, treeId, type, id, actor);
    await writeLog(pg, {
      treeId,
      actorId: String(auth.contributor.id),
      actorName: actor,
      action: "restore",
      targetType: type,
      targetId: id,
      summary: "Restored " + name,
    });
    return { ok: true };
  });
}

async function purgeOne(pg: Client, treeId: string, type: string, id: string, files: string[]) {
  const ids = [id];
  if (type === "persons" || type === "families") {
    const ev = await pg.queryObject<Row>`
      SELECT id FROM familytree.events WHERE person_id = ${id}::uuid OR family_id = ${id}::uuid
    `;
    ev.rows.forEach((e) => ids.push(String(e.id)));
  }
  for (const t of ids.slice()) {
    await pg.queryArray`DELETE FROM familytree.media_links WHERE target_id = ${t}::uuid`;
    const n = await pg.queryObject<Row>`DELETE FROM familytree.notes WHERE target_id = ${t}::uuid RETURNING id`;
    n.rows.forEach((x) => ids.push(String(x.id)));
  }
  let gone = 0;
  if (type === "persons") {
    gone = (await pg.queryObject`DELETE FROM familytree.persons WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING id`).rows.length;
  } else if (type === "events") {
    gone = (await pg.queryObject`DELETE FROM familytree.events WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING id`).rows.length;
  } else if (type === "families") {
    gone = (await pg.queryObject`DELETE FROM familytree.families WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING id`).rows.length;
  } else if (type === "notes") {
    gone = (await pg.queryObject`DELETE FROM familytree.notes WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL RETURNING id`).rows.length;
  } else if (type === "media") {
    const m = await pg.queryObject<Row>`
      DELETE FROM familytree.media WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL
      RETURNING storage_path
    `;
    gone = m.rows.length;
    m.rows.forEach((x) => files.push(String(x.storage_path)));
  } else throw statusErr("Unknown type", 400);
  if (!gone) throw statusErr("That item is not deleted, or has already been deleted forever", 409);
  for (const t of ids) {
    await pg.queryArray`
      UPDATE familytree.change_log SET
        before = NULL, after = '{"_purged":true}'::jsonb, summary = 'An item that has been deleted forever'
      WHERE tree_id = ${treeId}::uuid AND target_id = ${t}::uuid
    `;
  }
}

export async function purgeDeleted(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const treeId = String(tree.id);
  const files: string[] = [];
  const count = await inTx(pg, async () => {
    await lockTree(pg, treeId);
    let items: { type: string; id: string }[];
    if (body.all === true) {
      items = (await deletedItems(pg, treeId)).map((x) => ({ type: x.type, id: x.id }));
      // Events and notes first: deleting a person or family takes theirs with them.
      const order = ["notes", "events", "media", "families", "persons"];
      items.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    } else items = [{ type: String(body.type || ""), id: requireId(body.id) }];
    for (const it of items) await purgeOne(pg, treeId, it.type, it.id, files);
    if (items.length) {
      await writeLog(pg, {
        treeId,
        actorId: String(auth.contributor.id),
        actorName: String(auth.contributor.display_name),
        action: "delete",
        targetType: "purge",
        targetId: null,
        summary: items.length === 1 ? "Deleted an item forever" : `Deleted ${items.length} items forever`,
      });
    }
    return items.length;
  });
  let filesLeft = 0;
  for (const f of files) {
    if (!(await deleteObject(f).catch(() => false))) filesLeft++;
  }
  return { count, filesLeft };
}

/** Has anyone else changed the tree since `since`? Cheap enough to ask once a minute. */
export async function pulse(pg: Client, tree: Row, body: Row) {
  const since = String(Math.max(0, Math.floor(Number(body.since) || 0)));
  const me = String(body.me || "");
  const r = await pg.queryObject<Row>`
    SELECT coalesce(max(id), 0) AS version,
      coalesce(bool_or(id > ${since}::bigint AND coalesce(actor_id::text, '') <> ${me}), false) AS changed
    FROM familytree.change_log
    WHERE tree_id = ${tree.id}::uuid AND target_type NOT IN ('contributors', 'invites', 'trees', 'purge')
  `;
  return { version: Number(r.rows[0]?.version) || 0, changed: r.rows[0]?.changed === true };
}

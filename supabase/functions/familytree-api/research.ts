/** Research page: open to-dos, things to check and possible duplicates. */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { treeSettings } from "./admin.ts";
import { type DupePerson, findPairs, isPossibleMatch, pairKey } from "./dupes.ts";
import { displayName, livingAgeLimit, loadIndex, parseGenDate, personSummary, writeLog, yearFromSort } from "./genealogy.ts";
import { checkTree, type QPerson } from "./quality.ts";
import { type Auth, inTx, lockTree, requireAdmin, requireId, type Row, statusErr } from "./util.ts";

export async function listTodos(pg: Client, tree: Row, _body: Row) {
  const r = await pg.queryObject<Row>`
    SELECT n.id, n.body, n.created_by, n.created_at, p.id AS person_id, p.given_names, p.surname
    FROM familytree.notes n
    JOIN familytree.persons p ON n.target_type = 'person' AND p.id = n.target_id AND p.deleted_at IS NULL
    WHERE n.tree_id = ${tree.id}::uuid AND n.kind = 'todo' AND n.done_at IS NULL AND n.deleted_at IS NULL
    ORDER BY n.created_at DESC
  `;
  return {
    todos: r.rows.map((n) => ({
      id: n.id,
      body: n.body,
      createdBy: n.created_by,
      createdAt: n.created_at,
      personId: n.person_id,
      personName: displayName(n),
    })),
  };
}

export async function treeCheck(pg: Client, tree: Row, _body: Row) {
  const index = await loadIndex(pg, String(tree.id));
  const limit = livingAgeLimit(tree);
  const people: QPerson[] = [];
  for (const [id, row] of index.personById) {
    const s = personSummary(row, limit);
    let fatherId: string | null = null;
    let motherId: string | null = null;
    const parentIds: string[] = [];
    const birthParentIds: string[] = [];
    for (const link of index.byChild.get(id) || []) {
      const fam = index.famById.get(String(link.family_id));
      for (const pid of [fam?.partner1_id, fam?.partner2_id]) {
        const parent = pid ? index.personById.get(String(pid)) : null;
        if (!parent) continue;
        parentIds.push(String(pid));
        if (link.relation_type === "birth") birthParentIds.push(String(pid));
        if (parent.sex === "F") motherId ||= String(pid);
        else fatherId ||= String(pid);
      }
    }
    const linked = parentIds.length > 0 || (index.byPartner.get(id) || []).some((fid) => {
      const f = index.famById.get(fid)!;
      const other = String(f.partner1_id) === id ? f.partner2_id : f.partner1_id;
      return (other && index.personById.has(String(other))) ||
        index.children.some((c) => String(c.family_id) === fid && index.personById.has(String(c.child_id)));
    });
    people.push({
      id,
      sex: String(s.sex),
      living: s.living,
      birthYear: s.birthYear,
      deathYear: s.deathYear,
      fatherId,
      motherId,
      parentIds,
      birthParentIds,
      linked,
    });
  }
  const groups = checkTree(people);
  const persons: Record<string, unknown> = {};
  for (const g of groups) {
    for (const f of g.items) {
      for (const id of [f.personId, f.otherId]) {
        if (id && !persons[id]) persons[id] = personSummary(index.personById.get(id)!, limit);
      }
    }
  }
  return { total: people.length, groups, persons };
}

const asDupe = (row: Row): DupePerson => ({
  id: String(row.id),
  givenNames: String(row.given_names || ""),
  surname: String(row.surname || ""),
  birthSurname: row.birth_surname as string | null,
  nickname: row.nickname as string | null,
  sex: String(row.sex || "U"),
  birthYear: row.birth_year == null ? null : Number(row.birth_year),
  deathYear: row.death_year == null ? null : Number(row.death_year),
});

function ignoredPairs(tree: Row) {
  const list = treeSettings(tree).notDuplicates;
  return Array.isArray(list) ? list.map(String) : [];
}

export async function findDuplicates(pg: Client, tree: Row, _body: Row) {
  const index = await loadIndex(pg, String(tree.id));
  const limit = livingAgeLimit(tree);
  const related = (a: string, b: string) => {
    for (const [x, y] of [[a, b], [b, a]]) {
      for (const fid of index.byPartner.get(x) || []) {
        const f = index.famById.get(fid)!;
        if (String(f.partner1_id) === y || String(f.partner2_id) === y) return true;
        if ((index.byChild.get(y) || []).some((k) => String(k.family_id) === fid)) return true;
      }
    }
    return false;
  };
  const pairs = findPairs(Array.from(index.personById.values()).map(asDupe), new Set(ignoredPairs(tree)), related);
  const sum = (id: string) => personSummary(index.personById.get(id)!, limit);
  return {
    total: pairs.length,
    pairs: pairs.slice(0, 100).map((p) => ({ a: sum(p.a.id), b: sum(p.b.id), sure: p.sure })),
  };
}

/** People already in the tree who might be the one about to be added. */
export async function findMatches(pg: Client, tree: Row, body: Row) {
  const src = (body.person && typeof body.person === "object" ? body.person : body) as Row;
  const given = String(src.givenNames || "").trim();
  if (!given) return { matches: [] };
  const year = (v: unknown) => {
    const d = parseGenDate(v && typeof v === "object" ? (v as Row).dateText : "");
    return d ? yearFromSort(d.sort) : null;
  };
  const wanted: DupePerson = {
    id: "",
    givenNames: given,
    surname: String(src.surname || ""),
    birthSurname: String(src.birthSurname || "") || null,
    nickname: String(src.nickname || "") || null,
    sex: String(src.sex || "U"),
    birthYear: year(body.birth),
    deathYear: year(body.death),
  };
  const index = await loadIndex(pg, String(tree.id));
  const limit = livingAgeLimit(tree);
  return {
    matches: Array.from(index.personById.values())
      .filter((row) => isPossibleMatch(wanted, asDupe(row)))
      .slice(0, 5)
      .map((row) => personSummary(row, limit)),
  };
}

export async function dismissDuplicate(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const key = pairKey(requireId(body.aId, "aId"), requireId(body.bId, "bId"));
  await inTx(pg, async () => {
    await lockTree(pg, String(tree.id));
    const t = await pg.queryObject<Row>`SELECT settings FROM familytree.trees WHERE id = ${tree.id}::uuid`;
    const list = new Set(ignoredPairs(t.rows[0]));
    list.add(key);
    const patch = JSON.stringify({ notDuplicates: Array.from(list) });
    await pg.queryArray`
      UPDATE familytree.trees SET settings = settings || ${patch}::jsonb WHERE id = ${tree.id}::uuid
    `;
    await writeLog(pg, {
      treeId: String(tree.id),
      actorId: String(auth.contributor.id),
      actorName: String(auth.contributor.display_name),
      action: "update",
      targetType: "trees",
      targetId: String(tree.id),
      summary: "Marked two people as not duplicates",
    });
  });
  return { ok: true };
}

async function loadNote(pg: Client, tree: Row, raw: unknown) {
  const id = requireId(raw);
  const r = await pg.queryObject<Row>`
    SELECT * FROM familytree.notes WHERE id = ${id}::uuid AND tree_id = ${tree.id}::uuid AND deleted_at IS NULL
  `;
  if (!r.rows[0]) throw statusErr("Note not found", 404);
  return r.rows[0];
}

export async function updateNote(pg: Client, tree: Row, auth: Auth, body: Row) {
  const before = await loadNote(pg, tree, body.id);
  const text = body.body == null ? String(before.body) : String(body.body).trim();
  if (!text) throw statusErr("Note text is required", 400);
  const kind = body.kind == null ? String(before.kind) : String(body.kind);
  if (!["note", "research", "todo"].includes(kind)) throw statusErr("Unknown kind of note", 400);
  // Only to-dos can be done.
  const done = kind === "todo" && (body.done == null ? before.done_at != null : body.done === true);
  const actor = String(auth.contributor.display_name);
  return await inTx(pg, async () => {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.notes SET body = ${text}, kind = ${kind},
        done_at = CASE WHEN ${done}::boolean THEN coalesce(done_at, now()) ELSE NULL END,
        updated_by = ${actor}
      WHERE id = ${before.id}::uuid RETURNING *
    `;
    const wasDone = before.done_at != null;
    await writeLog(pg, {
      treeId: String(tree.id),
      actorId: String(auth.contributor.id),
      actorName: actor,
      action: "update",
      targetType: "notes",
      targetId: String(before.id),
      summary: done && !wasDone ? "Finished a to-do" : !done && wasDone ? "Reopened a to-do" : "Updated a note",
      before,
      after: r.rows[0],
    });
    return { note: r.rows[0] };
  });
}

export async function deleteNote(pg: Client, tree: Row, auth: Auth, body: Row) {
  const before = await loadNote(pg, tree, body.id);
  const actor = String(auth.contributor.display_name);
  await inTx(pg, async () => {
    await pg.queryArray`UPDATE familytree.notes SET deleted_at = now(), updated_by = ${actor} WHERE id = ${before.id}::uuid`;
    await writeLog(pg, {
      treeId: String(tree.id),
      actorId: String(auth.contributor.id),
      actorName: actor,
      action: "delete",
      targetType: "notes",
      targetId: String(before.id),
      summary: "Deleted a note",
      before,
    });
  });
  return { ok: true };
}

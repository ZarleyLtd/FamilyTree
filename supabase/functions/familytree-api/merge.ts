/**
 * Merge two records of the same person, and undo it.
 * The person merged away is soft-deleted; everything that moved is listed in change_log.after._merge.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import {
  displayName,
  loadPerson,
  loadVitals,
  refreshPersonCache,
  trackLinks,
  type Vitals,
  writeLog,
} from "./genealogy.ts";
import { undoPersonFields } from "./history.ts";
import { isEmpty, type LinkDiff, undoLinks } from "./structure.ts";
import { type Auth, inTx, lockTree, requireAdmin, requireId, type Row, statusErr } from "./util.ts";

type Moved = [string, string]; // [row id, where it was]
type MergeData = {
  droppedId: string;
  events: Moved[];
  familyEvents: Moved[];
  notes: Moved[];
  media: Moved[];
  removedEvents: string[];
  addedNotes: string[];
  self: string[];
  profileBefore: string | null;
  profileAfter: string | null;
};

const TAKE: Record<string, string> = {
  givenNames: "given_names", surname: "surname", birthSurname: "birth_surname", nickname: "nickname",
  suffix: "suffix", sex: "sex", living: "is_living",
};
const blank = (key: string, v: unknown) => v == null || v === "" || (key === "sex" && v === "U");

async function families(pg: Client, treeId: string) {
  const f = await pg.queryObject<Row>`
    SELECT id, partner1_id, partner2_id, relationship_type FROM familytree.families
    WHERE tree_id = ${treeId}::uuid AND deleted_at IS NULL
  `;
  const c = await pg.queryObject<Row>`
    SELECT fc.* FROM familytree.family_children fc
    JOIN familytree.families f ON f.id = fc.family_id
    WHERE f.tree_id = ${treeId}::uuid AND f.deleted_at IS NULL
  `;
  return { fams: f.rows, kids: c.rows };
}

function isAncestor(d: { fams: Row[]; kids: Row[] }, older: string, younger: string) {
  const byId = new Map(d.fams.map((f) => [String(f.id), f]));
  const seen = new Set<string>();
  let front = [younger];
  while (front.length) {
    const next: string[] = [];
    for (const id of front) {
      for (const k of d.kids) {
        if (String(k.child_id) !== id) continue;
        const f = byId.get(String(k.family_id));
        for (const p of [f?.partner1_id, f?.partner2_id]) {
          if (!p) continue;
          if (String(p) === older) return true;
          if (!seen.has(String(p))) {
            seen.add(String(p));
            next.push(String(p));
          }
        }
      }
    }
    front = next;
  }
  return false;
}

export async function mergePersons(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const keepId = requireId(body.keepId, "keepId");
  const dropId = requireId(body.mergeId, "mergeId");
  if (keepId === dropId) throw statusErr("Choose two different people", 400);
  const take = new Set(Array.isArray(body.take) ? body.take.map(String) : []);
  const treeId = String(tree.id);
  const actor = String(auth.contributor.display_name);

  return await inTx(pg, async () => {
    await lockTree(pg, treeId);
    const keep = await loadPerson(pg, treeId, keepId);
    const drop = await loadPerson(pg, treeId, dropId);
    if (!keep || !drop) throw statusErr("Person not found", 404);
    const d = await families(pg, treeId);
    if (d.fams.some((f) => [f.partner1_id, f.partner2_id].map(String).sort().join() === [keepId, dropId].sort().join())) {
      throw statusErr("These two are recorded as partners. Remove that first if they are the same person.", 409);
    }
    if (isAncestor(d, keepId, dropId) || isAncestor(d, dropId, keepId)) {
      throw statusErr("One of these is an ancestor of the other, so they can't be the same person.", 409);
    }
    await trackLinks(pg, treeId);
    const m: MergeData = {
      droppedId: dropId, events: [], familyEvents: [], notes: [], media: [], removedEvents: [], addedNotes: [], self: [],
      profileBefore: keep.profile_media_id ? String(keep.profile_media_id) : null, profileAfter: null,
    };
    const before = { ...keep, _vitals: await loadVitals(pg, keepId) };

    // Details: the kept person's own, unless blank or the other's was chosen.
    const val = (api: string) => {
      const col = TAKE[api];
      const useDrop = !blank(col, drop[col]) && (take.has(api) || blank(col, keep[col]));
      return useDrop ? drop[col] : keep[col];
    };
    const bio = keep.bio || drop.bio || null;
    const living = val("living");
    m.profileAfter = m.profileBefore || (drop.profile_media_id ? String(drop.profile_media_id) : null);
    await pg.queryArray`
      UPDATE familytree.persons SET
        given_names = ${String(val("givenNames") || "")},
        surname = ${String(val("surname") || "")},
        birth_surname = ${val("birthSurname") as string | null},
        nickname = ${val("nickname") as string | null},
        suffix = ${val("suffix") as string | null},
        sex = ${String(val("sex") || "U")},
        is_living = ${living == null ? null : living === true}::boolean,
        bio = ${bio as string | null},
        profile_media_id = ${m.profileAfter}::uuid,
        updated_by = ${actor}
      WHERE id = ${keepId}::uuid
    `;
    if (keep.bio && drop.bio && keep.bio !== drop.bio) {
      const n = await pg.queryObject<Row>`
        INSERT INTO familytree.notes (tree_id, target_type, target_id, kind, body, created_by, updated_by)
        VALUES (${treeId}::uuid, 'person', ${keepId}::uuid, 'note', ${String(drop.bio)}, ${actor}, ${actor}) RETURNING id
      `;
      m.addedNotes.push(String(n.rows[0].id));
    }

    // Events. One birth and one death; everything else moves across.
    const evs = await pg.queryObject<Row>`
      SELECT id, person_id, type FROM familytree.events
      WHERE person_id IN (${keepId}::uuid, ${dropId}::uuid) AND deleted_at IS NULL ORDER BY created_at, id
    `;
    const first = (pid: string, type: string) =>
      evs.rows.find((e) => String(e.person_id) === pid && e.type === type);
    for (const e of evs.rows) {
      if (String(e.person_id) !== dropId) continue;
      const type = String(e.type);
      if (type === "birth" || type === "death") {
        if (first(dropId, type) !== e) continue;
        const mine = first(keepId, type);
        if (mine && !take.has(type)) continue;
        if (mine) {
          await pg.queryArray`
            UPDATE familytree.events SET deleted_at = now(), updated_by = ${actor} WHERE id = ${mine.id}::uuid
          `;
          m.removedEvents.push(String(mine.id));
        }
      }
      await pg.queryArray`UPDATE familytree.events SET person_id = ${keepId}::uuid WHERE id = ${e.id}::uuid`;
      m.events.push([String(e.id), dropId]);
    }

    const moveAttached = async (type: string, from: string, to: string) => {
      const notes = await pg.queryObject<Row>`
        UPDATE familytree.notes SET target_id = ${to}::uuid
        WHERE target_type = ${type} AND target_id = ${from}::uuid AND deleted_at IS NULL RETURNING id
      `;
      notes.rows.forEach((n) => m.notes.push([String(n.id), from]));
      const media = await pg.queryObject<Row>`
        UPDATE familytree.media_links ml SET target_id = ${to}::uuid
        WHERE ml.target_type = ${type} AND ml.target_id = ${from}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM familytree.media_links x
            WHERE x.media_id = ml.media_id AND x.target_type = ${type} AND x.target_id = ${to}::uuid
          )
        RETURNING ml.id
      `;
      media.rows.forEach((x) => m.media.push([String(x.id), from]));
    };
    await moveAttached("person", dropId, keepId);

    // Partnerships.
    for (const f of d.fams) {
      const p1 = f.partner1_id ? String(f.partner1_id) : null;
      const p2 = f.partner2_id ? String(f.partner2_id) : null;
      if (p1 !== dropId && p2 !== dropId) continue;
      const other = p1 === dropId ? p2 : p1;
      const twin = other && d.fams.find((g) => {
        const pair = [g.partner1_id, g.partner2_id].map((x) => (x ? String(x) : ""));
        return pair.includes(keepId) && pair.includes(other);
      });
      if (!twin) {
        await pg.queryArray`
          UPDATE familytree.families SET
            partner1_id = ${p1 === dropId ? keepId : p1}::uuid,
            partner2_id = ${p2 === dropId ? keepId : p2}::uuid,
            updated_by = ${actor}
          WHERE id = ${f.id}::uuid
        `;
        continue;
      }
      // The same couple twice: one family group with everyone's children.
      await pg.queryArray`
        INSERT INTO familytree.family_children (family_id, child_id, relation_type, seq)
        SELECT ${twin.id}::uuid, fc.child_id, fc.relation_type,
          fc.seq + (SELECT coalesce(max(x.seq), -1) + 1 FROM familytree.family_children x WHERE x.family_id = ${twin.id}::uuid)
        FROM familytree.family_children fc WHERE fc.family_id = ${f.id}::uuid
        ON CONFLICT (family_id, child_id) DO NOTHING
      `;
      await pg.queryArray`DELETE FROM familytree.family_children WHERE family_id = ${f.id}::uuid`;
      const rank = ["unknown", "partners", "married"];
      const rel = rank[Math.max(rank.indexOf(String(f.relationship_type)), rank.indexOf(String(twin.relationship_type)), 0)];
      await pg.queryArray`UPDATE familytree.families SET relationship_type = ${rel}, updated_by = ${actor} WHERE id = ${twin.id}::uuid`;
      const fe = await pg.queryObject<Row>`
        UPDATE familytree.events e SET family_id = ${twin.id}::uuid
        WHERE e.family_id = ${f.id}::uuid AND e.deleted_at IS NULL
          AND NOT (e.type = 'marriage' AND EXISTS (
            SELECT 1 FROM familytree.events x
            WHERE x.family_id = ${twin.id}::uuid AND x.type = 'marriage' AND x.deleted_at IS NULL))
        RETURNING e.id
      `;
      fe.rows.forEach((x) => m.familyEvents.push([String(x.id), String(f.id)]));
      await moveAttached("family", String(f.id), String(twin.id));
      await pg.queryArray`UPDATE familytree.families SET deleted_at = now(), updated_by = ${actor} WHERE id = ${f.id}::uuid`;
    }

    // Parents: use the other record's only when the kept one has none.
    const current = await families(pg, treeId);
    const live = new Set(current.fams.map((f) => String(f.id)));
    const mine = current.kids.filter((k) => String(k.child_id) === keepId && live.has(String(k.family_id)));
    for (const k of current.kids.filter((x) => String(x.child_id) === dropId)) {
      if (!mine.length) {
        await pg.queryArray`
          INSERT INTO familytree.family_children (family_id, child_id, relation_type, seq)
          VALUES (${k.family_id}::uuid, ${keepId}::uuid, ${k.relation_type}, ${Number(k.seq) || 0})
          ON CONFLICT (family_id, child_id) DO NOTHING
        `;
      }
      await pg.queryArray`
        DELETE FROM familytree.family_children WHERE family_id = ${k.family_id}::uuid AND child_id = ${dropId}::uuid
      `;
    }

    const self = await pg.queryObject<Row>`
      UPDATE familytree.contributors SET self_person_id = ${keepId}::uuid
      WHERE self_person_id = ${dropId}::uuid RETURNING id
    `;
    m.self = self.rows.map((x) => String(x.id));
    await pg.queryArray`
      UPDATE familytree.persons SET deleted_at = now(), updated_by = ${actor} WHERE id = ${dropId}::uuid
    `;
    await refreshPersonCache(pg, keepId);
    await refreshPersonCache(pg, dropId);
    const after = await loadPerson(pg, treeId, keepId);
    await writeLog(pg, {
      treeId,
      actorId: String(auth.contributor.id),
      actorName: actor,
      action: "merge",
      targetType: "persons",
      targetId: keepId,
      summary: `Merged two records of ${displayName(after || keep)}`,
      before,
      after: { ...after, _vitals: await loadVitals(pg, keepId), _merge: m },
    });
    return { ok: true, personId: keepId };
  });
}

export async function undoMerge(pg: Client, treeId: string, keepId: string, before: Row, after: Row, actor: string) {
  const m = after._merge as MergeData;
  const dropped = await pg.queryObject<Row>`
    SELECT id FROM familytree.persons
    WHERE id = ${m.droppedId}::uuid AND tree_id = ${treeId}::uuid AND deleted_at IS NOT NULL
  `;
  if (!dropped.rows[0]) throw statusErr("The other record has been restored or deleted forever, so this can't be undone", 409);
  const links = after._links as LinkDiff | undefined;
  if (links && !isEmpty(links)) await undoLinks(pg, treeId, links, actor);

  // Details first, while the events are still where the merge left them; birth and death go back as events below.
  const same = after._vitals as Vitals;
  const cur = await loadVitals(pg, keepId);
  if (JSON.stringify([cur.birth, cur.death]) !== JSON.stringify([norm(same.birth), norm(same.death)])) {
    throw statusErr("The birth or death details have been changed since. Undo the later change first.", 409);
  }
  await undoPersonFields(pg, treeId, keepId, { ...before, _vitals: same }, { ...after, _vitals: same }, actor);

  for (const [id, from] of m.events) {
    await pg.queryArray`UPDATE familytree.events SET person_id = ${from}::uuid WHERE id = ${id}::uuid AND person_id = ${keepId}::uuid`;
  }
  for (const id of m.removedEvents) {
    await pg.queryArray`UPDATE familytree.events SET deleted_at = NULL WHERE id = ${id}::uuid`;
  }
  for (const [id, from] of m.familyEvents) {
    await pg.queryArray`UPDATE familytree.events SET family_id = ${from}::uuid WHERE id = ${id}::uuid AND family_id IS NOT NULL`;
  }
  for (const [id, from] of m.notes) await pg.queryArray`UPDATE familytree.notes SET target_id = ${from}::uuid WHERE id = ${id}::uuid`;
  for (const [id, from] of m.media) await pg.queryArray`UPDATE familytree.media_links SET target_id = ${from}::uuid WHERE id = ${id}::uuid`;
  for (const id of m.addedNotes) await pg.queryArray`UPDATE familytree.notes SET deleted_at = now() WHERE id = ${id}::uuid`;
  for (const id of m.self) {
    await pg.queryArray`
      UPDATE familytree.contributors SET self_person_id = ${m.droppedId}::uuid
      WHERE id = ${id}::uuid AND self_person_id = ${keepId}::uuid
    `;
  }
  if (m.profileBefore !== m.profileAfter) {
    await pg.queryArray`
      UPDATE familytree.persons SET profile_media_id = ${m.profileBefore}::uuid
      WHERE id = ${keepId}::uuid AND profile_media_id = ${m.profileAfter}::uuid
    `;
  }
  await pg.queryArray`UPDATE familytree.persons SET deleted_at = NULL, updated_by = ${actor} WHERE id = ${m.droppedId}::uuid`;
  await refreshPersonCache(pg, keepId);
  await refreshPersonCache(pg, m.droppedId);
}

// jsonb does not keep key order.
function norm(v: Vitals["birth"]) {
  return v ? { dateText: v.dateText ?? null, placeText: v.placeText ?? null } : null;
}

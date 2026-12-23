/**
 * Family links as data: snapshot the tree's families and children, find what a change did,
 * and put it back. The difference is stored in change_log.after._links.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { type Row, statusErr } from "./util.ts";

type Fam = {
  id: string;
  partner1_id: string | null;
  partner2_id: string | null;
  relationship_type: string;
  status: string | null;
  notes: string | null;
  deleted: boolean;
};
type Kid = { family_id: string; child_id: string; relation_type: string; seq: number };
export type Snapshot = { families: Map<string, Fam>; children: Map<string, Kid> };
type Change<T> = { before: T | null; after: T | null };
export type LinkDiff = { families: Change<Fam>[]; children: Change<Kid>[] };

const str = (v: unknown) => (v == null ? null : String(v));

export async function snapshot(pg: Client, treeId: string): Promise<Snapshot> {
  const f = await pg.queryObject<Row>`
    SELECT id, partner1_id, partner2_id, relationship_type, status, notes, deleted_at
    FROM familytree.families WHERE tree_id = ${treeId}::uuid
  `;
  const c = await pg.queryObject<Row>`
    SELECT fc.family_id, fc.child_id, fc.relation_type, fc.seq
    FROM familytree.family_children fc
    JOIN familytree.families f ON f.id = fc.family_id
    WHERE f.tree_id = ${treeId}::uuid
  `;
  const families = new Map<string, Fam>();
  for (const r of f.rows) {
    families.set(String(r.id), {
      id: String(r.id),
      partner1_id: str(r.partner1_id),
      partner2_id: str(r.partner2_id),
      relationship_type: String(r.relationship_type),
      status: str(r.status),
      notes: str(r.notes),
      deleted: r.deleted_at != null,
    });
  }
  const children = new Map<string, Kid>();
  for (const r of c.rows) {
    children.set(r.family_id + "|" + r.child_id, {
      family_id: String(r.family_id),
      child_id: String(r.child_id),
      relation_type: String(r.relation_type),
      seq: Number(r.seq) || 0,
    });
  }
  return { families, children };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function changes<T>(a: Map<string, T>, b: Map<string, T>): Change<T>[] {
  const out: Change<T>[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const before = a.get(k) ?? null;
    const after = b.get(k) ?? null;
    if (!same(before, after)) out.push({ before, after });
  }
  return out;
}

export function diff(a: Snapshot, b: Snapshot): LinkDiff {
  return { families: changes(a.families, b.families), children: changes(a.children, b.children) };
}

export function isEmpty(d: LinkDiff) {
  return !d.families.length && !d.children.length;
}

// Key order is lost in jsonb, so compare field by field rather than as text.
function matches(now: Row | null, was: Row | null) {
  if (!now || !was) return !now && !was;
  return Object.keys(was).every((k) => (now[k] ?? null) === (was[k] ?? null));
}

/** Put the links back as they were before `d`. Refuses if any of them has changed since. */
export async function undoLinks(pg: Client, treeId: string, d: LinkDiff, actor: string) {
  const now = await snapshot(pg, treeId);
  const clash = d.families.some((c) => {
      const id = (c.after || c.before)!.id;
      return !matches((now.families.get(id) ?? null) as Row | null, c.after as Row | null);
    }) ||
    d.children.some((c) => {
      const k = (c.after || c.before)!;
      return !matches(
        (now.children.get(k.family_id + "|" + k.child_id) ?? null) as Row | null,
        c.after as Row | null,
      );
    });
  if (clash) throw statusErr("These family links have been changed again since. Undo the later change first.", 409);

  for (const c of d.children) {
    if (c.after) {
      await pg.queryArray`
        DELETE FROM familytree.family_children
        WHERE family_id = ${c.after.family_id}::uuid AND child_id = ${c.after.child_id}::uuid
      `;
    }
  }
  // Take families out of the way first: only one live family per couple is allowed.
  for (const c of d.families) {
    if (c.after && !c.after.deleted) {
      await pg.queryArray`
        UPDATE familytree.families SET deleted_at = now(), updated_by = ${actor}
        WHERE id = ${c.after.id}::uuid
      `;
    }
  }
  for (const c of d.families) {
    const b = c.before;
    if (!b) continue;
    await pg.queryArray`
      UPDATE familytree.families SET
        partner1_id = ${b.partner1_id}::uuid,
        partner2_id = ${b.partner2_id}::uuid,
        relationship_type = ${b.relationship_type},
        status = ${b.status},
        notes = ${b.notes},
        updated_by = ${actor}
      WHERE id = ${b.id}::uuid AND tree_id = ${treeId}::uuid
    `;
    if (!b.deleted) await reviveFamily(pg, treeId, b.id, actor);
  }
  for (const c of d.children) {
    if (c.before) {
      await pg.queryArray`
        INSERT INTO familytree.family_children (family_id, child_id, relation_type, seq)
        VALUES (${c.before.family_id}::uuid, ${c.before.child_id}::uuid, ${c.before.relation_type}, ${c.before.seq})
        ON CONFLICT (family_id, child_id) DO UPDATE SET relation_type = EXCLUDED.relation_type, seq = EXCLUDED.seq
      `;
    }
  }
}

/** Bring a deleted family back, unless the couple has another one by now. */
export async function reviveFamily(pg: Client, treeId: string, id: string, actor: string) {
  const other = await pg.queryObject<Row>`
    SELECT o.id FROM familytree.families f
    JOIN familytree.families o
      ON o.tree_id = f.tree_id AND o.id <> f.id AND o.deleted_at IS NULL
     AND least(o.partner1_id, o.partner2_id) = least(f.partner1_id, f.partner2_id)
     AND greatest(o.partner1_id, o.partner2_id) = greatest(f.partner1_id, f.partner2_id)
     AND o.partner1_id IS NOT NULL AND o.partner2_id IS NOT NULL
    WHERE f.id = ${id}::uuid AND f.tree_id = ${treeId}::uuid
      AND f.partner1_id IS NOT NULL AND f.partner2_id IS NOT NULL
    LIMIT 1
  `;
  if (other.rows[0]) throw statusErr("This couple has another family group now, so the old one can't come back.", 409);
  await pg.queryArray`
    UPDATE familytree.families SET deleted_at = NULL, updated_by = ${actor}
    WHERE id = ${id}::uuid AND tree_id = ${treeId}::uuid
  `;
}

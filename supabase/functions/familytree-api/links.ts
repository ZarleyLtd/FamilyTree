/**
 * Where a change log row should take the reader: the profile or photo it was about, if that still exists.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import type { Row } from "./util.ts";

export type ChangeLink = { page: "person" | "gallery"; id: string };
type Ref = { type: string; id: string };

const TYPES: Record<string, string> = {
  persons: "person", events: "event", notes: "note", families: "family", media: "media",
};

/** The link for each row, in order. Null for deletions and when there is nothing left to open. */
export async function changeLinks(pg: Client, treeId: string, rows: Row[]): Promise<(ChangeLink | null)[]> {
  const wanted: Record<string, Set<string>> = { person: new Set(), event: new Set(), note: new Set(), family: new Set(), media: new Set() };
  const want = (type: unknown, id: unknown) => {
    if (id && wanted[String(type)]) wanted[String(type)].add(String(id));
  };
  // What a note, event or family leads to, best first. Deleted ones still say whose they were.
  const leads = new Map<string, Ref[]>();
  const lead = (from: string, refs: Ref[]) => {
    const good = refs.filter((r) => r.id && r.id !== "null" && wanted[r.type]);
    leads.set(from, good);
    good.forEach((r) => want(r.type, r.id));
  };
  const ids = (type: string) => [...wanted[type]];

  // "Removed … as a parent of …" is logged as an update.
  const opens = (r: Row) => r.action !== "delete" && !/^(Deleted|Removed) /.test(String(r.summary)) && !!r.target_id;
  for (const r of rows) if (opens(r)) want(TYPES[String(r.target_type)], r.target_id);

  if (wanted.note.size) {
    const q = await pg.queryObject<Row>`
      SELECT id, target_type, target_id FROM familytree.notes
      WHERE tree_id = ${treeId}::uuid AND id = ANY(${ids("note")}::uuid[])`;
    q.rows.forEach((n) => lead("note:" + n.id, [{ type: String(n.target_type), id: String(n.target_id) }]));
  }
  if (wanted.event.size) {
    const q = await pg.queryObject<Row>`
      SELECT id, person_id, family_id FROM familytree.events
      WHERE tree_id = ${treeId}::uuid AND id = ANY(${ids("event")}::uuid[])`;
    q.rows.forEach((e) =>
      lead("event:" + e.id, [{ type: "person", id: String(e.person_id) }, { type: "family", id: String(e.family_id) }])
    );
  }
  if (wanted.family.size) {
    const q = await pg.queryObject<Row>`
      SELECT f.id, f.partner1_id, f.partner2_id,
        ARRAY(SELECT fc.child_id::text FROM familytree.family_children fc WHERE fc.family_id = f.id ORDER BY fc.seq) AS children
      FROM familytree.families f
      WHERE f.tree_id = ${treeId}::uuid AND f.id = ANY(${ids("family")}::uuid[])`;
    q.rows.forEach((f) =>
      lead("family:" + f.id, [f.partner1_id, f.partner2_id, ...(f.children as string[])].map((id) => ({ type: "person", id: String(id) })))
    );
  }

  const live = new Set<string>();
  if (wanted.person.size) {
    const q = await pg.queryObject<Row>`
      SELECT id FROM familytree.persons
      WHERE tree_id = ${treeId}::uuid AND deleted_at IS NULL AND id = ANY(${ids("person")}::uuid[])`;
    q.rows.forEach((p) => live.add("person:" + p.id));
  }
  if (wanted.media.size) {
    const q = await pg.queryObject<Row>`
      SELECT id FROM familytree.media
      WHERE tree_id = ${treeId}::uuid AND deleted_at IS NULL AND id = ANY(${ids("media")}::uuid[])`;
    q.rows.forEach((m) => live.add("media:" + m.id));
  }

  const resolve = (ref: Ref): ChangeLink | null => {
    const key = ref.type + ":" + ref.id;
    if (ref.type === "person") return live.has(key) ? { page: "person", id: ref.id } : null;
    if (ref.type === "media") return live.has(key) ? { page: "gallery", id: ref.id } : null;
    for (const next of leads.get(key) || []) {
      const link = resolve(next);
      if (link) return link;
    }
    return null;
  };
  return rows.map((r) => {
    const type = TYPES[String(r.target_type)];
    return type && opens(r) ? resolve({ type, id: String(r.target_id) }) : null;
  });
}

/**
 * Feedback reports: bugs and ideas sent with the in-app report button, with what the reporter was
 * looking at. Spec: cursor-sites-shared/feedback/FEEDBACK_REPORT.md (ported from Alex's feedback.ts;
 * the action contract is the same). The feedback-review skill reviews new reports and sets their status.
 *
 * Who may send: mayReport() — tree admins only for now. Keep in step with canReport() in
 *   assets/js/config/feedback-config.js.
 * Who may see: the reporter sees their own reports; tree admins see every report of their tree.
 * Who may edit (editFeedback) or delete: the reporter while the report is new; tree admins always.
 * Pictures: private bucket familytree-feedback, <reportId>/<n>.jpg, served through signed URLs.
 *
 * Reports are not written to change_log: that is the tree's edit history, shown to everyone with the
 * share code. The report row carries its own attribution (contributor_id, reporter_handle).
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { statusErr } from "./genealogy.ts";

type Auth = { contributor: Record<string, unknown> };
type Tree = Record<string, unknown>;
type Body = Record<string, unknown>;

const BUCKET = "familytree-feedback";
const KINDS = ["bug", "idea"];
const STATUSES = ["new", "planned", "done", "declined", "duplicate"];
const MAX_DESCRIPTION = 5000;
const MAX_PAGE_TEXT = 60_000;
const MAX_CONTEXT = 30_000;
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_PER_HOUR = 30;
const SIGNED_URL_SECONDS = 3600;
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** Query parameters that may carry secrets; removed from the recorded URL. */
const SECRET_PARAMS = ["invite", "code", "token", "reset", "sessiontoken", "password"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ---------- helpers ---------- */

function isAdmin(auth: Auth) {
  return auth.contributor.role === "admin";
}

/** Who may send a report. Tree admins only for now. */
export function mayReport(auth: Auth | null): boolean {
  return !!auth && isAdmin(auth);
}

function str(v: unknown) {
  return v == null ? "" : String(v).trim();
}

function optText(v: unknown, max: number): string | null {
  const s = str(v);
  return s ? s.slice(0, max) : null;
}

function iso(v: unknown): string | null {
  if (v == null || v === "") return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function uuidOf(v: unknown, label: string): string {
  const s = str(v);
  if (!UUID_RE.test(s)) throw statusErr(label + " is not valid", 400);
  return s.toLowerCase();
}

function oneOf(v: unknown, list: string[], label: string): string {
  const s = str(v).toLowerCase();
  if (list.includes(s)) return s;
  throw statusErr(label + " is not valid", 400);
}

function cleanUrl(raw: unknown): string | null {
  const s = str(raw).slice(0, 2000);
  if (!s) return null;
  try {
    const u = new URL(s);
    for (const key of [...u.searchParams.keys()]) {
      if (SECRET_PARAMS.includes(key.toLowerCase())) u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return null;
  }
}

function decodeImage(raw: unknown, mimeRaw: unknown) {
  const text = str(raw);
  const fromUrl = /^data:([^;]+);base64,/.exec(text);
  const mime = (str(mimeRaw) || (fromUrl ? fromUrl[1] : "image/jpeg")).toLowerCase();
  if (!IMAGE_TYPES[mime]) throw statusErr("Pictures must be JPEG, PNG or WebP", 400);
  const cleaned = text.replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
  if (!cleaned) throw statusErr("A picture is empty", 400);
  if (cleaned.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 4) throw statusErr("A picture is larger than 1 MB", 400);
  let bin: string;
  try {
    bin = atob(cleaned);
  } catch {
    throw statusErr("A picture is not valid base64", 400);
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw statusErr("A picture is larger than 1 MB", 400);
  return { bytes, mime };
}

/* ---------- storage (private bucket) ---------- */

function storageEnv() {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !key) throw statusErr("Storage is not configured", 500);
  return { url: url.replace(/\/$/, ""), key };
}

function encodePath(path: string) {
  return path.split("/").map((part) => encodeURIComponent(part)).join("/");
}

/** Stores a picture; overwrite replaces one already at the path (a marked copy). */
async function upload(path: string, bytes: Uint8Array, mime: string, overwrite = false) {
  const { url, key } = storageEnv();
  const headers: Record<string, string> = { Authorization: "Bearer " + key, apikey: key, "Content-Type": mime };
  if (overwrite) headers["x-upsert"] = "true";
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${encodePath(path)}`, {
    method: "POST",
    headers,
    body: bytes,
  });
  if (!res.ok) {
    await res.text();
    throw statusErr("Could not store a picture (" + res.status + ")", 500);
  }
}

async function removeObjects(paths: string[]) {
  if (!paths.length) return;
  const { url, key } = storageEnv();
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}`, {
    method: "DELETE",
    headers: { Authorization: "Bearer " + key, apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: paths }),
  });
  await res.text();
}

async function signedUrl(path: string): Promise<string | null> {
  const { url, key } = storageEnv();
  const res = await fetch(`${url}/storage/v1/object/sign/${BUCKET}/${encodePath(path)}`, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS }),
  });
  if (!res.ok) {
    await res.text();
    return null;
  }
  const j = await res.json() as { signedURL?: string };
  return j.signedURL ? `${url}/storage/v1${j.signedURL}` : null;
}

/* ---------- rows ---------- */

function asContext(v: unknown): Record<string, unknown> {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  if (typeof v === "string") {
    try {
      const o = JSON.parse(v);
      if (o && typeof o === "object" && !Array.isArray(o)) return o;
    } catch {
      /* not JSON */
    }
  }
  return {};
}

function toReport(r: Record<string, unknown>, full: boolean) {
  const paths = (r.image_paths as string[] | null) || [];
  const context = asContext(r.context);
  const out: Record<string, unknown> = {
    id: r.id,
    treeId: r.tree_id,
    treeName: r.tree_name ?? (context.treeName as string | undefined) ?? null,
    reporterId: r.contributor_id ?? null,
    reporterHandle: r.reporter_handle,
    reporterRole: r.reporter_role,
    kind: r.kind,
    description: r.description,
    page: r.page,
    url: r.url,
    appVersion: r.app_version,
    imageCount: paths.length,
    status: r.status,
    reviewNote: r.review_note,
    planRef: r.plan_ref,
    duplicateOf: r.duplicate_of,
    reviewedAt: iso(r.reviewed_at),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
  if (full) {
    out.context = context;
    out.pageText = r.page_text;
  }
  return out;
}

async function loadReport(pg: Client, tree: Tree, id: string) {
  const r = await pg.queryObject<Record<string, unknown>>`
    SELECT f.*, t.name AS tree_name
    FROM familytree.feedback_reports f
    JOIN familytree.trees t ON t.id = f.tree_id
    WHERE f.id = ${id}::uuid AND f.tree_id = ${tree.id}::uuid
  `;
  if (!r.rows[0]) throw statusErr("Report not found", 404);
  return r.rows[0];
}

/** The reporter of this report, or a tree admin. */
function requireReader(auth: Auth, r: Record<string, unknown>) {
  if (isAdmin(auth)) return;
  if (r.contributor_id && String(r.contributor_id) === String(auth.contributor.id)) return;
  throw statusErr("Report not found", 404);
}

function requireReviewer(auth: Auth) {
  if (!isAdmin(auth)) throw statusErr("Only a tree admin can review reports", 403);
}

/* ---------- send ---------- */

export async function submitFeedback(pg: Client, tree: Tree, auth: Auth, body: Body) {
  if (!mayReport(auth)) throw statusErr("Only tree admins can send reports for now.", 403);

  const kind = oneOf(body.kind, KINDS, "Kind");
  const description = str(body.description);
  if (!description) throw statusErr("Describe the bug or idea", 400);
  if (description.length > MAX_DESCRIPTION) {
    throw statusErr(`The description is too long (${MAX_DESCRIPTION} characters at most)`, 400);
  }

  const context: Record<string, unknown> = { ...asContext(body.context) };
  context.treeName = tree.name ?? null;
  const contextJson = JSON.stringify(context);
  if (contextJson.length > MAX_CONTEXT) throw statusErr("The captured details are too large", 400);

  const imagesIn = Array.isArray(body.images) ? body.images : [];
  if (imagesIn.length > MAX_IMAGES) throw statusErr(`${MAX_IMAGES} pictures at most`, 400);
  const images = imagesIn.map((img) => {
    const o = (img && typeof img === "object" ? img : {}) as Body;
    return decodeImage(o.base64 ?? o.data, o.mimeType ?? o.mime);
  });

  const contributorId = String(auth.contributor.id);
  const recent = await pg.queryObject<{ n: number }>`
    SELECT count(*)::int AS n FROM familytree.feedback_reports
    WHERE contributor_id = ${contributorId}::uuid AND created_at > now() - interval '1 hour'
  `;
  if (Number(recent.rows[0]?.n ?? 0) >= MAX_PER_HOUR) {
    throw statusErr("Too many reports in the last hour. Try again later.", 429);
  }

  const id = crypto.randomUUID();
  const paths: string[] = [];
  try {
    for (let i = 0; i < images.length; i++) {
      const path = `${id}/${i + 1}.${IMAGE_TYPES[images[i].mime]}`;
      await upload(path, images[i].bytes, images[i].mime);
      paths.push(path);
    }
    await pg.queryArray`
      INSERT INTO familytree.feedback_reports
        (id, tree_id, contributor_id, reporter_handle, reporter_role, kind, description,
         page, url, app_version, context, page_text, image_paths)
      VALUES (
        ${id}::uuid, ${tree.id}::uuid, ${contributorId}::uuid,
        ${String(auth.contributor.handle || "")}, ${isAdmin(auth) ? "admin" : "contributor"},
        ${kind}, ${description},
        ${optText(body.page, 60)}, ${cleanUrl(body.url)}, ${optText(body.appVersion, 60)},
        ${contextJson}::jsonb, ${optText(body.pageText, MAX_PAGE_TEXT)}, ${paths}::text[]
      )
    `;
  } catch (err) {
    await removeObjects(paths).catch(() => {});
    throw err;
  }
  return { success: true, id };
}

/* ---------- read ---------- */

export async function listFeedback(pg: Client, tree: Tree, auth: Auth, body: Body) {
  const all = isAdmin(auth) && !body.mine;
  const statusRaw = str(body.status).toLowerCase();
  const status = !statusRaw || statusRaw === "all" ? null : oneOf(statusRaw, STATUSES, "Status");
  const before = iso(body.before);
  const limit = Math.min(Math.max(Number(body.limit) || 50, 1), 100);
  const mineId = all ? null : String(auth.contributor.id);

  const rows = await pg.queryObject<Record<string, unknown>>`
    SELECT f.id, f.tree_id, f.contributor_id, f.reporter_handle, f.reporter_role, f.kind,
           f.description, f.page, f.url, f.app_version, f.context, f.image_paths, f.status,
           f.review_note, f.plan_ref, f.duplicate_of, f.reviewed_at, f.created_at, f.updated_at,
           t.name AS tree_name
    FROM familytree.feedback_reports f
    JOIN familytree.trees t ON t.id = f.tree_id
    WHERE f.tree_id = ${tree.id}::uuid
      AND (${mineId}::uuid IS NULL OR f.contributor_id = ${mineId}::uuid)
      AND (${status}::text IS NULL OR f.status = ${status}::text)
      AND (${before}::timestamptz IS NULL OR f.created_at < ${before}::timestamptz)
    ORDER BY f.created_at DESC
    LIMIT ${limit + 1}
  `;
  const counts = await pg.queryObject<{ status: string; n: number }>`
    SELECT status, count(*)::int AS n FROM familytree.feedback_reports
    WHERE tree_id = ${tree.id}::uuid
      AND (${mineId}::uuid IS NULL OR contributor_id = ${mineId}::uuid)
    GROUP BY status
  `;

  const page = rows.rows.slice(0, limit);
  return {
    success: true,
    reports: page.map((r) => toReport(r, false)),
    counts: Object.fromEntries(
      STATUSES.map((s) => [s, Number(counts.rows.find((c) => c.status === s)?.n ?? 0)]),
    ),
    nextBefore: rows.rows.length > limit ? iso(page[page.length - 1].created_at) : null,
    canReport: mayReport(auth),
    canReview: isAdmin(auth),
  };
}

export async function getFeedback(pg: Client, tree: Tree, auth: Auth, body: Body) {
  const r = await loadReport(pg, tree, uuidOf(body.id, "Report"));
  requireReader(auth, r);
  const images = await signedImages((r.image_paths as string[] | null) || []);
  return { success: true, report: { ...toReport(r, true), images } };
}

function signedImages(paths: string[]) {
  return Promise.all(paths.map(async (p) => ({ url: await signedUrl(p) })));
}

/**
 * Correct a report's kind or text, replace its pictures with marked copies, or add pictures: the
 * reporter while it is new, a tree admin at any status. images[]: { index (0-based in image_paths),
 * base64, mimeType } replaces; addImages[]: { base64, mimeType } adds, up to MAX_IMAGES in all.
 */
export async function editFeedback(pg: Client, tree: Tree, auth: Auth, body: Body) {
  const r = await loadReport(pg, tree, uuidOf(body.id, "Report"));
  requireReader(auth, r);
  if (!isAdmin(auth) && r.status !== "new") {
    throw statusErr("Only new reports can be edited by their reporter.", 409);
  }
  const kind = "kind" in body ? oneOf(body.kind, KINDS, "Kind") : String(r.kind);
  const description = "description" in body ? str(body.description) : String(r.description || "");
  if (!description) throw statusErr("Describe the bug or idea", 400);
  if (description.length > MAX_DESCRIPTION) {
    throw statusErr(`The description is too long (${MAX_DESCRIPTION} characters at most)`, 400);
  }
  const current = (r.image_paths as string[] | null) || [];
  const imagesIn = Array.isArray(body.images) ? body.images : [];
  const seen = new Set<number>();
  const replace = imagesIn.map((img) => {
    const o = (img && typeof img === "object" ? img : {}) as Body;
    const index = Number(o.index);
    if (!Number.isInteger(index) || index < 0 || index >= current.length || seen.has(index)) {
      throw statusErr("That picture is not part of this report", 400);
    }
    seen.add(index);
    return { index, ...decodeImage(o.base64 ?? o.data, o.mimeType ?? o.mime) };
  });
  const addIn = Array.isArray(body.addImages) ? body.addImages : [];
  if (current.length + addIn.length > MAX_IMAGES) throw statusErr(`${MAX_IMAGES} pictures at most`, 400);
  const add = addIn.map((img) => {
    const o = (img && typeof img === "object" ? img : {}) as Body;
    return decodeImage(o.base64 ?? o.data, o.mimeType ?? o.mime);
  });
  // A marked picture overwrites the stored one at <reportId>/<n>.<ext>; the unmarked original isn't kept.
  const paths = [...current];
  const old: string[] = [];
  for (const img of replace) {
    const path = `${r.id}/${img.index + 1}.${IMAGE_TYPES[img.mime]}`;
    await upload(path, img.bytes, img.mime, true);
    if (paths[img.index] !== path) {
      old.push(paths[img.index]);
      paths[img.index] = path;
    }
  }
  for (const img of add) {
    const path = `${r.id}/${paths.length + 1}.${IMAGE_TYPES[img.mime]}`;
    await upload(path, img.bytes, img.mime, true);
    paths.push(path);
  }
  await pg.queryArray`
    UPDATE familytree.feedback_reports
    SET kind = ${kind}, description = ${description}, image_paths = ${paths}::text[], updated_at = now()
    WHERE id = ${r.id}::uuid AND tree_id = ${tree.id}::uuid
  `;
  await removeObjects(old).catch(() => {});
  const full = await loadReport(pg, tree, String(r.id));
  return { success: true, report: { ...toReport(full, true), images: await signedImages(paths) } };
}

/* ---------- review ---------- */

export async function setFeedbackStatus(pg: Client, tree: Tree, auth: Auth, body: Body) {
  requireReviewer(auth);
  const id = uuidOf(body.id, "Report");
  const r = await loadReport(pg, tree, id);
  const status = oneOf(body.status ?? r.status, STATUSES, "Status");
  const reviewNote = "reviewNote" in body ? optText(body.reviewNote, 2000) : (r.review_note as string | null);
  const planRef = "planRef" in body ? optText(body.planRef, 300) : (r.plan_ref as string | null);
  let duplicateOf = "duplicateOf" in body
    ? (str(body.duplicateOf) ? uuidOf(body.duplicateOf, "Duplicate of") : null)
    : (r.duplicate_of as string | null);
  if (status !== "duplicate") duplicateOf = null;
  if (status === "duplicate") {
    if (!duplicateOf) throw statusErr("Say which report this one duplicates", 400);
    if (duplicateOf === id) throw statusErr("A report can't duplicate itself", 400);
    const other = await pg.queryObject`
      SELECT 1 FROM familytree.feedback_reports
      WHERE id = ${duplicateOf}::uuid AND tree_id = ${tree.id}::uuid
    `;
    if (!other.rows.length) throw statusErr("The report it duplicates was not found", 404);
  }
  await pg.queryArray`
    UPDATE familytree.feedback_reports
    SET status = ${status}, review_note = ${reviewNote}, plan_ref = ${planRef},
        duplicate_of = ${duplicateOf}::uuid,
        reviewed_at = CASE WHEN ${status} = 'new' THEN NULL ELSE coalesce(reviewed_at, now()) END,
        updated_at = now()
    WHERE id = ${id}::uuid AND tree_id = ${tree.id}::uuid
  `;
  return { success: true, report: toReport(await loadReport(pg, tree, id), false) };
}

export async function deleteFeedback(pg: Client, tree: Tree, auth: Auth, body: Body) {
  const r = await loadReport(pg, tree, uuidOf(body.id, "Report"));
  requireReader(auth, r);
  if (!isAdmin(auth) && r.status !== "new") {
    throw statusErr("Only new reports can be deleted by their reporter.", 409);
  }
  await pg.queryArray`DELETE FROM familytree.feedback_reports WHERE id = ${r.id}::uuid`;
  await removeObjects((r.image_paths as string[] | null) || []).catch(() => {});
  return { success: true };
}

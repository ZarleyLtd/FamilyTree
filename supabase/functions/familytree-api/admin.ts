/**
 * Tree admin actions: contributors, invites, codes and settings.
 * Their change_log rows use the target types in PRIVATE_TARGETS, which Recent changes leaves out.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { writeLog } from "./genealogy.ts";
import {
  type Auth,
  hashPassword,
  inTx,
  lockTree,
  randomCode,
  requireAdmin,
  requireId,
  type Row,
  sha256Hex,
  statusErr,
  UUID_RE,
} from "./util.ts";

function logAdmin(pg: Client, tree: Row, auth: Auth, targetType: string, targetId: string, summary: string, before?: unknown, after?: unknown) {
  return writeLog(pg, {
    treeId: String(tree.id),
    actorId: String(auth.contributor.id),
    actorName: String(auth.contributor.display_name),
    action: "update",
    targetType,
    targetId,
    summary,
    before,
    after,
  });
}

export async function listContributors(pg: Client, tree: Row, auth: Auth) {
  requireAdmin(auth);
  const r = await pg.queryObject<Row>`
    SELECT c.id, c.handle, c.display_name, c.role, c.disabled_at, c.last_seen_at, c.created_at,
      (SELECT count(*)::int FROM familytree.sessions s
        WHERE s.contributor_id = c.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS sessions
    FROM familytree.contributors c
    WHERE c.tree_id = ${tree.id}::uuid
    ORDER BY (c.disabled_at IS NOT NULL), lower(c.display_name), c.handle
  `;
  return {
    contributors: r.rows.map((c) => ({
      id: c.id,
      handle: c.handle,
      displayName: c.display_name,
      role: c.role,
      disabled: !!c.disabled_at,
      lastSeenAt: c.last_seen_at,
      createdAt: c.created_at,
      sessions: Number(c.sessions) || 0,
    })),
  };
}

async function loadContributor(pg: Client, tree: Row, id: unknown) {
  const cid = String(id || "").trim();
  if (UUID_RE.test(cid)) {
    const r = await pg.queryObject<Row>`
      SELECT * FROM familytree.contributors
      WHERE id = ${cid}::uuid AND tree_id = ${tree.id}::uuid LIMIT 1
    `;
    if (r.rows[0]) return r.rows[0];
  }
  throw statusErr("Contributor not found", 404);
}

const shown = (c: Row) => ({ handle: c.handle, displayName: c.display_name, role: c.role, disabled: !!c.disabled_at });

export async function updateContributor(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const treeId = String(tree.id);
  return await inTx(pg, async () => {
    await lockTree(pg, treeId);
    // Look again under the lock: another admin may just have changed this account's own role.
    const actor = await loadContributor(pg, tree, auth.contributor.id);
    if (actor.role !== "admin" || actor.disabled_at) throw statusErr("Admin only", 403);
    const before = await loadContributor(pg, tree, body.id);
    const self = String(before.id) === String(actor.id);
    const name = body.displayName == null ? String(before.display_name) : String(body.displayName).trim();
    if (!name) throw statusErr("Display name is required", 400);
    if (name.length > 80) throw statusErr("Display name is too long", 400);
    const role = body.role == null ? String(before.role) : String(body.role);
    if (role !== "admin" && role !== "contributor") throw statusErr("role must be admin or contributor", 400);
    if (body.disabled != null && typeof body.disabled !== "boolean") throw statusErr("disabled must be true or false", 400);
    const wasDisabled = !!before.disabled_at;
    const disabled = body.disabled == null ? wasDisabled : body.disabled === true;
    const losesAdmin = before.role === "admin" && !wasDisabled && (role !== "admin" || disabled);
    if (losesAdmin) {
      const n = await pg.queryObject<{ n: number }>`
        SELECT count(*)::int AS n FROM familytree.contributors
        WHERE tree_id = ${treeId}::uuid AND role = 'admin' AND disabled_at IS NULL AND id <> ${before.id}::uuid
      `;
      if (!Number(n.rows[0]?.n)) throw statusErr("The tree needs at least one admin", 409);
      if (self) throw statusErr("Ask another admin to change your own role or access", 409);
    }
    await pg.queryArray`
      UPDATE familytree.contributors SET
        display_name = ${name},
        role = ${role},
        disabled_at = CASE WHEN ${disabled}::boolean THEN coalesce(disabled_at, now()) ELSE NULL END
      WHERE id = ${before.id}::uuid
    `;
    if (disabled && !wasDisabled) {
      await pg.queryArray`
        UPDATE familytree.sessions SET revoked_at = now()
        WHERE contributor_id = ${before.id}::uuid AND revoked_at IS NULL
      `;
      await pg.queryArray`
        UPDATE familytree.invites SET expires_at = now()
        WHERE tree_id = ${treeId}::uuid AND used_at IS NULL AND expires_at > now()
          AND (created_by = ${before.id}::uuid OR (purpose = 'reset' AND contributor_id = ${before.id}::uuid))
      `;
    }
    const after = await loadContributor(pg, tree, before.id);
    const did: string[] = [];
    if (name !== before.display_name) did.push(`Renamed ${before.display_name} to ${name}`);
    if (role !== before.role) did.push(role === "admin" ? `Made ${name} an admin` : `Removed ${name} as an admin`);
    if (disabled !== wasDisabled) did.push(disabled ? `Disabled ${name}` : `Enabled ${name}`);
    if (did.length) {
      await logAdmin(pg, tree, auth, "contributors", String(before.id), did.join("; "), shown(before), shown(after));
    }
    return { contributor: { id: after.id, ...shown(after) } };
  });
}

export async function revokeSessions(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const c = await loadContributor(pg, tree, body.contributorId);
  await inTx(pg, async () => {
    await pg.queryArray`
      UPDATE familytree.sessions SET revoked_at = now()
      WHERE contributor_id = ${c.id}::uuid AND revoked_at IS NULL AND id <> ${auth.session.id}::uuid
    `;
    await logAdmin(pg, tree, auth, "contributors", String(c.id), `Signed ${c.display_name} out everywhere`);
  });
  return { ok: true };
}

export async function issueInvite(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const purpose = String(body.purpose || "register");
  if (purpose !== "register" && purpose !== "reset") throw statusErr("purpose must be register or reset", 400);
  const label = String(body.label || "").trim().slice(0, 80) || null;
  // Only a reset code names a contributor; a register invite gets one when it is claimed.
  let contributorId: string | null = null;
  let handle: unknown = null;
  if (purpose === "reset") {
    if (!body.contributorId) throw statusErr("contributorId is required for a reset code", 400);
    const c = await loadContributor(pg, tree, body.contributorId);
    if (c.disabled_at) throw statusErr("This contributor has been disabled", 403);
    contributorId = String(c.id);
    handle = c.handle;
  }
  const code = randomCode(8);
  const codeHash = await sha256Hex(code);
  const hours = purpose === "reset" ? 24 : 30 * 24;
  const ins = await pg.queryObject<Row>`
    INSERT INTO familytree.invites
      (tree_id, purpose, code_hash, label, contributor_id, created_by, expires_at)
    VALUES (
      ${tree.id}::uuid, ${purpose}, ${codeHash}, ${label}, ${contributorId}::uuid,
      ${auth.contributor.id}::uuid, now() + (${String(hours)} || ' hours')::interval
    )
    RETURNING id, purpose, label, expires_at
  `;
  const data = ins.rows[0];
  return { code, expiresAt: data.expires_at, invite: data, handle };
}

export async function listInvites(pg: Client, tree: Row, auth: Auth) {
  requireAdmin(auth);
  const r = await pg.queryObject<Row>`
    SELECT i.id, i.purpose, i.label, i.expires_at, i.used_at, i.created_at, i.contributor_id,
      by.display_name AS created_by_name, who.display_name AS for_name
    FROM familytree.invites i
    LEFT JOIN familytree.contributors by ON by.id = i.created_by
    LEFT JOIN familytree.contributors who ON who.id = i.contributor_id
    WHERE i.tree_id = ${tree.id}::uuid AND i.used_at IS NULL AND i.expires_at > now()
    ORDER BY i.created_at DESC
  `;
  return { invites: r.rows };
}

export async function revokeInvite(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const id = requireId(body.inviteId, "inviteId");
  await inTx(pg, async () => {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.invites SET expires_at = now()
      WHERE id = ${id}::uuid AND tree_id = ${tree.id}::uuid AND used_at IS NULL AND expires_at > now()
      RETURNING purpose, label
    `;
    const inv = r.rows[0];
    if (!inv) throw statusErr("That invite has already been used, cancelled or expired", 404);
    const what = inv.purpose === "reset" ? "a reset code" : "an invite" + (inv.label ? ` (${inv.label})` : "");
    await logAdmin(pg, tree, auth, "invites", id, "Cancelled " + what);
  });
  return { ok: true };
}

export async function rotateCodes(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const which = String(body.which || "");
  if (which !== "admin" && which !== "share") throw statusErr("which must be admin or share", 400);
  const code = randomCode(which === "admin" ? 8 : 6);
  await inTx(pg, async () => {
    if (which === "admin") {
      await pg.queryArray`
        UPDATE familytree.trees SET admin_code_hash = ${hashPassword(code)} WHERE id = ${tree.id}::uuid
      `;
    } else {
      await pg.queryArray`UPDATE familytree.trees SET share_code = ${code} WHERE id = ${tree.id}::uuid`;
    }
    await logAdmin(pg, tree, auth, "trees", String(tree.id), which === "admin" ? "Made a new admin code" : "Made a new share code");
  });
  return { which, code };
}

export function treeSettings(tree: Row): Row {
  const raw = tree.settings;
  if (raw && typeof raw === "object") return raw as Row;
  try {
    return JSON.parse(String(raw || "{}")) as Row;
  } catch {
    return {};
  }
}

function settingsOut(tree: Row) {
  const s = treeSettings(tree);
  return { name: tree.name, homePersonId: s.homePersonId ?? null, livingAgeLimit: Number(s.livingAgeLimit) || 110 };
}

export function getTreeSettings(_pg: Client, tree: Row, auth: Auth) {
  requireAdmin(auth);
  return Promise.resolve(settingsOut(tree));
}

export async function updateTreeSettings(pg: Client, tree: Row, auth: Auth, body: Row) {
  requireAdmin(auth);
  const was = settingsOut(tree);
  const name = body.name == null ? String(was.name) : String(body.name).trim();
  if (!name) throw statusErr("Tree name is required", 400);
  if (name.length > 80) throw statusErr("Tree name is too long", 400);
  const age = body.livingAgeLimit == null ? was.livingAgeLimit : Number(body.livingAgeLimit);
  if (!Number.isInteger(age) || age < 80 || age > 130) throw statusErr("The age must be between 80 and 130", 400);
  let home = was.homePersonId;
  if (body.homePersonId !== undefined) {
    home = body.homePersonId ? requireId(body.homePersonId, "homePersonId") : null;
    if (home) {
      const p = await pg.queryObject<Row>`
        SELECT id FROM familytree.persons
        WHERE id = ${home}::uuid AND tree_id = ${tree.id}::uuid AND deleted_at IS NULL LIMIT 1
      `;
      if (!p.rows[0]) throw statusErr("Person not found", 404);
    }
  }
  const patch = JSON.stringify({ homePersonId: home, livingAgeLimit: age });
  return await inTx(pg, async () => {
    const r = await pg.queryObject<Row>`
      UPDATE familytree.trees SET name = ${name}, settings = settings || ${patch}::jsonb
      WHERE id = ${tree.id}::uuid RETURNING *
    `;
    const now = settingsOut(r.rows[0]);
    await logAdmin(pg, tree, auth, "trees", String(tree.id), "Changed the tree settings", was, now);
    return now;
  });
}

/**
 * Helpers shared by the familytree-api modules: codes, hashing, admin check, transactions.
 */
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import bcrypt from "https://esm.sh/bcryptjs@2.4.3";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BCRYPT_COST = 10;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Row = Record<string, unknown>;
export type Auth = { session: Row; contributor: Row };

export function statusErr(message: string, status: number) {
  const err = new Error(message) as Error & { status?: number };
  err.status = status;
  return err;
}

export function randomCode(len = 6) {
  let s = "";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return s;
}

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hashPassword(password: string) {
  return bcrypt.hashSync(password, BCRYPT_COST);
}

export function checkPassword(password: string, hash: string) {
  return bcrypt.compareSync(password, hash);
}

export function requireAdmin(auth: { contributor: Row }) {
  if (auth.contributor.role !== "admin") throw statusErr("Admin only", 403);
}

export function requireId(value: unknown, label = "id") {
  const id = String(value || "").trim();
  if (!UUID_RE.test(id)) throw statusErr(label + " is not a valid id", 400);
  return id;
}

const depth = new WeakMap<Client, number>();

/** Run fn in a transaction. Nested calls join the outer one, so helpers can be reused inside bigger changes. */
export async function inTx<T>(pg: Client, fn: () => Promise<T>): Promise<T> {
  const d = depth.get(pg) || 0;
  if (d > 0) return await fn();
  depth.set(pg, 1);
  await pg.queryArray`BEGIN`;
  try {
    const out = await fn();
    await pg.queryArray`COMMIT`;
    return out;
  } catch (e) {
    try {
      await pg.queryArray`ROLLBACK`;
    } catch {
      /* ignore */
    }
    throw e;
  } finally {
    depth.set(pg, 0);
  }
}

/** Serialises changes that must see each other (family links, admin roles). Call inside inTx. */
export async function lockTree(pg: Client, treeId: string) {
  await pg.queryArray`SELECT id FROM familytree.trees WHERE id = ${treeId}::uuid FOR UPDATE`;
}

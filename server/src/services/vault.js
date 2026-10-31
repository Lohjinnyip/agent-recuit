import crypto from 'node:crypto';
import { sql } from '../db/index.js';
import { verifyPassword } from './auth.js';

// "Login details": saved job-site logins behind a PIN.
// - Each entry is stored as one AES-256-GCM encrypted JSON blob, keyed by VAULT_KEY (env only),
//   so the database alone never reveals a password.
// - The PIN is stored only as a scrypt hash (VAULT_PIN_HASH). A correct PIN unlocks the current
//   sign-in session for a few minutes; every vault request extends that window.

const UNLOCK_MS = 5 * 60 * 1000;
const MAX_FAILURES = 5;
const COOLDOWN_MS = 5 * 60 * 1000;
const FIELDS = ['site', 'url', 'username', 'password', 'notes'];

export const vaultConfigured = () => !!(process.env.VAULT_PIN_HASH && process.env.VAULT_KEY);

function key() {
  const k = Buffer.from(process.env.VAULT_KEY || '', 'base64');
  if (k.length !== 32) throw Object.assign(new Error('VAULT_KEY must be 32 bytes (base64).'), { status: 503 });
  return k;
}

function encrypt(entry) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(entry), 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), body.toString('base64')].join('.');
}

function decrypt(blob) {
  const [, iv, tag, body] = blob.split('.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(body, 'base64')), decipher.final()]).toString('utf8'));
}

/** Keeps only known fields, trimmed and length-capped. */
export function cleanEntry(input = {}) {
  const entry = {};
  for (const f of FIELDS) entry[f] = String(input[f] ?? '').trim().slice(0, f === 'notes' ? 2000 : 300);
  if (!entry.site) throw Object.assign(new Error('Add the site name.'), { status: 400 });
  return entry;
}

/* ---------- PIN / unlock ---------- */

export async function vaultStatus(tokenHash) {
  const [[session], [state]] = await Promise.all([
    sql`SELECT vault_until FROM sessions WHERE token_hash = ${tokenHash}`,
    sql`SELECT locked_until FROM vault_state WHERE id = 1`,
  ]);
  const lockedMs = state?.locked_until ? new Date(state.locked_until) - Date.now() : 0;
  return {
    configured: vaultConfigured(),
    unlocked: !!session?.vault_until && new Date(session.vault_until) > new Date(),
    retryInMs: Math.max(0, lockedMs),
  };
}

/** Returns { ok } or { ok: false, retryInMs, attemptsLeft }. */
export async function unlock(tokenHash, pin) {
  const [state] = await sql`SELECT failures, locked_until FROM vault_state WHERE id = 1`;
  if (state?.locked_until && new Date(state.locked_until) > new Date()) {
    return { ok: false, retryInMs: new Date(state.locked_until) - Date.now() };
  }

  if (verifyPassword(String(pin ?? ''), process.env.VAULT_PIN_HASH)) {
    await sql`UPDATE vault_state SET failures = 0, locked_until = NULL WHERE id = 1`;
    await sql`UPDATE sessions SET vault_until = ${new Date(Date.now() + UNLOCK_MS)} WHERE token_hash = ${tokenHash}`;
    return { ok: true };
  }

  const failures = (state?.failures || 0) + 1;
  if (failures >= MAX_FAILURES) {
    await sql`UPDATE vault_state SET failures = 0, locked_until = ${new Date(Date.now() + COOLDOWN_MS)} WHERE id = 1`;
    return { ok: false, retryInMs: COOLDOWN_MS };
  }
  await sql`UPDATE vault_state SET failures = ${failures} WHERE id = 1`;
  return { ok: false, attemptsLeft: MAX_FAILURES - failures };
}

export async function lock(tokenHash) {
  await sql`UPDATE sessions SET vault_until = NULL WHERE token_hash = ${tokenHash}`;
}

/** True if this session is unlocked; slides the window forward. */
export async function touchUnlock(tokenHash) {
  const rows = await sql`
    UPDATE sessions SET vault_until = ${new Date(Date.now() + UNLOCK_MS)}
    WHERE token_hash = ${tokenHash} AND vault_until > now()
    RETURNING 1`;
  return rows.length > 0;
}

/* ---------- Entries ---------- */

export async function listEntries() {
  const rows = await sql`SELECT id, data, updated_at FROM vault_entries ORDER BY updated_at DESC`;
  return rows.map((r) => ({ id: r.id, updatedAt: r.updated_at, ...decrypt(r.data) }));
}

export async function createEntry(input) {
  const entry = cleanEntry(input);
  const [row] = await sql`INSERT INTO vault_entries (data) VALUES (${encrypt(entry)}) RETURNING id, updated_at`;
  return { id: row.id, updatedAt: row.updated_at, ...entry };
}

export async function updateEntry(id, input) {
  const entry = cleanEntry(input);
  const [row] = await sql`
    UPDATE vault_entries SET data = ${encrypt(entry)}, updated_at = now() WHERE id = ${id} RETURNING id, updated_at`;
  if (!row) throw Object.assign(new Error('Entry not found.'), { status: 404 });
  return { id: row.id, updatedAt: row.updated_at, ...entry };
}

export async function deleteEntry(id) {
  await sql`DELETE FROM vault_entries WHERE id = ${id}`;
}

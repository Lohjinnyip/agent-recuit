import { sql } from '../db/index.js';
import { verifyPassword } from './auth.js';

// Second lock for the Login details page.
// - The PIN is stored only as a scrypt hash (VAULT_PIN_HASH).
// - A correct PIN unlocks the current sign-in session for a few minutes; each request extends it.
// - Wrong PINs are counted across all sessions; too many start a cooldown.

const UNLOCK_MS = 5 * 60 * 1000;
const MAX_FAILURES = 5;
const COOLDOWN_MS = 5 * 60 * 1000;

export const pinConfigured = () => !!process.env.VAULT_PIN_HASH;

export async function pinStatus(tokenHash) {
  const [[session], [state]] = await Promise.all([
    sql`SELECT vault_until FROM sessions WHERE token_hash = ${tokenHash}`,
    sql`SELECT locked_until FROM vault_state WHERE id = 1`,
  ]);
  const lockedMs = state?.locked_until ? new Date(state.locked_until) - Date.now() : 0;
  return {
    configured: pinConfigured(),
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

/** Devices currently signed in, newest first. Token hashes never leave the server. */
export async function activeSessions(currentTokenHash) {
  const rows = await sql`
    SELECT token_hash, username, created_at, expires_at, user_agent
    FROM sessions WHERE expires_at > now() ORDER BY created_at DESC`;
  return rows.map((r) => ({
    username: r.username,
    signedInAt: r.created_at,
    expiresAt: r.expires_at,
    userAgent: r.user_agent,
    current: r.token_hash === currentTokenHash,
  }));
}

import crypto from 'node:crypto';
import { sql } from '../db/index.js';

// Single-user authentication.
// - The password is stored only as a scrypt hash (AUTH_PASSWORD_HASH env var).
// - A session is a random token in an httpOnly cookie; the database keeps only its SHA-256,
//   so a leaked database cannot be replayed as a login.

export const SESSION_COOKIE = 'ra_session';
const SHORT_SESSION_MS = 12 * 60 * 60 * 1000; // browser session ("keep me signed in" off)
const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/* ---------- Password hashing (scrypt) ---------- */

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  const [scheme, n, salt, hash] = (stored || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(salt, 'base64'), expected.length, { ...SCRYPT, N: Number(n) });
  return crypto.timingSafeEqual(actual, expected);
}

const equalStrings = (a, b) => crypto.timingSafeEqual(Buffer.from(sha256(a.toLowerCase())), Buffer.from(sha256(b.toLowerCase())));

export const authConfigured = () => !!(process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD_HASH);

/* ---------- Login / sessions ---------- */

/** Returns { ok, token, maxAge, remember } or { ok: false }. Always runs the hash to keep timing flat. */
export async function attemptLogin({ username = '', password = '', remember = false, userAgent }) {
  const userOk = authConfigured() && equalStrings(String(username).trim(), process.env.AUTH_USERNAME);
  const passOk = verifyPassword(String(password), process.env.AUTH_PASSWORD_HASH || hashPassword('placeholder'));
  if (!userOk || !passOk) return { ok: false };

  const token = crypto.randomBytes(32).toString('base64url');
  const maxAge = remember ? LONG_SESSION_MS : SHORT_SESSION_MS;
  await sql`
    INSERT INTO sessions (token_hash, username, expires_at, user_agent)
    VALUES (${sha256(token)}, ${process.env.AUTH_USERNAME}, ${new Date(Date.now() + maxAge)}, ${userAgent?.slice(0, 200) ?? null})`;
  // Housekeeping: drop expired sessions.
  sql`DELETE FROM sessions WHERE expires_at < now()`.catch(() => {});
  return { ok: true, token, maxAge, remember };
}

export async function sessionFromToken(token) {
  if (!token) return null;
  const tokenHash = sha256(token);
  const [row] = await sql`SELECT username FROM sessions WHERE token_hash = ${tokenHash} AND expires_at > now()`;
  return row ? { username: row.username, tokenHash } : null;
}

export async function destroySession(token) {
  if (token) await sql`DELETE FROM sessions WHERE token_hash = ${sha256(token)}`;
}

export function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

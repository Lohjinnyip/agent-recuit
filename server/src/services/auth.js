import crypto from 'node:crypto';
import { db } from '../db/index.js';

// Single-user authentication.
// - The password is stored only as a scrypt hash (AUTH_PASSWORD_HASH in server/.env).
// - A session is a random token in an httpOnly cookie; the database keeps only its SHA-256,
//   so a leaked database cannot be replayed as a login.
// - Repeated failures lock sign-in for a while to stop password guessing.

export const SESSION_COOKIE = 'ra_session';
const SHORT_SESSION_MS = 12 * 60 * 60 * 1000; // browser session ("keep me signed in" off)
const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash  TEXT PRIMARY KEY,
    username    TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at  INTEGER NOT NULL,     -- epoch ms
    user_agent  TEXT
  );
`);

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/* ---------- Password hashing (scrypt) ---------- */

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function verifyPassword(password, stored) {
  const [scheme, n, salt, hash] = (stored || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(salt, 'base64'), expected.length, { ...SCRYPT, N: Number(n) });
  return crypto.timingSafeEqual(actual, expected);
}

const equalStrings = (a, b) => {
  const ha = sha256(a.toLowerCase());
  const hb = sha256(b.toLowerCase());
  return crypto.timingSafeEqual(Buffer.from(ha), Buffer.from(hb));
};

export const authConfigured = () => !!(process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD_HASH);

/* ---------- Brute-force protection ---------- */

const failures = new Map(); // ip -> { count, lockedUntil }

export function lockoutRemaining(ip) {
  const entry = failures.get(ip);
  if (!entry?.lockedUntil) return 0;
  const left = entry.lockedUntil - Date.now();
  if (left <= 0) {
    failures.delete(ip);
    return 0;
  }
  return left;
}

function recordFailure(ip) {
  const entry = failures.get(ip) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) entry.lockedUntil = Date.now() + LOCKOUT_MS;
  failures.set(ip, entry);
  return Math.max(0, MAX_FAILURES - entry.count);
}

/* ---------- Login / sessions ---------- */

/** Returns { ok, token, maxAge } or { ok: false, attemptsLeft }. Always runs the hash to keep timing flat. */
export function attemptLogin({ username = '', password = '', remember = false, ip, userAgent }) {
  const userOk = authConfigured() && equalStrings(String(username).trim(), process.env.AUTH_USERNAME);
  const passOk = verifyPassword(String(password), process.env.AUTH_PASSWORD_HASH || hashPassword('placeholder'));
  if (!userOk || !passOk) return { ok: false, attemptsLeft: recordFailure(ip) };

  failures.delete(ip);
  const token = crypto.randomBytes(32).toString('base64url');
  const maxAge = remember ? LONG_SESSION_MS : SHORT_SESSION_MS;
  db.prepare('INSERT INTO sessions (token_hash, username, expires_at, user_agent) VALUES (?, ?, ?, ?)').run(
    sha256(token),
    process.env.AUTH_USERNAME,
    Date.now() + maxAge,
    userAgent?.slice(0, 200) ?? null,
  );
  return { ok: true, token, maxAge, remember };
}

export function sessionFromToken(token) {
  if (!token) return null;
  const row = db.prepare('SELECT username, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token));
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    return null;
  }
  return { username: row.username };
}

export function destroySession(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

export function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

// Clean up expired sessions on start-up.
db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

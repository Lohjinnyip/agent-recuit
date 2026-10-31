import { db } from '../db/index.js';

// Tracks how much of each limited free quota is left.
// - JSearch: exact numbers from RapidAPI's X-RateLimit-* response headers.
// - AI: Google does not report the remaining daily allowance, so we count our own requests per day.

db.exec(`
  CREATE TABLE IF NOT EXISTS api_quota (
    service     TEXT PRIMARY KEY,
    remaining   INTEGER,
    quota       INTEGER,
    reset_at    TEXT,               -- ISO time when the quota refills
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS ai_requests (
    day    TEXT PRIMARY KEY,        -- YYYY-MM-DD, local time
    count  INTEGER NOT NULL DEFAULT 0
  );
`);

/** Save the quota RapidAPI reports in its response headers. */
export function recordRapidApiQuota(service, headers) {
  const remaining = Number(headers.get('x-ratelimit-requests-remaining'));
  const quota = Number(headers.get('x-ratelimit-requests-limit'));
  const resetSeconds = Number(headers.get('x-ratelimit-requests-reset'));
  if (!Number.isFinite(remaining) || !Number.isFinite(quota)) return;
  const resetAt = Number.isFinite(resetSeconds) ? new Date(Date.now() + resetSeconds * 1000).toISOString() : null;
  db.prepare(`
    INSERT INTO api_quota (service, remaining, quota, reset_at, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(service) DO UPDATE SET remaining = excluded.remaining, quota = excluded.quota, reset_at = excluded.reset_at, updated_at = excluded.updated_at
  `).run(service, remaining, quota, resetAt);
}

export function getQuota(service) {
  const row = db.prepare('SELECT remaining, quota, reset_at, updated_at FROM api_quota WHERE service = ?').get(service);
  if (!row) return null;
  // Past the reset time the allowance has refilled.
  if (row.reset_at && new Date(row.reset_at) < new Date()) return { ...row, remaining: row.quota };
  return row;
}

const today = () => new Date().toLocaleDateString('en-CA');

export function countAiRequest() {
  db.prepare('INSERT INTO ai_requests (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = count + 1').run(today());
}

export const aiRequestsToday = () => db.prepare('SELECT count FROM ai_requests WHERE day = ?').get(today())?.count ?? 0;

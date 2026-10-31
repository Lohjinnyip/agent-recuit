import { sql, TIME_ZONE } from '../db/index.js';

// Tracks how much of each limited free quota is left.
// - JSearch: exact numbers from RapidAPI's X-RateLimit-* response headers.
// - AI: Google does not report the remaining daily allowance, so we count our own requests per day.

/** Save the quota RapidAPI reports in its response headers. */
export async function recordRapidApiQuota(service, headers) {
  const remaining = Number(headers.get('x-ratelimit-requests-remaining'));
  const quota = Number(headers.get('x-ratelimit-requests-limit'));
  const resetSeconds = Number(headers.get('x-ratelimit-requests-reset'));
  if (!Number.isFinite(remaining) || !Number.isFinite(quota)) return;
  const resetAt = Number.isFinite(resetSeconds) ? new Date(Date.now() + resetSeconds * 1000) : null;
  await sql`
    INSERT INTO api_quota (service, remaining, quota, reset_at, updated_at) VALUES (${service}, ${remaining}, ${quota}, ${resetAt}, now())
    ON CONFLICT (service) DO UPDATE SET remaining = excluded.remaining, quota = excluded.quota, reset_at = excluded.reset_at, updated_at = now()`;
}

export async function getQuota(service) {
  const [row] = await sql`SELECT remaining, quota, reset_at, updated_at FROM api_quota WHERE service = ${service}`;
  if (!row) return null;
  // Past the reset time the allowance has refilled.
  if (row.reset_at && new Date(row.reset_at) < new Date()) return { ...row, remaining: row.quota };
  return row;
}

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE });

/** Count one AI request. Never blocks or fails the request itself. */
export function countAiRequest() {
  sql`INSERT INTO ai_requests (day, count) VALUES (${today()}, 1) ON CONFLICT (day) DO UPDATE SET count = ai_requests.count + 1`.catch(() => {});
}

export async function aiRequestsToday() {
  const [row] = await sql`SELECT count FROM ai_requests WHERE day = ${today()}`;
  return row?.count ?? 0;
}

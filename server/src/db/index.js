import postgres from 'postgres';
import '../config.js'; // loads server/.env

// Supabase Postgres through the *session* pooler (port 5432). The transaction pooler (6543)
// stalls when postgres.js pipelines several queries on one connection, which it does whenever
// a request runs queries in parallel. The schema lives in Supabase migrations.
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Add your Supabase pooler connection string to server/.env.');
}

// Seconds before an unused connection is closed. Short on Vercel, where api/index.js keeps the
// instance awake this long after each request so connections close before it is frozen.
export const DB_IDLE_TIMEOUT = process.env.VERCEL ? 3 : 20;

export const sql = postgres(process.env.DATABASE_URL, {
  prepare: false, // harmless in session mode; keeps us compatible with any pooler
  max: Number(process.env.DB_POOL_MAX) || 3, // few connections per instance; single-user app
  idle_timeout: DB_IDLE_TIMEOUT,
  connect_timeout: 15,
  ssl: 'require',
  transform: { undefined: null },
  // bigint ids and COUNT(*) as plain numbers (our values stay far below 2^53).
  types: { bigint: { to: 20, from: [20], serialize: (x) => String(x), parse: (x) => Number(x) } },
});

export const STATUSES = [
  'Discovered',
  'Shortlisted',
  'Ready to Apply',
  'Pending Approval',
  'Applied',
  'Interview',
  'Rejected',
  'No Response',
];

// Dates shown to the user are grouped in Malaysian time.
export const TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Kuala_Lumpur';

import { sql } from '../db/index.js';

// The master profile lives in the single-row `profile` table. The app only reads it;
// edit server/data/profile.json and run `npm run push-profile -w server` to update it.
export async function loadProfile() {
  const [row] = await sql`SELECT data, updated_at FROM profile WHERE id = 1`;
  if (!row) {
    throw Object.assign(new Error('Master profile not found. Run: npm run push-profile -w server'), { status: 404 });
  }
  return { ...row.data, _updatedAt: row.updated_at };
}

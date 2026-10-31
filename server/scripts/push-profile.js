// Upload server/data/profile.json as the master profile.
//   npm run push-profile -w server
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from '../src/db/index.js';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'profile.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const key of ['name', 'email', 'skills', 'projects', 'experience', 'education']) {
  if (!data[key]) throw new Error(`profile.json is missing "${key}"`);
}

await sql`
  INSERT INTO profile (id, data, updated_at) VALUES (1, ${sql.json(data)}, now())
  ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = now()`;
console.log(`Master profile updated for ${data.name}.`);
await sql.end();

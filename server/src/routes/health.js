import { Router } from 'express';
import { sql } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';

const router = Router();

router.get('/', async (_req, res) => {
  const [{ jobs }] = await sql`SELECT COUNT(*)::int AS jobs FROM jobs`;
  res.json({
    ok: true,
    database: 'connected',
    databasePath: 'Supabase Postgres (Singapore)',
    profilePath: 'Supabase · profile table (edit server/data/profile.json, then npm run push-profile -w server)',
    jobs,
    ai: { provider: config.ai.label, configured: hasAI(), keyName: config.ai.keyName, model: config.ai.model },
    jobSearch: hasJobSearch() ? 'configured' : 'missing OPENWEBNINJA_API_KEY (or RAPIDAPI_KEY)',
  });
});

export default router;

import { Router } from 'express';
import path from 'node:path';
import { db } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { jobs } = db.prepare('SELECT COUNT(*) AS jobs FROM jobs').get();
  res.json({
    ok: true,
    database: 'connected',
    databasePath: path.join(config.dataDir, 'recruiter.db'),
    profilePath: path.join(config.dataDir, 'profile.json'),
    jobs,
    ai: { provider: config.ai.label, configured: hasAI(), keyName: config.ai.keyName, model: config.ai.model },
    jobSearch: hasJobSearch() ? 'configured' : 'missing RAPIDAPI_KEY',
  });
});

export default router;

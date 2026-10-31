import { Router } from 'express';
import path from 'node:path';
import { db } from '../db/index.js';
import { config, hasJobSearch, hasOpenAI } from '../config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { jobs } = db.prepare('SELECT COUNT(*) AS jobs FROM jobs').get();
  res.json({
    ok: true,
    database: 'connected',
    databasePath: path.join(config.dataDir, 'recruiter.db'),
    profilePath: path.join(config.dataDir, 'profile.json'),
    jobs,
    openai: hasOpenAI() ? 'configured' : 'missing OPENAI_API_KEY',
    model: config.openaiModel,
    jobSearch: hasJobSearch() ? 'configured' : 'missing RAPIDAPI_KEY',
  });
});

export default router;

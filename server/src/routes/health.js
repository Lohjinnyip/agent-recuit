import { Router } from 'express';
import { db } from '../db/index.js';
import { config, hasOpenAI } from '../config.js';

const router = Router();

router.get('/', (_req, res) => {
  const { jobs } = db.prepare('SELECT COUNT(*) AS jobs FROM jobs').get();
  res.json({
    ok: true,
    database: 'connected',
    jobs,
    openai: hasOpenAI() ? 'configured' : 'missing OPENAI_API_KEY',
    model: config.openaiModel,
  });
});

export default router;

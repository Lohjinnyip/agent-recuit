import { Router } from 'express';
import { sql } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';
import { MAX_TO_SCORE, QUERIES, engineAvailable, isRunning, latestRun, startHunt } from '../services/hunt.js';
import { hasJobspy } from '../services/jobspy.js';
import { aiRequestsToday, getQuota } from '../services/usage.js';
import { nextQuotaReset } from '../services/ai.js';

const router = Router();

async function usage() {
  const [q, usedToday] = await Promise.all([getQuota('jsearch'), aiRequestsToday()]);
  return {
    jobspy: { available: hasJobspy() },
    jsearch: {
      configured: hasJobSearch(),
      remaining: q?.remaining ?? null,
      limit: q?.quota ?? null,
      resetAt: q?.reset_at ?? null,
      perHunt: QUERIES.length,
      huntsLeft: q ? Math.floor(q.remaining / QUERIES.length) : null,
    },
    ai: { configured: hasAI(), provider: config.ai.label, usedToday, perHunt: MAX_TO_SCORE, resetAt: nextQuotaReset().toISOString() },
  };
}

router.get('/', async (_req, res) => {
  const run = await latestRun();
  const ids = run?.added_ids ?? [];
  const [added, limits] = await Promise.all([
    ids.length
      ? sql`
          SELECT j.id, j.company, j.title, j.location, j.url, m.score
          FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
          WHERE j.id IN ${sql(ids)}
          ORDER BY m.score DESC NULLS LAST, j.id`
      : [],
    usage(),
  ]);
  res.json({
    source: engineAvailable(),
    running: isRunning(run),
    daily: process.env.HUNT_DAILY === 'true' || !!process.env.VERCEL,
    run,
    added,
    usage: limits,
  });
});

router.post('/', async (_req, res) => {
  const { run, alreadyRunning } = await startHunt({ trigger: 'manual' });
  res.status(alreadyRunning ? 200 : 202).json({ run, alreadyRunning });
});

export default router;

import { Router } from 'express';
import { db } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';
import { MAX_TO_SCORE, QUERIES, engineAvailable, isHunting, latestRun, startHunt } from '../services/hunt.js';
import { hasJobspy } from '../services/jobspy.js';
import { aiRequestsToday, getQuota } from '../services/usage.js';
import { nextQuotaReset } from '../services/ai.js';

const router = Router();

function usage() {
  const q = getQuota('jsearch');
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
    ai: { configured: hasAI(), provider: config.ai.label, usedToday: aiRequestsToday(), perHunt: MAX_TO_SCORE, resetAt: nextQuotaReset().toISOString() },
  };
}

router.get('/', (_req, res) => {
  const run = latestRun();
  const added = run?.added_ids?.length
    ? db.prepare(`
        SELECT j.id, j.company, j.title, j.location, j.url, m.score
        FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
        WHERE j.id IN (${run.added_ids.map(() => '?').join(',')})
        ORDER BY m.score DESC NULLS LAST, j.id`).all(...run.added_ids)
    : [];
  res.json({ source: engineAvailable(), running: isHunting(), daily: process.env.HUNT_DAILY === 'true', run, added, usage: usage() });
});

router.post('/', (_req, res) => {
  const { run, alreadyRunning } = startHunt({ trigger: 'manual' });
  res.status(alreadyRunning ? 200 : 202).json({ run, alreadyRunning });
});

export default router;

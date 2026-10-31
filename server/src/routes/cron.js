import crypto from 'node:crypto';
import { Router } from 'express';
import { dailyHuntDue, engineAvailable, startHunt } from '../services/hunt.js';

// Called by Vercel Cron once a day. Vercel sends "Authorization: Bearer <CRON_SECRET>".
const router = Router();

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.authorization || '';
  if (!secret || header.length !== `Bearer ${secret}`.length) return false;
  return crypto.timingSafeEqual(Buffer.from(header), Buffer.from(`Bearer ${secret}`));
}

router.get('/daily-hunt', async (req, res) => {
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  if (!engineAvailable()) return res.json({ skipped: 'No job source configured' });
  if (!(await dailyHuntDue())) return res.json({ skipped: 'Already hunted in the last 20 hours' });

  const { run, alreadyRunning, done } = await startHunt({ trigger: 'daily' });
  if (alreadyRunning) return res.json({ skipped: 'A hunt is already running', run: run.id });
  await done; // keep the function alive until the hunt has finished
  res.json({ started: run.id });
});

export default router;

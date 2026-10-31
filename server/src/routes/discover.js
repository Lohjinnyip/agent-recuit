import { Router } from 'express';
import { sql } from '../db/index.js';
import { hasJobSearch } from '../config.js';
import { searchJobs } from '../services/jsearch.js';
import { autoScore } from '../services/matching.js';

const router = Router();
const SOURCE = 'jsearch';

router.get('/search', async (req, res) => {
  if (!hasJobSearch()) {
    return res.status(503).json({ error: 'Job discovery is not configured', code: 'NOT_CONFIGURED' });
  }
  const { q, location, mode, experience, datePosted, page } = req.query;
  if (!q?.trim()) return res.status(400).json({ error: 'Enter a job title to search' });

  const jobs = await searchJobs({ query: q.trim(), location, mode, experience, datePosted, page: Number(page) || 1 });

  // Flag results already in the tracker so the UI can show "Saved".
  const saved = new Map((await sql`SELECT external_id, id FROM jobs WHERE source = ${SOURCE}`).map((r) => [r.external_id, r.id]));
  res.json({ jobs: jobs.map((j) => ({ ...j, saved_id: saved.get(j.external_id) ?? null })) });
});

router.post('/save', async (req, res) => {
  const job = req.body || {};
  if (!job.external_id || !job.title) return res.status(400).json({ error: 'Invalid job' });

  const [existing] = await sql`SELECT id FROM jobs WHERE source = ${SOURCE} AND external_id = ${String(job.external_id)}`;
  if (existing) return res.json({ id: existing.id, created: false });

  const [{ id }] = await sql`
    INSERT INTO jobs (source, external_id, company, title, location, work_mode, salary, url, description, posted_at, experience)
    VALUES (${SOURCE}, ${String(job.external_id)}, ${job.company}, ${job.title}, ${job.location ?? null}, ${job.work_mode ?? null},
      ${job.salary ?? null}, ${job.url ?? null}, ${job.description ?? null}, ${job.posted_at ?? null}, ${job.experience ?? null})
    RETURNING id`;
  await sql`INSERT INTO status_history (job_id, from_status, to_status, note) VALUES (${id}, null, 'Discovered', 'Saved from Job Discovery')`;
  autoScore(id);
  res.status(201).json({ id, created: true });
});

export default router;

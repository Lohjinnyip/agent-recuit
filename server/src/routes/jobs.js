import { Router } from 'express';
import { sql, STATUSES } from '../db/index.js';
import { autoScore } from '../services/matching.js';

const router = Router();

const EDITABLE = ['company', 'title', 'location', 'work_mode', 'salary', 'url', 'description', 'notes', 'interview_at'];

const selectJobs = (where = sql``) => sql`
  SELECT j.*, m.score, m.category,
    -- Only while the role is actually at or past the application stage (a status can be undone).
    CASE WHEN j.status IN ('Applied', 'Interview', 'Rejected', 'No Response') THEN
      (SELECT MIN(h.created_at) FROM status_history h WHERE h.job_id = j.id AND h.to_status = 'Applied')
    END AS applied_at
  FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
  ${where}`;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function findJob(id) {
  const [job] = await selectJobs(sql`WHERE j.id = ${Number(id) || 0}`);
  if (!job) throw httpError(404, 'Job not found');
  return job;
}

const clean = (value) => value?.toString().trim() || null;

export async function logStatus(jobId, from, to, note = null) {
  await sql`INSERT INTO status_history (job_id, from_status, to_status, note) VALUES (${jobId}, ${from}, ${to}, ${note})`;
}

router.get('/', async (_req, res) => {
  res.json(await selectJobs(sql`ORDER BY j.created_at DESC, j.id DESC`));
});

router.post('/', async (req, res) => {
  const body = req.body || {};
  if (!body.company?.trim() || !body.title?.trim()) {
    throw httpError(400, 'Company and job title are required');
  }
  const values = Object.fromEntries(EDITABLE.map((k) => [k, clean(body[k])]));
  const [{ id }] = await sql`INSERT INTO jobs ${sql({ source: 'manual', ...values })} RETURNING id`;
  await logStatus(id, null, 'Discovered', 'Added manually');
  autoScore(id); // analysed in the background; the job page shows it when ready
  res.status(201).json(await findJob(id));
});

router.get('/:id', async (req, res) => {
  const job = await findJob(req.params.id);
  const [[match], history, documents] = await Promise.all([
    sql`SELECT result, created_at FROM matches WHERE job_id = ${job.id}`,
    sql`SELECT * FROM status_history WHERE job_id = ${job.id} ORDER BY id DESC`,
    sql`SELECT id, kind, created_at FROM documents WHERE job_id = ${job.id} ORDER BY id DESC`,
  ]);
  res.json({ ...job, match: match ? { ...match.result, analysed_at: match.created_at } : null, history, documents });
});

router.patch('/:id', async (req, res) => {
  const job = await findJob(req.params.id);
  const body = req.body || {};

  const updates = Object.fromEntries(EDITABLE.filter((k) => k in body).map((k) => [k, clean(body[k])]));
  if (Object.keys(updates).length) {
    await sql`UPDATE jobs SET ${sql(updates)}, updated_at = now() WHERE id = ${job.id}`;
  }

  if (body.status && body.status !== job.status) {
    if (!STATUSES.includes(body.status)) throw httpError(400, `Unknown status: ${body.status}`);
    await sql`UPDATE jobs SET status = ${body.status}, updated_at = now() WHERE id = ${job.id}`;
    await logStatus(job.id, job.status, body.status, body.statusNote || null);
  }

  res.json(await findJob(job.id));
});

router.delete('/:id', async (req, res) => {
  const job = await findJob(req.params.id);
  await sql`DELETE FROM jobs WHERE id = ${job.id}`;
  res.status(204).end();
});

export default router;

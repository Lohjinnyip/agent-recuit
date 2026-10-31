import { Router } from 'express';
import { db, STATUSES } from '../db/index.js';

const router = Router();

const EDITABLE = ['company', 'title', 'location', 'work_mode', 'salary', 'url', 'description', 'notes', 'interview_at'];

const SELECT_JOBS = `
  SELECT j.*, m.score, m.category,
    -- Only while the role is actually at or past the application stage (a status can be undone).
    CASE WHEN j.status IN ('Applied', 'Interview', 'Rejected', 'No Response') THEN
      (SELECT MIN(h.created_at) FROM status_history h WHERE h.job_id = j.id AND h.to_status = 'Applied')
    END AS applied_at
  FROM jobs j LEFT JOIN matches m ON m.job_id = j.id`;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function findJob(id) {
  const job = db.prepare(`${SELECT_JOBS} WHERE j.id = ?`).get(Number(id));
  if (!job) throw httpError(404, 'Job not found');
  return job;
}

function logStatus(jobId, from, to, note = null) {
  db.prepare('INSERT INTO status_history (job_id, from_status, to_status, note) VALUES (?, ?, ?, ?)')
    .run(jobId, from, to, note);
}

router.get('/', (_req, res) => {
  res.json(db.prepare(`${SELECT_JOBS} ORDER BY j.created_at DESC, j.id DESC`).all());
});

router.post('/', (req, res) => {
  const body = req.body || {};
  if (!body.company?.trim() || !body.title?.trim()) {
    throw httpError(400, 'Company and job title are required');
  }
  const values = Object.fromEntries(EDITABLE.map((k) => [k, body[k]?.toString().trim() || null]));
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO jobs (source, company, title, location, work_mode, salary, url, description, notes, interview_at)
    VALUES ('manual', $company, $title, $location, $work_mode, $salary, $url, $description, $notes, $interview_at)
  `).run(values);
  logStatus(lastInsertRowid, null, 'Discovered', 'Added manually');
  res.status(201).json(findJob(lastInsertRowid));
});

router.get('/:id', (req, res) => {
  const job = findJob(req.params.id);
  const match = db.prepare('SELECT result_json, created_at FROM matches WHERE job_id = ?').get(job.id);
  const history = db.prepare('SELECT * FROM status_history WHERE job_id = ? ORDER BY id DESC').all(job.id);
  const documents = db.prepare('SELECT id, kind, pdf_path, created_at FROM documents WHERE job_id = ? ORDER BY id DESC').all(job.id);
  res.json({
    ...job,
    match: match ? { ...JSON.parse(match.result_json), analysed_at: match.created_at } : null,
    history,
    documents,
  });
});

router.patch('/:id', (req, res) => {
  const job = findJob(req.params.id);
  const body = req.body || {};

  const updates = EDITABLE.filter((k) => k in body);
  if (updates.length) {
    const sets = updates.map((k) => `${k} = $${k}`).join(', ');
    const values = Object.fromEntries(updates.map((k) => [k, body[k]?.toString().trim() || null]));
    db.prepare(`UPDATE jobs SET ${sets}, updated_at = datetime('now') WHERE id = $id`).run({ ...values, id: job.id });
  }

  if (body.status && body.status !== job.status) {
    if (!STATUSES.includes(body.status)) throw httpError(400, `Unknown status: ${body.status}`);
    db.prepare("UPDATE jobs SET status = ?, updated_at = datetime('now') WHERE id = ?").run(body.status, job.id);
    logStatus(job.id, job.status, body.status, body.statusNote || null);
  }

  res.json(findJob(job.id));
});

router.delete('/:id', (req, res) => {
  const job = findJob(req.params.id);
  db.prepare('DELETE FROM jobs WHERE id = ?').run(job.id);
  res.status(204).end();
});

export default router;

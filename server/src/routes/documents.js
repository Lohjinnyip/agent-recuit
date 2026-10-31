import { Router } from 'express';
import { db } from '../db/index.js';
import { loadProfile } from '../services/profile.js';
import { coverLetterPdf, resumePdf } from '../services/pdf.js';

const router = Router();

function findDocument(id) {
  const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(id));
  if (!row) throw Object.assign(new Error('Document not found'), { status: 404 });
  const { content_json, ...meta } = row;
  return { ...meta, ...JSON.parse(content_json) };
}

const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

function sendPdf(res, buffer, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.send(buffer);
}

router.get('/', (req, res) => {
  const { job_id, kind } = req.query;
  const where = [];
  const args = [];
  if (job_id) {
    where.push('d.job_id = ?');
    args.push(Number(job_id));
  }
  if (kind) {
    where.push('d.kind = ?');
    args.push(kind);
  }
  const rows = db.prepare(`
    SELECT d.id, d.job_id, d.kind, d.created_at, d.content_json, j.company, j.title
    FROM documents d LEFT JOIN jobs j ON j.id = d.job_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY d.id DESC`).all(...args);
  // Return light summaries; full content via GET /:id.
  res.json(
    rows.map(({ content_json, ...r }) => {
      const c = JSON.parse(content_json);
      return { ...r, ats_score: c.ats?.score ?? null, warnings: c.warnings?.length ?? 0, words: c.words ?? null };
    }),
  );
});

router.get('/:id', (req, res) => {
  res.json(findDocument(req.params.id));
});

router.get('/:id/pdf', async (req, res) => {
  const doc = findDocument(req.params.id);
  const profile = loadProfile();
  const company = slug(doc.job?.company || 'role');
  if (doc.kind === 'resume') return sendPdf(res, await resumePdf(doc.resume), `${slug(profile.name)}-Resume-${company}.pdf`);
  if (doc.kind === 'cover_letter') return sendPdf(res, await coverLetterPdf(doc.letter, profile), `${slug(profile.name)}-Cover-Letter-${company}.pdf`);
  res.status(400).json({ error: 'No PDF for this document type' });
});

router.delete('/:id', (req, res) => {
  findDocument(req.params.id);
  db.prepare('DELETE FROM documents WHERE id = ?').run(Number(req.params.id));
  res.status(204).end();
});

export default router;

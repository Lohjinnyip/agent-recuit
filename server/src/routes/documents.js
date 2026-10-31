import { Router } from 'express';
import { sql } from '../db/index.js';
import { loadProfile } from '../services/profile.js';
import { coverLetterPdf, resumePdf } from '../services/pdf.js';

const router = Router();

async function findDocument(id) {
  const [row] = await sql`SELECT * FROM documents WHERE id = ${Number(id) || 0}`;
  if (!row) throw Object.assign(new Error('Document not found'), { status: 404 });
  const { content, ...meta } = row;
  return { ...meta, ...content };
}

const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

function sendPdf(res, buffer, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.send(buffer);
}

router.get('/', async (req, res) => {
  const { job_id, kind } = req.query;
  const filters = [job_id && sql`d.job_id = ${Number(job_id)}`, kind && sql`d.kind = ${kind}`].filter(Boolean);
  const where = filters.length ? filters.reduce((acc, f, i) => (i ? sql`${acc} AND ${f}` : sql`WHERE ${f}`), sql``) : sql``;
  // Light summaries; full content via GET /:id.
  res.json(await sql`
    SELECT d.id, d.job_id, d.kind, d.created_at, j.company, j.title,
      (d.content->'ats'->>'score')::int AS ats_score,
      COALESCE(jsonb_array_length(d.content->'warnings'), 0) AS warnings,
      (d.content->>'words')::int AS words
    FROM documents d LEFT JOIN jobs j ON j.id = d.job_id
    ${where}
    ORDER BY d.id DESC`);
});

router.get('/:id', async (req, res) => {
  res.json(await findDocument(req.params.id));
});

router.get('/:id/pdf', async (req, res) => {
  const [doc, profile] = await Promise.all([findDocument(req.params.id), loadProfile()]);
  const company = slug(doc.job?.company || 'role');
  if (doc.kind === 'resume') return sendPdf(res, await resumePdf(doc.resume), `${slug(profile.name)}-Resume-${company}.pdf`);
  if (doc.kind === 'cover_letter') return sendPdf(res, await coverLetterPdf(doc.letter, profile), `${slug(profile.name)}-Cover-Letter-${company}.pdf`);
  res.status(400).json({ error: 'No PDF for this document type' });
});

router.delete('/:id', async (req, res) => {
  const doc = await findDocument(req.params.id);
  await sql`DELETE FROM documents WHERE id = ${doc.id}`;
  res.status(204).end();
});

export default router;

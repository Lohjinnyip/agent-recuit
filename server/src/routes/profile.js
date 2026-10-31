import { Router } from 'express';
import { loadProfile } from '../services/profile.js';
import { sql } from '../db/index.js';
import { resumePdf } from '../services/pdf.js';

const router = Router();

router.get('/', async (_req, res) => {
  res.json(await loadProfile());
});

// The original resume as an ATS-friendly PDF.
router.get('/pdf', async (_req, res) => {
  const profile = await loadProfile();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${profile.name.replace(/\s+/g, '-')}-Resume.pdf"`);
  res.send(await resumePdf(profile));
});

// Tailored resume versions generated from the master profile.
router.get('/versions', async (_req, res) => {
  res.json(await sql`
    SELECT d.id, d.job_id, d.created_at, j.company, j.title, (d.content->'ats'->>'score')::int AS ats_score
    FROM documents d LEFT JOIN jobs j ON j.id = d.job_id
    WHERE d.kind = 'resume' ORDER BY d.id DESC`);
});

export default router;

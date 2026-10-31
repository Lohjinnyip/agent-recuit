import { Router } from 'express';
import { loadProfile, profileUpdatedAt } from '../services/profile.js';
import { db } from '../db/index.js';
import { resumePdf } from '../services/pdf.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ ...loadProfile(), _updatedAt: profileUpdatedAt() });
});

// The original resume as an ATS-friendly PDF.
router.get('/pdf', async (_req, res) => {
  const profile = loadProfile();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${profile.name.replace(/\s+/g, '-')}-Resume.pdf"`);
  res.send(await resumePdf(profile));
});

// Tailored resume versions generated from the master profile.
router.get('/versions', (_req, res) => {
  res.json(
    db.prepare(`
      SELECT d.id, d.job_id, d.created_at, j.company, j.title,
        json_extract(d.content_json, '$.ats.score') AS ats_score
      FROM documents d LEFT JOIN jobs j ON j.id = d.job_id
      WHERE d.kind = 'resume' ORDER BY d.id DESC`).all(),
  );
});

export default router;

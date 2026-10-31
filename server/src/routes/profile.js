import { Router } from 'express';
import { loadProfile, profileUpdatedAt } from '../services/profile.js';
import { db } from '../db/index.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ ...loadProfile(), _updatedAt: profileUpdatedAt() });
});

// Tailored resume versions generated from the master profile (filled in by the AI stage).
router.get('/versions', (_req, res) => {
  res.json(
    db.prepare(`
      SELECT d.id, d.job_id, d.pdf_path, d.created_at, j.company, j.title
      FROM documents d LEFT JOIN jobs j ON j.id = d.job_id
      WHERE d.kind = 'resume' ORDER BY d.id DESC`).all(),
  );
});

export default router;

import { Router } from 'express';
import { db, STATUSES } from '../db/index.js';

const router = Router();

const SUBMITTED = ['Applied', 'Interview', 'Rejected', 'No Response'];
const PENDING = ['Ready to Apply', 'Pending Approval'];

router.get('/', (_req, res) => {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM jobs GROUP BY status').all()) {
    byStatus[row.status] = row.n;
  }
  const sum = (list) => list.reduce((acc, s) => acc + byStatus[s], 0);

  const scores = db.prepare(`
    SELECT ROUND(AVG(score)) AS avg, SUM(score >= 85) AS excellent
    FROM matches`).get();

  const topMatches = db.prepare(`
    SELECT j.id, j.company, j.title, j.status, m.score, m.category
    FROM jobs j JOIN matches m ON m.job_id = j.id
    WHERE j.status NOT IN ('Applied', 'Interview', 'Rejected', 'No Response')
    ORDER BY m.score DESC LIMIT 5`).all();

  const recentActivity = db.prepare(`
    SELECT h.id, h.job_id, h.from_status, h.to_status, h.note, h.created_at, j.company, j.title
    FROM status_history h JOIN jobs j ON j.id = h.job_id
    ORDER BY h.id DESC LIMIT 8`).all();

  res.json({
    totals: {
      discovered: sum(STATUSES),
      shortlisted: byStatus.Shortlisted,
      submitted: sum(SUBMITTED),
      pending: sum(PENDING),
      interviews: byStatus.Interview,
      rejections: byStatus.Rejected,
      averageMatch: scores.avg ?? null,
      excellentMatches: scores.excellent ?? 0,
    },
    byStatus,
    topMatches,
    recentActivity,
  });
});

export default router;

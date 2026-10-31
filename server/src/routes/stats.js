import { Router } from 'express';
import { db, STATUSES } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';

const router = Router();

const SUBMITTED = ['Applied', 'Interview', 'Rejected', 'No Response'];
const PENDING = ['Ready to Apply', 'Pending Approval'];
const ACTIVITY_DAYS = 30;
const FOLLOW_UP_AFTER_DAYS = 10;

// A job counts as "applied" if it ever reached Applied, or sits in a post-application status.
const APPLIED_JOBS = `
  SELECT id FROM jobs WHERE status IN ('Applied', 'Interview', 'No Response')
  UNION SELECT job_id FROM status_history WHERE to_status IN ('Applied', 'Interview')`;
const INTERVIEW_JOBS = `
  SELECT id FROM jobs WHERE status = 'Interview'
  UNION SELECT job_id FROM status_history WHERE to_status = 'Interview'`;

const count = (sql, ...args) => db.prepare(sql).get(...args).n;

function activitySeries() {
  const added = new Map(
    db.prepare(`
      SELECT date(created_at, 'localtime') AS d, COUNT(*) AS n FROM jobs
      WHERE created_at >= datetime('now', ?) GROUP BY d`).all(`-${ACTIVITY_DAYS} days`).map((r) => [r.d, r.n]),
  );
  const applied = new Map(
    db.prepare(`
      SELECT date(created_at, 'localtime') AS d, COUNT(DISTINCT job_id) AS n FROM status_history
      WHERE to_status = 'Applied' AND created_at >= datetime('now', ?) GROUP BY d`).all(`-${ACTIVITY_DAYS} days`).map((r) => [r.d, r.n]),
  );
  const days = [];
  for (let i = ACTIVITY_DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
    days.push({ date: key, added: added.get(key) || 0, applied: applied.get(key) || 0 });
  }
  return days;
}

// Plain rules over the tracker data - not AI output.
function signals(totals) {
  const list = [];
  const noDescription = count("SELECT COUNT(*) AS n FROM jobs WHERE description IS NULL OR description = ''");
  const staleApplied = count(`
    SELECT COUNT(*) AS n FROM jobs j WHERE j.status = 'Applied' AND
      (SELECT MIN(created_at) FROM status_history h WHERE h.job_id = j.id AND h.to_status = 'Applied') <= datetime('now', ?)`,
    `-${FOLLOW_UP_AFTER_DAYS} days`);
  const undatedInterviews = count("SELECT COUNT(*) AS n FROM jobs WHERE status = 'Interview' AND interview_at IS NULL");
  const awaitingApproval = count("SELECT COUNT(*) AS n FROM jobs WHERE status = 'Pending Approval'");

  if (awaitingApproval)
    list.push({ tone: 'warning', title: `${awaitingApproval} awaiting your approval`, detail: 'Nothing is submitted until you approve it.', href: '/jobs?status=Pending%20Approval' });
  if (staleApplied)
    list.push({ tone: 'warning', title: `Follow up on ${staleApplied} application${staleApplied > 1 ? 's' : ''}`, detail: `No update for ${FOLLOW_UP_AFTER_DAYS}+ days since applying.`, href: '/jobs?status=Applied' });
  if (undatedInterviews)
    list.push({ tone: 'neutral', title: `Add a date to ${undatedInterviews} interview${undatedInterviews > 1 ? 's' : ''}`, detail: 'So it shows up in your upcoming schedule.', href: '/jobs?status=Interview' });
  if (noDescription)
    list.push({ tone: 'neutral', title: `${noDescription} job${noDescription > 1 ? 's' : ''} without a description`, detail: 'Paste the full posting so the AI can score the match.', href: '/jobs' });
  if (totals.scored >= 3 && totals.averageMatch < 60)
    list.push({ tone: 'neutral', title: `Average match is ${totals.averageMatch}%`, detail: 'Your tracked roles lean above your current level. Mix in agency and creative-tech roles.', href: '/profile' });

  return list;
}

router.get('/', (_req, res) => {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM jobs GROUP BY status').all()) {
    byStatus[row.status] = row.n;
  }
  const sum = (list) => list.reduce((acc, s) => acc + byStatus[s], 0);

  const scores = db.prepare('SELECT ROUND(AVG(score)) AS avg, SUM(score >= 85) AS excellent, COUNT(*) AS scored FROM matches').get();

  const totals = {
    discovered: sum(STATUSES),
    shortlisted: byStatus.Shortlisted,
    submitted: sum(SUBMITTED),
    pending: sum(PENDING),
    interviews: byStatus.Interview,
    rejections: byStatus.Rejected,
    averageMatch: scores.avg ?? null,
    excellentMatches: scores.excellent ?? 0,
    scored: scores.scored,
  };

  const week = {
    added: count("SELECT COUNT(*) AS n FROM jobs WHERE created_at >= datetime('now', '-7 days')"),
    applied: count("SELECT COUNT(DISTINCT job_id) AS n FROM status_history WHERE to_status = 'Applied' AND created_at >= datetime('now', '-7 days')"),
    interviews: count("SELECT COUNT(DISTINCT job_id) AS n FROM status_history WHERE to_status = 'Interview' AND created_at >= datetime('now', '-7 days')"),
    shortlisted: count("SELECT COUNT(DISTINCT job_id) AS n FROM status_history WHERE to_status = 'Shortlisted' AND created_at >= datetime('now', '-7 days')"),
  };

  const funnel = {
    tracked: totals.discovered,
    applied: count(`SELECT COUNT(*) AS n FROM (${APPLIED_JOBS})`),
    interviews: count(`SELECT COUNT(*) AS n FROM (${INTERVIEW_JOBS})`),
  };

  const topMatches = db.prepare(`
    SELECT j.id, j.company, j.title, j.location, j.status, m.score
    FROM jobs j JOIN matches m ON m.job_id = j.id
    WHERE j.status NOT IN ('Applied', 'Interview', 'Rejected', 'No Response')
    ORDER BY m.score DESC LIMIT 5`).all();

  const recentJobs = db.prepare(`
    SELECT j.id, j.company, j.title, j.location, j.work_mode, j.salary, j.status, j.created_at, m.score
    FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
    ORDER BY j.created_at DESC, j.id DESC LIMIT 6`).all();

  const upcomingInterviews = db.prepare(`
    SELECT id, company, title, interview_at FROM jobs
    WHERE status = 'Interview' AND (interview_at IS NULL OR interview_at >= strftime('%Y-%m-%dT%H:%M', 'now', 'localtime'))
    ORDER BY interview_at IS NULL, interview_at LIMIT 5`).all();

  res.json({
    totals,
    week,
    funnel,
    byStatus,
    activity: activitySeries(),
    topMatches,
    recentJobs,
    upcomingInterviews,
    signals: signals(totals),
    setup: { ai: hasAI(), aiProvider: config.ai.label, jobSearch: hasJobSearch() },
  });
});

export default router;

import { Router } from 'express';
import { sql, STATUSES, TIME_ZONE } from '../db/index.js';
import { config, hasAI, hasJobSearch } from '../config.js';

const router = Router();

const SUBMITTED = ['Applied', 'Interview', 'Rejected', 'No Response'];
const PENDING = ['Ready to Apply', 'Pending Approval'];
const ACTIVITY_DAYS = 30;
const FOLLOW_UP_AFTER_DAYS = 10;

const n = async (query) => (await query)[0].n;
const localDay = (date) => date.toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // YYYY-MM-DD

async function activitySeries() {
  const since = sql`now() - make_interval(days => ${ACTIVITY_DAYS})`;
  const [added, applied] = await Promise.all([
    sql`SELECT to_char((created_at AT TIME ZONE ${TIME_ZONE})::date, 'YYYY-MM-DD') AS d, COUNT(*)::int AS n
        FROM jobs WHERE created_at >= ${since} GROUP BY 1`,
    sql`SELECT to_char((created_at AT TIME ZONE ${TIME_ZONE})::date, 'YYYY-MM-DD') AS d, COUNT(DISTINCT job_id)::int AS n
        FROM status_history WHERE to_status = 'Applied' AND created_at >= ${since} GROUP BY 1`,
  ]);
  const addedBy = new Map(added.map((r) => [r.d, r.n]));
  const appliedBy = new Map(applied.map((r) => [r.d, r.n]));
  const days = [];
  for (let i = ACTIVITY_DAYS - 1; i >= 0; i--) {
    const key = localDay(new Date(Date.now() - i * 86_400_000));
    days.push({ date: key, added: addedBy.get(key) || 0, applied: appliedBy.get(key) || 0 });
  }
  return days;
}

// Plain rules over the tracker data - not AI output.
async function signals(totals) {
  const [noDescription, staleApplied, undatedInterviews, awaitingApproval] = await Promise.all([
    n(sql`SELECT COUNT(*)::int AS n FROM jobs WHERE description IS NULL OR description = ''`),
    n(sql`SELECT COUNT(*)::int AS n FROM jobs j WHERE j.status = 'Applied' AND
            (SELECT MIN(created_at) FROM status_history h WHERE h.job_id = j.id AND h.to_status = 'Applied')
            <= now() - make_interval(days => ${FOLLOW_UP_AFTER_DAYS})`),
    n(sql`SELECT COUNT(*)::int AS n FROM jobs WHERE status = 'Interview' AND interview_at IS NULL`),
    n(sql`SELECT COUNT(*)::int AS n FROM jobs WHERE status = 'Pending Approval'`),
  ]);

  const list = [];
  if (awaitingApproval)
    list.push({ tone: 'warning', title: `${awaitingApproval} awaiting your approval`, detail: 'Nothing is submitted until you approve it.', href: '/jobs?status=Pending%20Approval' });
  if (staleApplied)
    list.push({ tone: 'warning', title: `Follow up on ${staleApplied} application${staleApplied > 1 ? 's' : ''}`, detail: `No update for ${FOLLOW_UP_AFTER_DAYS}+ days since applying.`, href: '/jobs?status=Applied' });
  if (undatedInterviews)
    list.push({ tone: 'neutral', title: `Add a date to ${undatedInterviews} interview${undatedInterviews > 1 ? 's' : ''}`, detail: 'So it shows up in your upcoming schedule.', href: '/jobs?status=Interview' });
  if (noDescription)
    list.push({ tone: 'neutral', title: `${noDescription} job${noDescription > 1 ? 's' : ''} without a description`, detail: 'Paste the full posting so the AI can score the match.', href: '/jobs' });
  if (totals.scored >= 3 && totals.averageMatch < 60)
    list.push({ tone: 'neutral', title: `Average match is ${totals.averageMatch}%`, detail: 'Your tracked roles lean above your current level. Mix in junior editor, content creator and in-house marketing roles.', href: '/profile' });
  return list;
}

router.get('/', async (_req, res) => {
  const week = sql`now() - interval '7 days'`;
  const nowLocal = new Date().toLocaleString('sv-SE', { timeZone: TIME_ZONE }).replace(' ', 'T').slice(0, 16); // YYYY-MM-DDTHH:MM

  const [statusRows, [scores], weekCounts, funnelCounts, topMatches, recentJobs, upcomingInterviews, activity] = await Promise.all([
    sql`SELECT status, COUNT(*)::int AS n FROM jobs GROUP BY status`,
    sql`SELECT ROUND(AVG(score))::int AS avg, COUNT(*) FILTER (WHERE score >= 85)::int AS excellent, COUNT(*)::int AS scored FROM matches`,
    sql`SELECT
          (SELECT COUNT(*) FROM jobs WHERE created_at >= ${week})::int AS added,
          (SELECT COUNT(DISTINCT job_id) FROM status_history WHERE to_status = 'Applied' AND created_at >= ${week})::int AS applied,
          (SELECT COUNT(DISTINCT job_id) FROM status_history WHERE to_status = 'Interview' AND created_at >= ${week})::int AS interviews,
          (SELECT COUNT(DISTINCT job_id) FROM status_history WHERE to_status = 'Shortlisted' AND created_at >= ${week})::int AS shortlisted`,
    // A job counts as "applied" if it ever reached Applied, or sits in a post-application status.
    sql`SELECT
          (SELECT COUNT(*) FROM (SELECT id FROM jobs WHERE status IN ('Applied', 'Interview', 'No Response')
                                 UNION SELECT job_id FROM status_history WHERE to_status IN ('Applied', 'Interview')) a)::int AS applied,
          (SELECT COUNT(*) FROM (SELECT id FROM jobs WHERE status = 'Interview'
                                 UNION SELECT job_id FROM status_history WHERE to_status = 'Interview') i)::int AS interviews`,
    sql`SELECT j.id, j.company, j.title, j.location, j.status, m.score
        FROM jobs j JOIN matches m ON m.job_id = j.id
        WHERE j.status NOT IN ('Applied', 'Interview', 'Rejected', 'No Response')
        ORDER BY m.score DESC LIMIT 5`,
    sql`SELECT j.id, j.company, j.title, j.location, j.work_mode, j.salary, j.status, j.created_at, m.score
        FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
        ORDER BY j.created_at DESC, j.id DESC LIMIT 6`,
    sql`SELECT id, company, title, interview_at FROM jobs
        WHERE status = 'Interview' AND (interview_at IS NULL OR interview_at >= ${nowLocal})
        ORDER BY interview_at IS NULL, interview_at LIMIT 5`,
    activitySeries(),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of statusRows) byStatus[row.status] = row.n;
  const sum = (list) => list.reduce((acc, s) => acc + byStatus[s], 0);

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

  res.json({
    totals,
    week: weekCounts[0],
    funnel: { tracked: totals.discovered, ...funnelCounts[0] },
    byStatus,
    activity,
    topMatches,
    recentJobs,
    upcomingInterviews,
    signals: await signals(totals),
    setup: { ai: hasAI(), aiProvider: config.ai.label, jobSearch: hasJobSearch() },
  });
});

export default router;

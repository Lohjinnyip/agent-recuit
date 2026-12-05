import { sql } from '../db/index.js';
import { hasAI, hasJobSearch } from '../config.js';
import { loadProfile } from './profile.js';
import { hasJobspy, searchJobspy } from './jobspy.js';
import { searchJobs as searchJSearch } from './jsearch.js';
import { MIN_DESCRIPTION, scoreJob } from './matching.js';
import { inBackground } from './background.js';

// One-click job hunt: search -> screen -> de-duplicate -> save -> score.
// Uses jobspy when it is available on this machine (better Malaysian results), otherwise JSearch.

export const QUERIES = ['video editor', 'content creator', 'motion graphics designer'];
const LOCATION = 'Kuala Lumpur';
export const MAX_TO_SCORE = 4; // free AI tiers allow only a few requests per minute
const SCORE_SPACING_MS = 6_000;
const STALE_RUN_MINUTES = 10; // a "running" hunt older than this was cut off (restart / timeout)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Screening rules (what a recruiter would skip for this profile) ---------- */

const SENIOR = /\b(senior|sr\.?|lead|principal|staff|head|manager|architect|director)\b/i;
// Roles outside this profile even when the title also says "video", "content" or "creative".
const OFF_TRACK =
  /\b(developer|engineer|programmer|software|back[- ]?end|devops|data|sales|account executive|telemarket|customer service|admin|clerk|accountant|finance|hr|recruiter|driver|technician|cctv|surveillance|teacher|tutor|writer|copywriter|translator|moderator|game designer|interior|fashion|architect)\b/i;
// Mostly static design roles: only keep them when the title also names video or motion.
const STATIC_DESIGN = /\b(graphic designer|ui\/?ux|ux|ui designer|web designer|illustrator)\b/i;
const EXPLICIT_VIDEO = /\b(video|motion|multimedia|animat\w*)\b/i;
// The title itself must say this is a video, motion, content or multimedia role.
const ON_TRACK =
  /\b(video\w*|editor|editing|motion|animat\w*|content|creator|multimedia|social media|tiktok|reels|youtube|creative|production|post[- ]?production|visual|3d|designer)\b/i;
const SENIOR_LEVEL = /mid[- ]?senior|director|executive/i;

function minYearsAsked(description = '') {
  const years = [...description.matchAll(/(\d+)\s*\+?\s*(?:-|to|–)?\s*\d*\s*\+?\s*years?/gi)].map((m) => Number(m[1])).filter((n) => n > 0 && n < 15);
  return years.length ? Math.min(...years) : null;
}

/** Returns a reason string if the role should be skipped, otherwise null. */
function screen(job) {
  const title = job.title || '';
  if (SENIOR.test(title) || SENIOR_LEVEL.test(job.level || '')) return 'Too senior';
  if (OFF_TRACK.test(title) || !ON_TRACK.test(title)) return 'Not a video / content role';
  if (STATIC_DESIGN.test(title) && !EXPLICIT_VIDEO.test(title)) return 'Not a video / content role';
  const years = minYearsAsked(job.description);
  if (years != null && years >= 3) return '3+ years required';
  if ((job.description || '').trim().length < MIN_DESCRIPTION) return 'No description';
  return null;
}

/* ---------- Run state (kept in the database so it works across serverless instances) ---------- */

export function engineAvailable() {
  if (hasJobspy()) return { engine: 'jobspy', label: 'LinkedIn + Indeed (jobspy, this PC)' };
  if (hasJobSearch()) return { engine: 'jsearch', label: 'Google for Jobs (JSearch)' };
  return null;
}

const updateRun = (id, fields) => sql`UPDATE hunt_runs SET ${sql(fields)} WHERE id = ${id}`;

async function expireStaleRuns() {
  await sql`
    UPDATE hunt_runs SET status = 'failed', stage = null, error = 'The hunt was cut off before it finished. Run it again.', finished_at = now()
    WHERE status = 'running' AND started_at < now() - make_interval(mins => ${STALE_RUN_MINUTES})`;
}

export async function latestRun() {
  await expireStaleRuns();
  const [run] = await sql`SELECT * FROM hunt_runs ORDER BY id DESC LIMIT 1`;
  return run ?? null;
}

export const isRunning = (run) => run?.status === 'running';

/** Start a hunt in the background. Returns the run row immediately. */
export async function startHunt({ trigger = 'manual' } = {}) {
  const latest = await latestRun();
  if (isRunning(latest)) return { run: latest, alreadyRunning: true };
  const engine = engineAvailable();
  if (!engine) throw Object.assign(new Error('No job source is available. Add OPENWEBNINJA_API_KEY (or RAPIDAPI_KEY) or install jobspy.'), { status: 503, code: 'NO_SOURCE' });

  const [run] = await sql`INSERT INTO hunt_runs (engine, trigger, status, stage) VALUES (${engine.engine}, ${trigger}, 'running', 'Starting') RETURNING *`;
  const done = hunt(run.id, engine.engine).catch((err) =>
    updateRun(run.id, { status: 'failed', stage: null, error: err.message, finished_at: new Date() }),
  );
  inBackground(`hunt ${run.id}`, done);
  return { run, alreadyRunning: false, done };
}

async function hunt(runId, engine) {
  // 1. Search
  const found = new Map();
  const errors = [];
  for (const [i, query] of QUERIES.entries()) {
    await updateRun(runId, { stage: `Searching "${query}" (${i + 1}/${QUERIES.length})` });
    try {
      const jobs =
        engine === 'jobspy'
          ? await searchJobspy({ query, location: `${LOCATION}, Malaysia` })
          : await searchJSearch({ query, location: LOCATION, datePosted: 'month' });
      for (const job of jobs) found.set(`${job.company}|${job.title}`.toLowerCase(), job);
    } catch (err) {
      errors.push(err.message);
    }
  }
  if (found.size === 0 && errors.length) throw new Error(errors[0]);
  await updateRun(runId, { found: found.size, stage: 'Screening' });

  // 2. Screen + de-duplicate against the tracker
  const existing = await sql`SELECT lower(company) || '|' || lower(title) AS k, external_id FROM jobs`;
  const tracked = new Set(existing.map((r) => r.k));
  const trackedIds = new Set(existing.map((r) => r.external_id).filter(Boolean));
  const reasons = {};
  let duplicates = 0;
  const keep = [];
  for (const [key, job] of found) {
    if (tracked.has(key) || trackedIds.has(String(job.external_id))) {
      duplicates++;
      continue;
    }
    const reason = screen(job);
    if (reason) reasons[reason] = (reasons[reason] || 0) + 1;
    else keep.push(job);
  }

  // 3. Save
  const addedIds = [];
  for (const job of keep) {
    const years = minYearsAsked(job.description);
    const [row] = await sql`
      INSERT INTO jobs (source, external_id, company, title, location, work_mode, salary, url, description, posted_at, experience, notes)
      VALUES (${engine}, ${String(job.external_id)}, ${job.company}, ${job.title}, ${job.location ?? null}, ${job.work_mode ?? null},
        ${job.salary ?? null}, ${job.url ?? null}, ${job.description}, ${job.posted_at ?? null},
        ${years ? `${years}+ year${years > 1 ? 's' : ''}` : null}, ${`Found by Hunt via ${job.publisher || engine}.`})
      ON CONFLICT (source, external_id) DO NOTHING
      RETURNING id`;
    if (!row) continue;
    addedIds.push(row.id);
    await sql`INSERT INTO status_history (job_id, from_status, to_status, note) VALUES (${row.id}, null, 'Discovered', 'Found by Hunt')`;
  }
  await updateRun(runId, {
    screened_out: Object.values(reasons).reduce((a, b) => a + b, 0),
    duplicates,
    added: addedIds.length,
    added_ids: sql.json(addedIds),
    reasons: sql.json(reasons),
  });

  // 4. Score: this run's roles first, then any older roles still unscored.
  let scored = 0;
  let scoringNote = null;
  if (hasAI()) {
    const older = await sql`
      SELECT j.id FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
      WHERE m.job_id IS NULL AND length(trim(coalesce(j.description, ''))) >= ${MIN_DESCRIPTION}
      ORDER BY j.created_at DESC LIMIT ${MAX_TO_SCORE}`;
    const queue = [...new Set([...addedIds, ...older.map((r) => r.id)])].slice(0, MAX_TO_SCORE);
    const profile = queue.length ? await loadProfile() : null;
    for (const id of queue) {
      await updateRun(runId, { stage: `Scoring with AI (${scored + 1}/${queue.length})` });
      if (scored) await sleep(SCORE_SPACING_MS);
      try {
        const [job] = await sql`SELECT * FROM jobs WHERE id = ${id}`;
        await scoreJob(job, profile);
        scored++;
        await updateRun(runId, { scored });
      } catch (err) {
        if (err.code === 'RATE_LIMIT' || err.code === 'OVERLOADED' || err.code === 'NO_CREDITS') {
          scoringNote = `AI scoring stopped after ${scored}: ${err.message} The rest will be scored on the next hunt.`;
          break;
        }
        throw err;
      }
    }
  }

  const notes = [...errors, scoringNote].filter(Boolean);
  await updateRun(runId, { status: 'done', stage: null, error: notes.length ? notes.join(' | ') : null, finished_at: new Date() });
}

/* ---------- Daily hunt ---------- */

/** True when the last successful hunt was long enough ago for today's daily run. */
export async function dailyHuntDue() {
  const [last] = await sql`SELECT started_at FROM hunt_runs WHERE status = 'done' ORDER BY id DESC LIMIT 1`;
  return !last || Date.now() - new Date(last.started_at).getTime() >= 20 * 3_600_000;
}

/** Local only (HUNT_DAILY=true): check every 30 minutes while the server is running. On Vercel a cron job does this. */
export function scheduleDailyHunt() {
  if (process.env.HUNT_DAILY !== 'true' || process.env.VERCEL) return;
  const check = async () => {
    const hour = new Date().getHours();
    if (hour < 8 || hour >= 22 || !engineAvailable() || !(await dailyHuntDue())) return;
    console.log('[hunt] starting daily hunt');
    await startHunt({ trigger: 'daily' });
  };
  const safeCheck = () => check().catch((err) => console.warn(`[hunt] daily check failed: ${err.message}`));
  setTimeout(safeCheck, 60_000);
  setInterval(safeCheck, 30 * 60_000);
}

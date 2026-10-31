import { db } from '../db/index.js';
import { hasAI, hasJobSearch } from '../config.js';
import { loadProfile } from './profile.js';
import { hasJobspy, searchJobspy } from './jobspy.js';
import { searchJobs as searchJSearch } from './jsearch.js';
import { MIN_DESCRIPTION, scoreJob } from './matching.js';

// One-click job hunt: search -> screen -> de-duplicate -> save -> score the best few.
// Uses jobspy when it is available on this machine (better Malaysian results), otherwise JSearch.

export const QUERIES = ['junior frontend developer', 'web developer', 'UI developer'];
const LOCATION = 'Kuala Lumpur';
export const MAX_TO_SCORE = 4; // free AI tiers allow only a few requests per minute
const SCORE_SPACING_MS = 8_000;

db.exec(`
  CREATE TABLE IF NOT EXISTS hunt_runs (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    engine       TEXT NOT NULL,
    trigger      TEXT NOT NULL,              -- manual | daily
    status       TEXT NOT NULL,              -- running | done | failed
    stage        TEXT,
    found        INTEGER NOT NULL DEFAULT 0,
    screened_out INTEGER NOT NULL DEFAULT 0,
    duplicates   INTEGER NOT NULL DEFAULT 0,
    added        INTEGER NOT NULL DEFAULT 0,
    scored       INTEGER NOT NULL DEFAULT 0,
    added_ids    TEXT,                       -- JSON array of job ids
    reasons      TEXT,                       -- JSON {reason: count}
    error        TEXT,
    started_at   TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at  TEXT
  );
`);
// A run interrupted by a server restart can never finish.
db.exec("UPDATE hunt_runs SET status = 'failed', error = 'Interrupted by a server restart', finished_at = datetime('now') WHERE status = 'running'");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Screening rules (what a recruiter would skip for this profile) ---------- */

const SENIOR = /\b(senior|sr\.?|lead|principal|staff|head|manager|architect|director)\b/i;
// Roles that need skills outside this profile even when the title also says "web" or "frontend".
const OFF_TRACK =
  /\b(back[- ]?end|devops|data (engineer|scientist|analyst)|machine learning|sre|\.net|c#|java(?!script)|golang|android|ios|mobile|react native|flutter|qa|tester|sap|salesforce|dynamics|aem|hris|erp|embedded|network|security engineer|mes)\b/i;
// Full-stack / PHP roles lean on backend work, unless the title also names a frontend or UI role.
const BACKEND_LEANING = /\b(full[- ]?stack|php)\b/i;
const EXPLICIT_FRONTEND = /\b(front[- ]?end|ui|ux)\b/i;
// The title itself must say this is a frontend, web, UI or design role.
const ON_TRACK = /\b(front[- ]?end|web|website|ui|ux|react(\.js)?|vue|javascript|creative|designer|wordpress|shopify)\b/i;
const SENIOR_LEVEL = /mid[- ]?senior|director|executive/i;

function minYearsAsked(description = '') {
  const years = [...description.matchAll(/(\d+)\s*\+?\s*(?:-|to|–)?\s*\d*\s*\+?\s*years?/gi)].map((m) => Number(m[1])).filter((n) => n > 0 && n < 15);
  return years.length ? Math.min(...years) : null;
}

/** Returns a reason string if the role should be skipped, otherwise null. */
function screen(job) {
  const title = job.title || '';
  if (SENIOR.test(title) || SENIOR_LEVEL.test(job.level || '')) return 'Too senior';
  if (OFF_TRACK.test(title) || !ON_TRACK.test(title)) return 'Not a frontend / web role';
  if (BACKEND_LEANING.test(title) && !EXPLICIT_FRONTEND.test(title)) return 'Not a frontend / web role';
  const years = minYearsAsked(job.description);
  if (years != null && years >= 3) return '3+ years required';
  if ((job.description || '').trim().length < MIN_DESCRIPTION) return 'No description';
  return null;
}

/* ---------- Run state ---------- */

let current = null; // the in-progress run id, so only one hunt runs at a time

export function engineAvailable() {
  if (hasJobspy()) return { engine: 'jobspy', label: 'LinkedIn + Indeed (jobspy, this PC)' };
  if (hasJobSearch()) return { engine: 'jsearch', label: 'Google for Jobs (JSearch)' };
  return null;
}

const updateRun = (id, fields) => {
  const keys = Object.keys(fields);
  db.prepare(`UPDATE hunt_runs SET ${keys.map((k) => `${k} = $${k}`).join(', ')} WHERE id = $id`).run({ ...fields, id });
};

export function runToJson(row) {
  if (!row) return null;
  return { ...row, added_ids: JSON.parse(row.added_ids || '[]'), reasons: JSON.parse(row.reasons || '{}') };
}

export const latestRun = () => runToJson(db.prepare('SELECT * FROM hunt_runs ORDER BY id DESC LIMIT 1').get());
export const isHunting = () => current !== null;

/** Start a hunt in the background. Returns the run row immediately. */
export function startHunt({ trigger = 'manual' } = {}) {
  if (current) return { run: latestRun(), alreadyRunning: true };
  const engine = engineAvailable();
  if (!engine) throw Object.assign(new Error('No job source is available. Add RAPIDAPI_KEY to server/.env or install jobspy.'), { status: 503, code: 'NO_SOURCE' });

  const { lastInsertRowid } = db.prepare("INSERT INTO hunt_runs (engine, trigger, status, stage) VALUES (?, ?, 'running', 'Starting')").run(engine.engine, trigger);
  const runId = Number(lastInsertRowid);
  current = runId;
  hunt(runId, engine.engine)
    .catch((err) => updateRun(runId, { status: 'failed', stage: null, error: err.message, finished_at: new Date().toISOString().slice(0, 19).replace('T', ' ') }))
    .finally(() => (current = null));
  return { run: latestRun(), alreadyRunning: false };
}

async function hunt(runId, engine) {
  const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

  // 1. Search
  const found = new Map();
  const errors = [];
  for (const [i, query] of QUERIES.entries()) {
    updateRun(runId, { stage: `Searching "${query}" (${i + 1}/${QUERIES.length})` });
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
  updateRun(runId, { found: found.size, stage: 'Screening' });

  // 2. Screen + de-duplicate against the tracker
  const tracked = new Set(db.prepare('SELECT lower(company) || \'|\' || lower(title) AS k FROM jobs').all().map((r) => r.k));
  const trackedIds = new Set(db.prepare('SELECT external_id FROM jobs WHERE external_id IS NOT NULL').all().map((r) => r.external_id));
  const reasons = {};
  let duplicates = 0;
  const keep = [];
  for (const [key, job] of found) {
    if (tracked.has(key) || trackedIds.has(job.external_id)) {
      duplicates++;
      continue;
    }
    const reason = screen(job);
    if (reason) reasons[reason] = (reasons[reason] || 0) + 1;
    else keep.push(job);
  }

  // 3. Save
  const addedIds = [];
  const insert = db.prepare(`
    INSERT OR IGNORE INTO jobs (source, external_id, company, title, location, work_mode, salary, url, description, posted_at, experience, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const job of keep) {
    const years = minYearsAsked(job.description);
    const { changes, lastInsertRowid } = insert.run(
      engine, String(job.external_id), job.company, job.title, job.location ?? null, job.work_mode ?? null, job.salary ?? null,
      job.url ?? null, job.description, job.posted_at ?? null, years ? `${years}+ year${years > 1 ? 's' : ''}` : null,
      `Found by Hunt via ${job.publisher || engine}.`,
    );
    if (!changes) continue;
    addedIds.push(Number(lastInsertRowid));
    db.prepare("INSERT INTO status_history (job_id, from_status, to_status, note) VALUES (?, NULL, 'Discovered', 'Found by Hunt')").run(lastInsertRowid);
  }
  updateRun(runId, {
    screened_out: Object.values(reasons).reduce((a, b) => a + b, 0),
    duplicates,
    added: addedIds.length,
    added_ids: JSON.stringify(addedIds),
    reasons: JSON.stringify(reasons),
  });

  // 4. Score the newest few (stop quietly at a rate limit; the rest can be scored later)
  let scored = 0;
  let scoringNote = null;
  if (hasAI() && addedIds.length) {
    const profile = loadProfile();
    for (const id of addedIds.slice(0, MAX_TO_SCORE)) {
      updateRun(runId, { stage: `Scoring with AI (${scored + 1}/${Math.min(MAX_TO_SCORE, addedIds.length)})` });
      if (scored) await sleep(SCORE_SPACING_MS);
      try {
        await scoreJob(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id), profile);
        scored++;
        updateRun(runId, { scored });
      } catch (err) {
        if (err.code === 'RATE_LIMIT' || err.code === 'OVERLOADED' || err.code === 'NO_CREDITS') {
          scoringNote = `AI scoring stopped after ${scored}: ${err.message} Score the rest later from Applications.`;
          break;
        }
        throw err;
      }
    }
  }

  const notes = [...errors, scoringNote].filter(Boolean);
  updateRun(runId, { status: 'done', stage: null, error: notes.length ? notes.join(' | ') : null, finished_at: now() });
}

/* ---------- Optional daily hunt (HUNT_DAILY=true) while the server is running ---------- */

export function scheduleDailyHunt() {
  if (process.env.HUNT_DAILY !== 'true') return;
  const check = () => {
    const last = db.prepare("SELECT started_at FROM hunt_runs WHERE status = 'done' ORDER BY id DESC LIMIT 1").get();
    const hoursSince = last ? (Date.now() - new Date(`${last.started_at.replace(' ', 'T')}Z`)) / 3_600_000 : Infinity;
    const hour = new Date().getHours();
    if (hoursSince >= 20 && hour >= 8 && hour < 22 && !current && engineAvailable()) {
      console.log('[hunt] starting daily hunt');
      startHunt({ trigger: 'daily' });
    }
  };
  setTimeout(check, 60_000);
  setInterval(check, 30 * 60_000);
}

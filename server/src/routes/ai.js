import { Router } from 'express';
import { db } from '../db/index.js';
import { loadProfile } from '../services/profile.js';
import { httpError, ping, streamChat, structured } from '../services/ai.js';
import { buildTailoredResume, keywordCoverage, profileText, resumeText } from '../services/tailoring.js';
import { categoryFor, matchPrompt } from '../prompts/match.js';
import { coverLetterPrompt, tailorPrompt } from '../prompts/tailor.js';
import { advisorSystemPrompt } from '../prompts/advisor.js';

const router = Router();
const MIN_DESCRIPTION = 80;
const BATCH_LIMIT = 10;
const ADVISOR_HISTORY = 20;
const BATCH_SPACING_MS = 8_000;
const RATE_LIMIT_WAIT_MS = 60_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function jobForAI(id) {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(Number(id));
  if (!job) throw httpError(404, 'Job not found');
  if ((job.description || '').trim().length < MIN_DESCRIPTION) {
    throw httpError(400, 'This role needs the full job description before the AI can work with it. Paste it into the role first.', 'NO_DESCRIPTION');
  }
  return job;
}

async function scoreJob(job, profile) {
  const result = await structured(matchPrompt(profile, job));
  const score = Math.max(0, Math.min(100, Math.round(result.score)));
  const analysis = { ...result, score, category: categoryFor(score) };
  db.prepare(`
    INSERT INTO matches (job_id, score, category, result_json, created_at) VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(job_id) DO UPDATE SET score = excluded.score, category = excluded.category, result_json = excluded.result_json, created_at = excluded.created_at
  `).run(job.id, score, analysis.category, JSON.stringify(analysis));
  return analysis;
}

function saveDocument(jobId, kind, content) {
  const { lastInsertRowid } = db.prepare('INSERT INTO documents (job_id, kind, content_json) VALUES (?, ?, ?)').run(jobId, kind, JSON.stringify(content));
  return { id: Number(lastInsertRowid), job_id: jobId, kind, ...content };
}

router.post('/ping', async (_req, res) => {
  res.json(await ping());
});

// --- Match analysis ---------------------------------------------------------

router.post('/match/:id', async (req, res) => {
  const job = jobForAI(req.params.id);
  res.json(await scoreJob(job, loadProfile()));
});

// Score unscored roles that have a description, one at a time, up to BATCH_LIMIT.
router.post('/match-unscored', async (_req, res) => {
  const profile = loadProfile();
  const jobs = db.prepare(`
    SELECT j.* FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
    WHERE m.job_id IS NULL AND length(trim(coalesce(j.description, ''))) >= ?
    ORDER BY j.created_at DESC LIMIT ?`).all(MIN_DESCRIPTION, BATCH_LIMIT);

  const scored = [];
  for (const [i, job] of jobs.entries()) {
    if (i > 0) await sleep(BATCH_SPACING_MS); // stay under free-tier requests-per-minute limits
    let analysis;
    for (let attempt = 0; ; attempt++) {
      try {
        analysis = await scoreJob(job, profile);
        break;
      } catch (err) {
        // Wait out a per-minute limit once; any other error stops the batch, since it
        // would fail every remaining job too. Jobs scored so far are already saved.
        if (err.code !== 'RATE_LIMIT' || attempt >= 1) throw err;
        await sleep(RATE_LIMIT_WAIT_MS);
      }
    }
    scored.push({ id: job.id, score: analysis.score });
  }
  res.json({ scored: scored.length, results: scored });
});

// --- Tailored resume --------------------------------------------------------

router.post('/tailor/:id', async (req, res) => {
  const job = jobForAI(req.params.id);
  const profile = loadProfile();
  const ai = await structured(tailorPrompt(profile, job));
  const { resume, warnings } = buildTailoredResume(profile, ai);

  // ATS keyword coverage is computed here, not by the model.
  const ats = keywordCoverage(ai.job_keywords, resumeText(resume));
  const before = keywordCoverage(ai.job_keywords, profileText(profile));

  const doc = saveDocument(job.id, 'resume', {
    resume,
    ats: { ...ats, original_score: before.score },
    changes: ai.changes,
    warnings,
    job: { company: job.company, title: job.title },
  });
  res.status(201).json(doc);
});

// --- Cover letter -----------------------------------------------------------

router.post('/cover-letter/:id', async (req, res) => {
  const job = jobForAI(req.params.id);
  const letter = await structured(coverLetterPrompt(loadProfile(), job));
  const words = letter.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
  res.status(201).json(saveDocument(job.id, 'cover_letter', { letter, words, job: { company: job.company, title: job.title } }));
});

// --- Career advisor (streamed) ----------------------------------------------

router.get('/advisor', (_req, res) => {
  res.json(db.prepare('SELECT id, role, content, created_at FROM advisor_messages ORDER BY id').all());
});

router.delete('/advisor', (_req, res) => {
  db.exec('DELETE FROM advisor_messages');
  res.status(204).end();
});

router.post('/advisor', async (req, res) => {
  const message = req.body?.message?.toString().trim();
  if (!message) throw httpError(400, 'Message is empty');

  const jobs = db.prepare(`
    SELECT j.id, j.company, j.title, j.status, j.location, m.score, m.result_json
    FROM jobs j LEFT JOIN matches m ON m.job_id = j.id ORDER BY j.created_at DESC LIMIT 40`).all()
    .map(({ result_json, ...j }) => {
      const match = result_json ? JSON.parse(result_json) : null;
      return { ...j, recommendation: match?.recommendation, gaps: match?.gaps?.slice(0, 3).join('; ') };
    });

  const history = db.prepare('SELECT role, content FROM advisor_messages ORDER BY id DESC LIMIT ?').all(ADVISOR_HISTORY).reverse();
  const messages = [
    { role: 'system', content: advisorSystemPrompt(loadProfile(), jobs) },
    ...history,
    { role: 'user', content: message },
  ];

  // Errors before the first token surface as normal JSON errors.
  const stream = streamChat(messages);
  const first = await stream.next();

  db.prepare("INSERT INTO advisor_messages (role, content) VALUES ('user', ?)").run(message);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');

  let reply = first.done ? '' : first.value;
  let closed = false;
  res.on('close', () => (closed = true)); // user pressed Stop or left the page
  res.write(reply);
  try {
    for await (const chunk of stream) {
      if (closed) break;
      reply += chunk;
      res.write(chunk);
    }
  } catch (err) {
    const note = `\n\n_The reply was cut off: ${err.message}_`;
    reply += note;
    res.write(note);
  }
  db.prepare("INSERT INTO advisor_messages (role, content) VALUES ('assistant', ?)").run(reply);
  res.end();
});

export default router;

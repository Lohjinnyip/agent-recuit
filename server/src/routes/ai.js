import { Router } from 'express';
import { sql } from '../db/index.js';
import { loadProfile } from '../services/profile.js';
import { httpError, ping, streamChat, structured } from '../services/ai.js';
import { buildTailoredResume, keywordCoverage, profileText, resumeText } from '../services/tailoring.js';
import { coverLetterPrompt, tailorPrompt } from '../prompts/tailor.js';
import { advisorSystemPrompt } from '../prompts/advisor.js';
import { MIN_DESCRIPTION, scoreJob } from '../services/matching.js';

const router = Router();
const BATCH_LIMIT = 8;
const ADVISOR_HISTORY = 20;
const BATCH_SPACING_MS = 6_000;
const RATE_LIMIT_WAIT_MS = 60_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function jobForAI(id) {
  const [job] = await sql`SELECT * FROM jobs WHERE id = ${Number(id) || 0}`;
  if (!job) throw httpError(404, 'Job not found');
  if ((job.description || '').trim().length < MIN_DESCRIPTION) {
    throw httpError(400, 'This role needs the full job description before the AI can work with it. Paste it into the role first.', 'NO_DESCRIPTION');
  }
  return job;
}

async function saveDocument(jobId, kind, content) {
  const [{ id }] = await sql`INSERT INTO documents (job_id, kind, content) VALUES (${jobId}, ${kind}, ${sql.json(content)}) RETURNING id`;
  return { id, job_id: jobId, kind, ...content };
}

router.post('/ping', async (_req, res) => {
  res.json(await ping());
});

// --- Match analysis ---------------------------------------------------------

router.post('/match/:id', async (req, res) => {
  const [job, profile] = await Promise.all([jobForAI(req.params.id), loadProfile()]);
  res.json(await scoreJob(job, profile));
});

/** Score unscored roles that have a description, one at a time, up to `limit`. */
export async function scoreUnscored(limit = BATCH_LIMIT) {
  const profile = await loadProfile();
  const jobs = await sql`
    SELECT j.* FROM jobs j LEFT JOIN matches m ON m.job_id = j.id
    WHERE m.job_id IS NULL AND length(trim(coalesce(j.description, ''))) >= ${MIN_DESCRIPTION}
    ORDER BY j.created_at DESC LIMIT ${limit}`;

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
  return scored;
}

router.post('/match-unscored', async (_req, res) => {
  const scored = await scoreUnscored();
  res.json({ scored: scored.length, results: scored });
});

// --- Tailored resume --------------------------------------------------------

router.post('/tailor/:id', async (req, res) => {
  const [job, profile] = await Promise.all([jobForAI(req.params.id), loadProfile()]);
  const ai = await structured(tailorPrompt(profile, job));
  const { resume, warnings } = buildTailoredResume(profile, ai);

  // ATS keyword coverage is computed here, not by the model.
  const ats = keywordCoverage(ai.job_keywords, resumeText(resume));
  const before = keywordCoverage(ai.job_keywords, profileText(profile));

  const doc = await saveDocument(job.id, 'resume', {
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
  const [job, profile] = await Promise.all([jobForAI(req.params.id), loadProfile()]);
  const letter = await structured(coverLetterPrompt(profile, job));
  const words = letter.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
  res.status(201).json(await saveDocument(job.id, 'cover_letter', { letter, words, job: { company: job.company, title: job.title } }));
});

// --- Career advisor (streamed) ----------------------------------------------

router.get('/advisor', async (_req, res) => {
  res.json(await sql`SELECT id, role, content, created_at FROM advisor_messages ORDER BY id`);
});

router.delete('/advisor', async (_req, res) => {
  await sql`DELETE FROM advisor_messages`;
  res.status(204).end();
});

router.post('/advisor', async (req, res) => {
  const message = req.body?.message?.toString().trim();
  if (!message) throw httpError(400, 'Message is empty');

  const [rows, historyDesc, profile] = await Promise.all([
    sql`SELECT j.id, j.company, j.title, j.status, j.location, m.score, m.result
        FROM jobs j LEFT JOIN matches m ON m.job_id = j.id ORDER BY j.created_at DESC LIMIT 40`,
    sql`SELECT role, content FROM advisor_messages ORDER BY id DESC LIMIT ${ADVISOR_HISTORY}`,
    loadProfile(),
  ]);
  const jobs = rows.map(({ result, ...j }) => ({ ...j, recommendation: result?.recommendation, gaps: result?.gaps?.slice(0, 3).join('; ') }));
  const messages = [
    { role: 'system', content: advisorSystemPrompt(profile, jobs) },
    ...[...historyDesc].reverse().map(({ role, content }) => ({ role, content })),
    { role: 'user', content: message },
  ];

  // Errors before the first token surface as normal JSON errors.
  const stream = streamChat(messages);
  const first = await stream.next();

  await sql`INSERT INTO advisor_messages (role, content) VALUES ('user', ${message})`;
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
  await sql`INSERT INTO advisor_messages (role, content) VALUES ('assistant', ${reply})`;
  res.end();
});

export default router;

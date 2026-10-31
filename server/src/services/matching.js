import { sql } from '../db/index.js';
import { hasAI } from '../config.js';
import { structured } from './ai.js';
import { loadProfile } from './profile.js';
import { inBackground } from './background.js';
import { categoryFor, matchPrompt } from '../prompts/match.js';

export const MIN_DESCRIPTION = 80;

// Very long postings are mostly boilerplate (company history, benefits); the
// requirements come early, so cap what we send to save free-tier quota.
const MAX_DESCRIPTION_CHARS = 6000;

/** Score one job against the master profile with the AI and store the analysis. */
export async function scoreJob(job, profile) {
  const trimmed = { ...job, description: (job.description || '').slice(0, MAX_DESCRIPTION_CHARS) };
  const result = await structured({ ...matchPrompt(profile, trimmed), speed: 'fast' });
  const score = Math.max(0, Math.min(100, Math.round(result.score)));
  const analysis = { ...result, score, category: categoryFor(score) };
  await sql`
    INSERT INTO matches (job_id, score, category, result, created_at)
    VALUES (${job.id}, ${score}, ${analysis.category}, ${sql.json(analysis)}, now())
    ON CONFLICT (job_id) DO UPDATE SET score = excluded.score, category = excluded.category, result = excluded.result, created_at = excluded.created_at`;
  return analysis;
}

/** Score a newly added job after the response is sent, if it has enough description to judge. */
export function autoScore(jobId) {
  if (!hasAI()) return;
  inBackground(
    `auto-score job ${jobId}`,
    (async () => {
      const [job] = await sql`SELECT * FROM jobs WHERE id = ${jobId}`;
      if (!job || (job.description || '').trim().length < MIN_DESCRIPTION) return;
      await scoreJob(job, await loadProfile());
    })(),
  );
}

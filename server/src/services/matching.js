import { db } from '../db/index.js';
import { structured } from './ai.js';
import { categoryFor, matchPrompt } from '../prompts/match.js';

export const MIN_DESCRIPTION = 80;

/** Score one job against the master profile with the AI and store the analysis. */
export async function scoreJob(job, profile) {
  const result = await structured(matchPrompt(profile, job));
  const score = Math.max(0, Math.min(100, Math.round(result.score)));
  const analysis = { ...result, score, category: categoryFor(score) };
  db.prepare(`
    INSERT INTO matches (job_id, score, category, result_json, created_at) VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(job_id) DO UPDATE SET score = excluded.score, category = excluded.category, result_json = excluded.result_json, created_at = excluded.created_at
  `).run(job.id, score, analysis.category, JSON.stringify(analysis));
  return analysis;
}

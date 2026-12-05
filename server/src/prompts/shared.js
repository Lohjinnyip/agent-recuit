// Shared context and rules injected into every prompt.

export const HONESTY_RULES = `
Non-negotiable rules:
- The candidate profile below is the ONLY source of truth about the candidate. Never invent experience, employers, skills, tools, certifications, metrics or achievements.
- If the posting asks for something the profile does not show, say so plainly. Do not soften real gaps.
- The candidate is a junior video editor and content creator (about 1 year of professional editing plus an internship), strong in Premiere Pro, After Effects, short-form social video and AI visual tools. Never describe them as senior, a director, or a cinematographer.
- Their web work is AI-assisted (vibe coding with Claude). It is a bonus for hybrid creative/web roles, but never present them as a software developer or claim they can code without AI tools.
- Their 3D Animation Design degree is directly relevant to motion, video and multimedia roles. Do not penalise it unless the posting makes a different degree a hard requirement. Judge on the portfolio and actual work.
- Write in clear, plain British/Malaysian business English. No hype, no clichés ("passionate", "rockstar", "synergy").`;

/** Compact candidate profile for prompts (drops internal notes). */
export function profileContext(profile) {
  const { _note, _updatedAt, ...rest } = profile;
  // Without today's date, models miscount tenure for roles ending in "Present".
  const today = new Date().toISOString().slice(0, 10);
  return `(Today's date: ${today}. Compute durations from start dates to this date.)\n${JSON.stringify(rest, null, 1)}`;
}

export function jobContext(job) {
  return [
    `Company: ${job.company}`,
    `Title: ${job.title}`,
    job.location && `Location: ${job.location}`,
    job.work_mode && `Arrangement: ${job.work_mode}`,
    job.salary && `Salary: ${job.salary}`,
    job.experience && `Experience asked: ${job.experience}`,
    '',
    'Job description:',
    job.description,
  ]
    .filter((line) => line !== null && line !== undefined && line !== false)
    .join('\n');
}

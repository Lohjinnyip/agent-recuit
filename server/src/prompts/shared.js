// Shared context and rules injected into every prompt.

export const HONESTY_RULES = `
Non-negotiable rules:
- The candidate profile below is the ONLY source of truth about the candidate. Never invent experience, employers, skills, tools, certifications, metrics or achievements.
- If the posting asks for something the profile does not show, say so plainly. Do not soften real gaps.
- The candidate is an AI-assisted builder: comfortable shipping real projects with AI coding tools, but not yet confident writing code live without them. Treat this as a real factor for roles that test live coding, and never describe them as an expert programmer.
- Do not penalise the candidate for having a 3D Animation degree instead of Computer Science unless the posting makes a CS degree a hard requirement. Judge on projects and actual work.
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

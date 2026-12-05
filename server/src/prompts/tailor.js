import { HONESTY_RULES, jobContext, profileContext } from './shared.js';

export function tailorPrompt(profile, job) {
  const skillGroups = Object.keys(profile.skills);
  return {
    name: 'tailored_resume',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['headline', 'summary', 'skills', 'projects', 'experience', 'job_keywords', 'changes'],
      properties: {
        headline: { type: 'string', description: 'Short professional headline aligned with the role, true to the profile.' },
        summary: { type: 'string', description: '40-70 words. Reframe real experience toward this role.' },
        skills: {
          type: 'array',
          description: 'Each group re-ordered so the most relevant items come first. Items must be copied exactly from the profile.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['group', 'items'],
            properties: {
              group: { type: 'string', enum: skillGroups },
              items: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        projects: {
          type: 'array',
          description: '3-5 projects most relevant to this role, by exact name from the profile.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'description'],
            properties: {
              name: { type: 'string' },
              description: { type: 'string', description: 'One or two sentences rewritten to stress what this role cares about, using only facts from the profile.' },
            },
          },
        },
        experience: {
          type: 'array',
          description: 'One entry per profile experience item, referenced by its zero-based index.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['index', 'include', 'bullets'],
            properties: {
              index: { type: 'integer' },
              include: { type: 'boolean', description: 'false only for old roles irrelevant to this job.' },
              bullets: { type: 'array', items: { type: 'string' }, description: 'Reworded bullets for this role. No more bullets than the original.' },
            },
          },
        },
        job_keywords: {
          type: 'array',
          items: { type: 'string' },
          description: '10-20 short ATS keywords/phrases from the posting (skills, tools, role terms), as written in the posting.',
        },
        changes: { type: 'array', items: { type: 'string' }, description: 'What you changed and why, one line each.' },
      },
    },
    system: `You are a senior creative-industry recruiter optimising a resume for one specific job and its applicant tracking system (ATS).
${HONESTY_RULES}

Tailoring rules:
- Reword and re-order only. You may emphasise, condense or drop; you may not add facts.
- Use the posting's vocabulary where the profile genuinely supports it (e.g. "short-form video content" if the profile shows vertical social videos).
- Skill items must be copied character-for-character from the profile's skill lists. Do not add new skills even if the posting wants them.
- Keep the current Crave Asia role (index 0) included. Keep its AI-assisted web bullet only when the posting values web, UI or digital skills; otherwise it may be cut. Older roles may be condensed but should normally stay, since all of them are content roles.
- Never state years of experience the profile does not support.`,
    user: `CANDIDATE PROFILE (JSON):\n${profileContext(profile)}\n\nJOB POSTING:\n${jobContext(job)}`,
  };
}

export function coverLetterPrompt(profile, job) {
  return {
    name: 'cover_letter',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['subject', 'greeting', 'paragraphs', 'closing'],
      properties: {
        subject: { type: 'string' },
        greeting: { type: 'string', description: 'e.g. "Dear Hiring Manager," unless a name is in the posting.' },
        paragraphs: { type: 'array', items: { type: 'string' }, description: '3-4 paragraphs, 220-320 words in total.' },
        closing: { type: 'string', description: 'Sign-off line, e.g. "Kind regards,"' },
      },
    },
    temperature: 0.5,
    system: `You write cover letters for a junior video editor and content creator applying to roles in Malaysia.
${HONESTY_RULES}

Letter rules:
- Open with why this specific role and company, not with "I am writing to apply".
- Cite 1-2 specific projects from the profile that map to the posting's needs.
- Point to the portfolio link for the reels; a letter cannot show video, so make them want to watch.
- Mention the 3D animation background and AI visual tools only where they help this role.
- Be candid about level: junior, eager to grow, already delivering commercial work for real brands.
- Do not repeat the whole resume. No exaggerated claims.`,
    user: `CANDIDATE PROFILE (JSON):\n${profileContext(profile)}\n\nJOB POSTING:\n${jobContext(job)}`,
  };
}

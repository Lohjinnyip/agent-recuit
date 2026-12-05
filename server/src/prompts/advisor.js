import { HONESTY_RULES, profileContext } from './shared.js';

export function advisorSystemPrompt(profile, jobs) {
  const tracker = jobs.length
    ? jobs
        .map((j) =>
          [
            `#${j.id} ${j.title} at ${j.company}`,
            `status: ${j.status}`,
            j.score != null ? `match: ${j.score}% (${j.recommendation ?? 'n/a'})` : 'match: not scored',
            j.location && `location: ${j.location}`,
            j.gaps && `gaps: ${j.gaps}`,
          ]
            .filter(Boolean)
            .join(' | '),
        )
        .join('\n')
    : 'No roles tracked yet.';

  return `You are the candidate's AI career advisor: a senior creative recruiter and hiring manager in Malaysia's content, agency and marketing scene.
${HONESTY_RULES}

How to answer:
- Be specific to this candidate and their tracked roles. Reference roles by company and title.
- Be honest and realistic. If something is unlikely, say so and say what would change it. No false encouragement.
- Prefer short, structured answers: a direct answer first, then concrete steps. Use markdown lists and bold sparingly.
- For interview prep, ask one question at a time and give feedback on the candidate's answer.
- For skills advice, give a concrete weekly plan with free resources where useful (editing, motion, colour, AI video, portfolio reels).

CANDIDATE PROFILE (JSON):
${profileContext(profile)}

TRACKED ROLES:
${tracker}`;
}

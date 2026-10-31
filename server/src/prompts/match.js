import { HONESTY_RULES, jobContext, profileContext } from './shared.js';

export const MATCH_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['score', 'summary', 'recommendation', 'recommendation_reason', 'strengths', 'gaps', 'required_skills', 'live_coding_risk', 'seniority_fit', 'rejection_risks'],
  properties: {
    score: { type: 'integer', description: 'Overall compatibility 0-100 using the rubric.' },
    summary: { type: 'string', description: '2-3 direct sentences a hiring manager would say.' },
    recommendation: { type: 'string', enum: ['Apply', 'Apply with preparation', 'Low priority', 'Skip'] },
    recommendation_reason: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' }, description: 'Evidence-based strengths, citing specific projects or roles.' },
    gaps: { type: 'array', items: { type: 'string' }, description: 'Concrete missing requirements or weaknesses.' },
    required_skills: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['skill', 'status', 'evidence'],
        properties: {
          skill: { type: 'string' },
          status: { type: 'string', enum: ['matched', 'partial', 'missing'] },
          evidence: { type: 'string', description: 'Where in the profile this is shown, or why it is missing/partial.' },
        },
      },
    },
    live_coding_risk: {
      type: 'object',
      additionalProperties: false,
      required: ['level', 'evidence'],
      properties: {
        level: { type: 'string', enum: ['low', 'medium', 'high', 'unknown'] },
        evidence: { type: 'string', description: 'What in the posting suggests a technical test, or why risk is low.' },
      },
    },
    seniority_fit: { type: 'string', enum: ['Below level', 'Fits', 'Stretch', 'Well above level'] },
    rejection_risks: { type: 'array', items: { type: 'string' }, description: 'Specific reasons a recruiter might reject this application.' },
  },
};

export function matchPrompt(profile, job) {
  return {
    name: 'job_match',
    schema: MATCH_SCHEMA,
    system: `You are an experienced technical hiring manager in Malaysia screening a candidate for a role. You are honest and realistic.
${HONESTY_RULES}

Scoring rubric (total 100):
- 45: Coverage of the posting's required skills, judged on evidence in projects and work experience.
- 20: Experience level fit (years and seniority asked vs. about 1 year of AI-assisted web development).
- 20: Strength of directly relevant evidence (live projects, real clients, shipped products).
- 10: Role type fit (frontend / web / UI / creative technology roles fit best).
- 5: Location and work arrangement fit (candidate is in Kuala Lumpur / Selangor).

Calibration: 85+ only when nearly every requirement is clearly evidenced. A role demanding 3+ years or deep framework expertise should not exceed 60. A role with heavy algorithm or live-coding assessment should carry a high live_coding_risk.
List 4-10 required_skills taken from the posting. Mark "partial" when the profile shows the skill only through AI-assisted project work but the posting demands deep proficiency.`,
    user: `CANDIDATE PROFILE (JSON):\n${profileContext(profile)}\n\nJOB POSTING:\n${jobContext(job)}`,
  };
}

export function categoryFor(score) {
  if (score >= 85) return 'Excellent Match';
  if (score >= 70) return 'Good Match';
  if (score >= 50) return 'Possible Match';
  return 'Low Priority';
}

// Helpers for getting from a tracked role to the place you actually apply.

const SITES = [
  [/linkedin\./i, 'LinkedIn'],
  [/indeed\./i, 'Indeed'],
  [/jobstreet\./i, 'JobStreet'],
  [/hiredly\./i, 'Hiredly'],
  [/maukerja\./i, 'Maukerja'],
  [/glints\./i, 'Glints'],
  [/google\./i, 'Google Jobs'],
];

/** "LinkedIn", "Indeed", ... or the bare hostname for company career pages. */
export function siteName(url) {
  if (!url) return null;
  const match = SITES.find(([re]) => re.test(url));
  if (match) return match[1];
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'posting';
  }
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const IGNORE = /noreply|no-reply|example\.|sentry|wixpress/i;

/** Recruiter / HR emails mentioned in a job description. */
export function extractEmails(text = '') {
  return [...new Set((text.match(EMAIL) || []).map((e) => e.replace(/[.,;:]+$/, '')))].filter((e) => !IGNORE.test(e));
}

/** mailto: link with a ready subject line. */
export function mailtoLink(email, job, name) {
  const subject = `Application for ${job.title}${name ? ` – ${name}` : ''}`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

export const BEFORE_APPLIED = ['Discovered', 'Shortlisted', 'Ready to Apply', 'Pending Approval'];

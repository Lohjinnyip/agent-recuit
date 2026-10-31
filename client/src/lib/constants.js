export const STATUSES = [
  'Discovered',
  'Shortlisted',
  'Ready to Apply',
  'Pending Approval',
  'Applied',
  'Interview',
  'Rejected',
  'No Response',
];

// Status is shown as a small dot + label. Colour is a secondary cue, never the only one.
export const STATUS_COLORS = {
  Discovered: 'var(--color-fg-4)',
  Shortlisted: 'var(--color-fg-2)',
  'Ready to Apply': 'var(--color-info)',
  'Pending Approval': 'var(--color-warning)',
  Applied: 'var(--color-accent)',
  Interview: 'var(--color-success)',
  Rejected: 'var(--color-danger)',
  'No Response': 'var(--color-line-strong)',
};

export const MATCH_TIERS = [
  { label: 'Excellent Match', short: 'Excellent', min: 85, color: 'var(--color-success)' },
  { label: 'Good Match', short: 'Good', min: 70, color: 'var(--color-info)' },
  { label: 'Possible Match', short: 'Possible', min: 50, color: 'var(--color-warning)' },
  { label: 'Low Priority', short: 'Low', min: 0, color: 'var(--color-danger)' },
];

export function matchTier(score) {
  if (score == null) return null;
  return MATCH_TIERS.find((t) => score >= t.min);
}

export const WORK_MODES = ['On-site', 'Hybrid', 'Remote'];

const DAY = 86400000;
const FOLLOW_UP_DAYS = 10;

// The next concrete step for a job, derived from its status and dates.
export function nextAction(job, now = Date.now()) {
  switch (job.status) {
    case 'Discovered':
      return { label: 'Review and shortlist' };
    case 'Shortlisted':
      return { label: 'Tailor resume' };
    case 'Ready to Apply':
      return { label: 'Request approval' };
    case 'Pending Approval':
      return { label: 'Approve submission', tone: 'warning' };
    case 'Applied': {
      if (!job.applied_at) return { label: 'Wait for reply' };
      const days = Math.floor((now - parseDate(job.applied_at)) / DAY);
      return days >= FOLLOW_UP_DAYS ? { label: `Follow up · ${days}d`, tone: 'warning' } : { label: `Wait for reply · ${days}d` };
    }
    case 'Interview':
      return job.interview_at
        ? { label: `Interview ${new Date(job.interview_at).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })}`, tone: 'success' }
        : { label: 'Set interview date', tone: 'warning' };
    case 'Rejected':
      return { label: 'Ask for feedback', tone: 'muted' };
    case 'No Response':
      return { label: 'Archive or retry', tone: 'muted' };
    default:
      return { label: '—' };
  }
}

// SQLite stores UTC timestamps as "YYYY-MM-DD HH:MM:SS" without a zone marker.
export function parseDate(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return new Date(`${value.replace(' ', 'T')}Z`);
  return new Date(value);
}

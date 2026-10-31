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

// Tailwind classes per status: badge styling + solid colour for the pipeline bar.
export const STATUS_STYLES = {
  Discovered: { badge: 'bg-slate-500/15 text-slate-300 ring-slate-400/25', bar: 'bg-slate-500' },
  Shortlisted: { badge: 'bg-sky-500/15 text-sky-300 ring-sky-400/25', bar: 'bg-sky-500' },
  'Ready to Apply': { badge: 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/25', bar: 'bg-indigo-500' },
  'Pending Approval': { badge: 'bg-amber-500/15 text-amber-300 ring-amber-400/25', bar: 'bg-amber-500' },
  Applied: { badge: 'bg-violet-500/15 text-violet-300 ring-violet-400/25', bar: 'bg-violet-500' },
  Interview: { badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/25', bar: 'bg-emerald-500' },
  Rejected: { badge: 'bg-rose-500/15 text-rose-300 ring-rose-400/25', bar: 'bg-rose-500' },
  'No Response': { badge: 'bg-zinc-500/15 text-zinc-400 ring-zinc-400/20', bar: 'bg-zinc-600' },
};

export const MATCH_CATEGORIES = [
  { label: 'Excellent Match', min: 85, style: 'text-emerald-300 bg-emerald-500/15 ring-emerald-400/25' },
  { label: 'Good Match', min: 70, style: 'text-sky-300 bg-sky-500/15 ring-sky-400/25' },
  { label: 'Possible Match', min: 50, style: 'text-amber-300 bg-amber-500/15 ring-amber-400/25' },
  { label: 'Low Priority', min: 0, style: 'text-rose-300 bg-rose-500/15 ring-rose-400/25' },
];

export function matchCategory(score) {
  if (score == null) return null;
  return MATCH_CATEGORIES.find((c) => score >= c.min);
}

export const WORK_MODES = ['On-site', 'Hybrid', 'Remote'];

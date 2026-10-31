import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CalendarCheck,
  CircleSlash,
  Gauge,
  Hourglass,
  Plus,
  Send,
  Star,
  Trophy,
} from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { Button, Card, CardHeader, EmptyState, ErrorNote, MatchBadge, PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';
import { STATUSES, STATUS_STYLES } from '../lib/constants.js';
import { timeAgo } from '../lib/format.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { data: stats, error, loading } = useApi('/stats');
  const { data: profile } = useApi('/profile');
  const firstName = profile?.name?.split(' ')[0];

  const addJob = (
    <Link to="/jobs?add=1">
      <Button icon={Plus}>Add job</Button>
    </Link>
  );

  return (
    <>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        subtitle="Here's where your job search stands today."
        actions={addJob}
      />

      <ErrorNote message={error} />
      {loading && !stats && (
        <div className="grid place-items-center py-24">
          <Spinner />
        </div>
      )}

      {stats && (
        <div className="space-y-6">
          <KpiGrid totals={stats.totals} />

          {stats.totals.discovered === 0 ? (
            <Card>
              <EmptyState
                icon={Briefcase}
                title="No jobs tracked yet"
                text="Paste in a job you found on LinkedIn, JobStreet, Hiredly or a company site. Automated discovery and AI match scoring come in later stages."
                action={addJob}
              />
            </Card>
          ) : (
            <>
              <Pipeline byStatus={stats.byStatus} total={stats.totals.discovered} />
              <div className="grid gap-6 lg:grid-cols-2">
                <TopMatches jobs={stats.topMatches} />
                <RecentActivity items={stats.recentActivity} />
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function KpiGrid({ totals }) {
  const cards = [
    { label: 'Jobs discovered', value: totals.discovered, icon: Briefcase, tone: 'text-slate-300 bg-slate-500/10' },
    { label: 'Shortlisted', value: totals.shortlisted, icon: Star, tone: 'text-sky-300 bg-sky-500/10' },
    { label: 'Applications sent', value: totals.submitted, icon: Send, tone: 'text-violet-300 bg-violet-500/10' },
    { label: 'Pending', value: totals.pending, icon: Hourglass, tone: 'text-amber-300 bg-amber-500/10', hint: 'Ready / awaiting approval' },
    { label: 'Interviews', value: totals.interviews, icon: CalendarCheck, tone: 'text-emerald-300 bg-emerald-500/10' },
    { label: 'Rejections', value: totals.rejections, icon: CircleSlash, tone: 'text-rose-300 bg-rose-500/10' },
    {
      label: 'Average match',
      value: totals.averageMatch == null ? '—' : `${totals.averageMatch}%`,
      icon: Gauge,
      tone: 'text-accent bg-accent/10',
      hint: totals.averageMatch == null ? 'No jobs scored yet' : undefined,
    },
    { label: 'Excellent matches', value: totals.excellentMatches, icon: Trophy, tone: 'text-emerald-300 bg-emerald-500/10', hint: 'Score 85% and above' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {cards.map(({ label, value, icon: Icon, tone, hint }) => (
        <Card key={label} className="p-4 transition hover:border-accent/30 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-medium text-muted sm:text-sm">{label}</span>
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}>
              <Icon className="size-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{value}</div>
          {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
        </Card>
      ))}
    </div>
  );
}

function Pipeline({ byStatus, total }) {
  return (
    <Card>
      <CardHeader title="Application pipeline" subtitle={`${total} job${total === 1 ? '' : 's'} across all stages`} />
      <div className="p-5">
        <div className="flex h-3 overflow-hidden rounded-full bg-panel-2">
          {STATUSES.filter((s) => byStatus[s] > 0).map((s) => (
            <div key={s} className={STATUS_STYLES[s].bar} style={{ width: `${(byStatus[s] / total) * 100}%` }} title={`${s}: ${byStatus[s]}`} />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {STATUSES.map((s) => (
            <Link key={s} to={`/jobs?status=${encodeURIComponent(s)}`} className="flex items-center justify-between gap-2 rounded-md py-1 text-sm hover:text-white">
              <span className="flex items-center gap-2 text-muted">
                <span className={`size-2 rounded-full ${STATUS_STYLES[s].bar}`} />
                {s}
              </span>
              <span className="font-medium text-slate-200">{byStatus[s]}</span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}

function TopMatches({ jobs }) {
  return (
    <Card>
      <CardHeader
        title="Prioritise these"
        subtitle="Highest match scores you haven't applied to yet"
        action={
          <Link to="/jobs" className="flex items-center gap-1 text-xs text-muted hover:text-white">
            All jobs <ArrowRight className="size-3" />
          </Link>
        }
      />
      {jobs.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">Scores appear here once AI matching is connected.</p>
      ) : (
        <ul className="divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link to={`/jobs/${job.id}`} className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-panel-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-100">{job.title}</div>
                  <div className="truncate text-xs text-muted">{job.company}</div>
                </div>
                <MatchBadge score={job.score} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentActivity({ items }) {
  return (
    <Card>
      <CardHeader title="Recent activity" subtitle="Latest status changes" />
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id}>
            <Link to={`/jobs/${item.job_id}`} className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-panel-2">
              <div className="min-w-0">
                <div className="truncate text-sm text-slate-200">
                  {item.title} <span className="text-muted">· {item.company}</span>
                </div>
                <div className="text-xs text-muted">{timeAgo(item.created_at)}</div>
              </div>
              <StatusBadge status={item.to_status} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

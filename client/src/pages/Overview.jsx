import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Plus, Search } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, Empty, ErrorNote, Eyebrow, Panel, PanelHeader, Skeleton, cx } from '../components/ui.jsx';
import { StatusLabel } from '../components/Status.jsx';
import { MatchRing } from '../components/Match.jsx';
import CompanyMark from '../components/CompanyMark.jsx';
import { ActivityChart, Funnel } from '../components/charts.jsx';
import { useApi } from '../hooks/useApi.js';
import { parseDate } from '../lib/constants.js';
import { pct, timeAgo } from '../lib/format.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function summary(s) {
  const { totals, funnel, byStatus } = s;
  if (!totals.discovered) return "You're not tracking any roles yet. Search Job Discovery, or add a posting you've already found.";
  const parts = [`You're tracking ${plural(totals.discovered, 'role')}`];
  if (funnel.applied) parts.push(`${funnel.applied} applied`);
  if (totals.interviews) parts.push(`${totals.interviews} at interview stage`);
  let text = parts.join(' · ') + '.';
  if (byStatus['Pending Approval']) text += ` ${plural(byStatus['Pending Approval'], 'application')} waiting for your approval.`;
  return text;
}

export default function Overview() {
  const { data: stats, error } = useApi('/stats');
  const { data: profile } = useApi('/profile');
  const firstName = profile?.name?.split(' ')[0];
  const today = new Date().toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Page
      title="Overview"
      actions={
        <Link to="/jobs?add=1">
          <Button icon={Plus} size="sm" variant="ghost">
            Add job
          </Button>
        </Link>
      }
    >
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <Eyebrow>{today}</Eyebrow>
          <h2 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-fg">
            {greeting()}
            {firstName && `, ${firstName}`}
          </h2>
          {stats ? (
            <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-fg-2">{summary(stats)}</p>
          ) : (
            <Skeleton className="mt-3 h-4 w-80" />
          )}
        </div>
        <Link to="/discover" className="shrink-0">
          <Button variant="primary" size="lg" icon={Search}>
            Discover opportunities
          </Button>
        </Link>
      </header>

      <ErrorNote message={error} className="mb-6" />

      {!stats ? (
        <OverviewSkeleton />
      ) : (
        <div className="space-y-4">
          <Metrics stats={stats} />

          <div className="grid items-start gap-4 lg:grid-cols-3">
            <Panel className="lg:col-span-2">
              <PanelHeader title="Activity" description="Last 30 days" />
              <div className="p-4 pt-3.5">
                <ActivityChart days={stats.activity} />
              </div>
            </Panel>
            <Panel>
              <PanelHeader title="Conversion" description="How far your applications get" />
              <div className="p-4">
                <Funnel funnel={stats.funnel} />
              </div>
            </Panel>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-3">
            <Recommended stats={stats} className="lg:col-span-2" />
            <Signals stats={stats} profile={profile} />
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-3">
            <RecentJobs jobs={stats.recentJobs} className="lg:col-span-2" />
            <UpcomingInterviews interviews={stats.upcomingInterviews} />
          </div>
        </div>
      )}
    </Page>
  );
}

function Metrics({ stats }) {
  const { totals, week, funnel } = stats;
  const items = [
    {
      label: 'Jobs discovered',
      value: totals.discovered,
      foot: week.added ? `+${week.added} this week` : 'None added this week',
      href: '/jobs',
    },
    {
      label: 'Applications submitted',
      value: totals.submitted,
      foot: totals.discovered ? `${pct(funnel.applied, funnel.tracked)}% of tracked roles` : 'Nothing submitted yet',
      href: '/jobs?status=Applied',
    },
    {
      label: 'Interviews',
      value: totals.interviews,
      foot: funnel.applied ? `${pct(funnel.interviews, funnel.applied)}% of applications` : 'No applications yet',
      href: '/jobs?status=Interview',
    },
    {
      label: 'Shortlisted',
      value: totals.shortlisted,
      foot: totals.pending ? `${totals.pending} ready or awaiting approval` : week.shortlisted ? `+${week.shortlisted} this week` : 'Shortlist roles worth applying to',
      href: '/jobs?status=Shortlisted',
    },
  ];

  return (
    // 1px gaps over a line-coloured background draw the dividers at every breakpoint.
    <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
      {items.map((m) => (
        <Link key={m.label} to={m.href} className="group relative bg-surface px-4 py-4 transition-colors hover:bg-[#141416] sm:px-5 sm:py-5">
          <div className="flex items-center justify-between text-xs text-fg-2">
            {m.label}
            <ArrowUpRight className="size-3.5 text-fg-4 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <div className="tabular mt-3 text-[32px] font-medium leading-none tracking-[-0.03em] text-fg sm:text-[36px]">{m.value}</div>
          <div className="mt-2.5 truncate text-xs text-fg-3">{m.foot}</div>
        </Link>
      ))}
    </Panel>
  );
}

function Recommended({ stats, className }) {
  const jobs = stats.topMatches;
  return (
    <Panel className={className}>
      <PanelHeader
        title="Recommended for you"
        description="Highest-scoring roles you haven't applied to"
        action={<ViewAll to="/jobs?sort=score" />}
      />
      {jobs.length === 0 ? (
        <Empty
          title={stats.totals.discovered ? 'No scored roles yet' : 'Nothing to recommend yet'}
          description={
            stats.totals.discovered
              ? 'Recommendations rank your tracked roles by AI match score. Scoring arrives with the AI matching stage.'
              : 'Track a few roles first. Once they are scored against your profile, the strongest fits surface here.'
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link to={`/jobs/${job.id}`} className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-raised/40">
                <MatchRing score={job.score} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-fg">{job.title}</div>
                  <div className="truncate text-xs text-fg-3">
                    {job.company}
                    {job.location && ` · ${job.location}`}
                  </div>
                </div>
                <span className="hidden sm:block">
                  <StatusLabel status={job.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Signals({ stats, profile }) {
  const setup = [
    { done: !!profile, label: 'Master profile loaded', href: '/profile' },
    { done: stats.setup.ai, label: `${stats.setup.aiProvider} connected`, href: '/settings' },
    { done: stats.setup.jobSearch, label: 'Job discovery connected', href: '/settings' },
    { done: stats.totals.discovered > 0, label: 'First role tracked', href: '/jobs?add=1' },
  ];
  const setupLeft = setup.filter((s) => !s.done).length;

  return (
    <Panel>
      <PanelHeader title="Signals" description="Rules applied to your tracker data" />
      <div className="divide-y divide-line">
        {setupLeft > 0 && (
          <div className="px-4 py-3.5">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-fg-2">Setup</span>
              <span className="tabular font-mono text-fg-4">
                {setup.length - setupLeft}/{setup.length}
              </span>
            </div>
            <ul className="space-y-1.5">
              {setup.map((s) => (
                <li key={s.label}>
                  <Link to={s.href} className="group flex items-center gap-2.5 text-[14px]">
                    <span
                      className={cx(
                        'grid size-4 place-items-center rounded-full border',
                        s.done ? 'border-success/40 bg-success/15 text-success' : 'border-line-strong text-transparent',
                      )}
                    >
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                    <span className={s.done ? 'text-fg-3 line-through decoration-fg-4' : 'text-fg-2 group-hover:text-fg'}>{s.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {stats.signals.map((sig) => (
          <Link key={sig.title} to={sig.href} className="flex gap-3 px-4 py-3 transition-colors hover:bg-raised/40">
            <span className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', sig.tone === 'warning' ? 'bg-warning' : 'bg-fg-3')} />
            <span>
              <span className="block text-[14px] text-fg">{sig.title}</span>
              <span className="block text-xs leading-relaxed text-fg-3">{sig.detail}</span>
            </span>
          </Link>
        ))}
        {setupLeft === 0 && stats.signals.length === 0 && <Empty title="All clear" description="Nothing needs your attention right now." />}
      </div>
    </Panel>
  );
}

function RecentJobs({ jobs, className }) {
  return (
    <Panel className={className}>
      <PanelHeader title="Recent opportunities" description="Latest roles added to your tracker" action={<ViewAll to="/jobs" />} />
      {jobs.length === 0 ? (
        <Empty
          title="No roles tracked"
          description="Roles you save from Job Discovery or add by hand appear here."
          action={
            <Link to="/discover">
              <Button size="sm" icon={Search}>
                Open Job Discovery
              </Button>
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link to={`/jobs/${job.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/40">
                <CompanyMark name={job.company} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-[14px] text-fg">
                    {job.title} <span className="text-fg-3">· {job.company}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="hidden md:block">
                    <StatusLabel status={job.status} />
                  </span>
                  <span className="tabular w-14 text-right font-mono text-[12px] text-fg-4">{timeAgo(job.created_at)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function UpcomingInterviews({ interviews }) {
  return (
    <Panel>
      <PanelHeader title="Upcoming interviews" />
      {interviews.length === 0 ? (
        <Empty title="No interviews scheduled" description="Move a role to Interview and add its date to see it here." />
      ) : (
        <ul className="divide-y divide-line">
          {interviews.map((iv) => {
            const date = iv.interview_at ? parseDate(iv.interview_at) : null;
            return (
              <li key={iv.id}>
                <Link to={`/jobs/${iv.id}`} className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-raised/40">
                  <div className="grid w-10 shrink-0 place-items-center rounded-md border border-line-strong py-1 text-center leading-none">
                    {date ? (
                      <>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-fg-3">{date.toLocaleDateString('en-MY', { month: 'short' })}</span>
                        <span className="tabular mt-0.5 text-[16px] font-medium text-fg">{date.getDate()}</span>
                      </>
                    ) : (
                      <span className="py-1 font-mono text-[12px] text-fg-4">TBD</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-fg">{iv.company}</div>
                    <div className="truncate text-xs text-fg-3">
                      {iv.title}
                      {date && ` · ${date.toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' })}`}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function ViewAll({ to }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-xs text-fg-3 transition-colors hover:text-fg">
      View all <ArrowUpRight className="size-3" />
    </Link>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[126px] w-full rounded-lg" />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-lg lg:col-span-2" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Skeleton className="h-52 rounded-lg lg:col-span-2" />
        <Skeleton className="h-52 rounded-lg" />
      </div>
    </div>
  );
}

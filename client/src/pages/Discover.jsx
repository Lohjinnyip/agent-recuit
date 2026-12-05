import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, BookmarkCheck, ExternalLink, MapPin, Search } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, Empty, ErrorNote, Eyebrow, Kbd, Panel, Segmented, Select, Skeleton, cx } from '../components/ui.jsx';
import { MatchRing } from '../components/Match.jsx';
import CompanyMark from '../components/CompanyMark.jsx';
import HuntPanel from '../components/HuntPanel.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import { timeAgo } from '../lib/format.js';

const LOCATIONS = ['Kuala Lumpur', 'Selangor', 'Petaling Jaya', 'Cyberjaya', 'Penang', 'Malaysia'];
const MODES = ['Any', 'Remote', 'Hybrid', 'On-site'];
const EXPERIENCE = [
  { value: '', label: 'Any level' },
  { value: 'entry', label: 'Entry level' },
  { value: 'junior', label: 'Under 3 years' },
];
const POSTED = [
  { value: 'all', label: 'Any time' },
  { value: 'month', label: 'Past month' },
  { value: 'week', label: 'Past week' },
  { value: '3days', label: 'Past 3 days' },
  { value: 'today', label: 'Today' },
];
const SALARY = [0, 3000, 4000, 5000, 6000];

export default function Discover() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: health } = useApi('/health');
  const { data: profile } = useApi('/profile');

  const [form, setForm] = useState({ q: '', location: 'Kuala Lumpur', mode: 'Any', experience: 'junior', datePosted: 'month', minSalary: 0 });
  const [state, setState] = useState({ status: 'idle', jobs: [], error: '', query: null });
  const [saving, setSaving] = useState(null);

  const configured = health ? health.jobSearch === 'configured' : true;
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function search(e, override) {
    e?.preventDefault();
    const f = { ...form, ...override };
    if (!f.q.trim()) return;
    setState((s) => ({ ...s, status: 'loading', error: '' }));
    const params = new URLSearchParams({ q: f.q, location: f.location, datePosted: f.datePosted });
    if (f.mode !== 'Any') params.set('mode', f.mode);
    if (f.experience) params.set('experience', f.experience);
    try {
      const { jobs } = await api(`/discover/search?${params}`);
      setState({ status: 'done', jobs, error: '', query: f });
    } catch (err) {
      setState({ status: err.code === 'NOT_CONFIGURED' ? 'unconfigured' : 'error', jobs: [], error: err.message, query: f });
    }
  }

  async function save(job) {
    setSaving(job.external_id);
    try {
      const { id } = await api('/discover/save', { method: 'POST', body: job });
      setState((s) => ({ ...s, jobs: s.jobs.map((j) => (j.external_id === job.external_id ? { ...j, saved_id: id } : j)) }));
      toast({ title: 'Saved to Applications', description: `${job.title} · ${job.company}`, tone: 'success', action: { label: 'Open', onClick: () => navigate(`/jobs/${id}`) } });
    } catch (err) {
      toast({ title: 'Could not save', description: err.message, tone: 'error' });
    } finally {
      setSaving(null);
    }
  }

  const { shown, hiddenBySalary } = useMemo(() => {
    const min = form.minSalary;
    const shown = state.jobs.filter((j) => !min || j.salary_monthly == null || j.salary_monthly >= min);
    return { shown, hiddenBySalary: state.jobs.length - shown.length };
  }, [state.jobs, form.minSalary]);

  const suggestions = profile?.careerNotes?.targetRoles?.primary?.map((r) => r.replace(/\s*\(.*\)/, '')) ?? [];

  return (
    <Page title="Job Discovery" width="max-w-[1080px]">
      <div className="mb-8">
        <Eyebrow>Job Discovery</Eyebrow>
        <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-fg">Find roles that fit</h2>
        <p className="mt-1.5 max-w-xl text-[15px] text-fg-2">Let the hunt do the searching, or look for something specific below.</p>
      </div>

      <HuntPanel />

      <div className="mb-4">
        <h3 className="text-[15px] font-medium text-fg">Search manually</h3>
        <p className="mt-0.5 text-[14px] text-fg-3">Live listings from Google for Jobs through a licensed API. Save the ones you want to track.</p>
      </div>

      <form onSubmit={search} className="rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_1px_0_rgb(255_255_255/0.03)_inset] transition-colors focus-within:border-[#3a3a42]">
        <div className="flex flex-col gap-1.5 md:flex-row">
          <label className="flex flex-1 items-center gap-3 px-3">
            <Search className="size-[18px] shrink-0 text-fg-3" />
            <input
              value={form.q}
              onChange={(e) => set('q', e.target.value)}
              placeholder="Job title, skill or company"
              className="h-12 w-full bg-transparent text-[17px] text-fg outline-none placeholder:text-fg-4"
              autoFocus
            />
          </label>
          <div className="flex items-center gap-1.5 md:border-l md:border-line md:pl-1.5">
            <label className="relative flex flex-1 items-center md:w-48 md:flex-none">
              <MapPin className="pointer-events-none absolute left-3 size-4 text-fg-3" />
              <select
                value={form.location}
                onChange={(e) => set('location', e.target.value)}
                className="h-12 w-full cursor-pointer appearance-none rounded-lg bg-transparent pr-3 pl-9 text-[15px] text-fg outline-none hover:bg-raised"
              >
                {LOCATIONS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="primary" size="lg" className="h-12 px-5" loading={state.status === 'loading'} disabled={!form.q.trim()}>
              Search
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Segmented size="sm" value={form.mode} onChange={(v) => set('mode', v)} options={MODES} />
        <Select className="h-7 w-auto text-xs" value={form.experience} onChange={(e) => set('experience', e.target.value)}>
          {EXPERIENCE.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select className="h-7 w-auto text-xs" value={form.datePosted} onChange={(e) => set('datePosted', e.target.value)}>
          {POSTED.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select className="h-7 w-auto text-xs" value={form.minSalary} onChange={(e) => set('minSalary', Number(e.target.value))}>
          {SALARY.map((v) => (
            <option key={v} value={v}>
              {v ? `RM ${v.toLocaleString()}+ /mo` : 'Any salary'}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-10">
        {((!configured && state.status !== 'done') || state.status === 'unconfigured') && <SetupNotice />}

        {configured && state.status === 'idle' && (
          <div>
            <Eyebrow className="mb-3">Suggested from your target roles</Eyebrow>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    set('q', s);
                    search(null, { q: s });
                  }}
                  className="group inline-flex h-8 items-center gap-2 rounded-md border border-line-strong px-3 text-[14px] text-fg-2 transition-colors hover:border-[#3a3a42] hover:text-fg"
                >
                  {s}
                  <ArrowRight className="size-3 text-fg-4 transition-transform group-hover:translate-x-0.5 group-hover:text-fg-2" />
                </button>
              ))}
            </div>
            <p className="mt-6 flex items-center gap-2 text-xs text-fg-4">
              Press <Kbd>↵</Kbd> to search. Saved roles go straight into Applications.
            </p>
          </div>
        )}

        {state.status === 'error' && <ErrorNote message={state.error} />}

        {state.status === 'loading' && <ResultsSkeleton />}

        {state.status === 'done' && (
          <>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <p className="text-[14px] text-fg-2">
                <span className="tabular font-mono text-fg">{shown.length}</span> results for “{state.query.q}” in {state.query.location}
              </p>
              {hiddenBySalary > 0 && <p className="text-xs text-fg-4">{hiddenBySalary} hidden below salary filter</p>}
            </div>
            {shown.length === 0 ? (
              <Panel>
                <Empty title="No results" description="Try a broader title, another location, or remove filters." />
              </Panel>
            ) : (
              <Panel className="divide-y divide-line overflow-hidden">
                {shown.map((job) => (
                  <Listing key={job.external_id} job={job} onSave={() => save(job)} saving={saving === job.external_id} />
                ))}
              </Panel>
            )}
          </>
        )}
      </div>
    </Page>
  );
}

function Listing({ job, onSave, saving }) {
  const [expanded, setExpanded] = useState(false);
  const meta = [job.location, job.work_mode, job.employment_type?.replace('FULLTIME', 'Full-time').replace('PARTTIME', 'Part-time').replace('CONTRACTOR', 'Contract').replace('INTERN', 'Internship')].filter(Boolean);

  return (
    <article className="group grid gap-4 p-4 transition-colors hover:bg-raised/30 sm:grid-cols-[auto_1fr_auto] sm:p-5">
      <CompanyMark name={job.company} logo={job.logo} size="lg" />
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[14px] text-fg-2">
          {job.company}
          {job.posted_at && <span className="font-mono text-[12px] text-fg-4">· {timeAgo(job.posted_at)}</span>}
        </div>
        <h3 className="mt-0.5 text-[16px] font-medium leading-snug text-fg">{job.title}</h3>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-3">
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
          {job.experience && <span>{job.experience}</span>}
          {job.salary && <span className="tabular font-mono text-fg-2">{job.salary}</span>}
        </div>
        {job.description && (
          <p className={cx('mt-2.5 max-w-[72ch] text-[14px] leading-relaxed text-fg-3', !expanded && 'line-clamp-2')}>{job.description}</p>
        )}
        {job.description?.length > 220 && (
          <button onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs text-fg-3 transition-colors hover:text-fg">
            {expanded ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 sm:flex-col sm:items-end sm:justify-between">
        <MatchRing score={null} size={40} />
        <div className="ml-auto flex gap-1.5 sm:ml-0">
          {job.url && (
            <a href={job.url} target="_blank" rel="noreferrer">
              <Button size="sm" variant="ghost" icon={ExternalLink}>
                View
              </Button>
            </a>
          )}
          {job.saved_id ? (
            <Link to={`/jobs/${job.saved_id}`}>
              <Button size="sm" icon={BookmarkCheck} className="text-success">
                Saved
              </Button>
            </Link>
          ) : (
            <Button size="sm" icon={Bookmark} onClick={onSave} loading={saving}>
              Save
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

function SetupNotice() {
  return (
    <Panel className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-warning" />
          <h3 className="text-[14px] font-medium text-fg">Connect a job source to search live listings</h3>
        </div>
        <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-fg-3">
          LinkedIn, JobStreet and Indeed don't offer public search APIs, and scraping them breaks their terms. JSearch aggregates Google for
          Jobs, which indexes those platforms, through a licensed API with a free tier.
        </p>
      </div>
      <ol className="divide-y divide-line text-[14px]">
        {[
          <>
            Create a free account at <span className="text-fg">rapidapi.com</span> and subscribe to <span className="text-fg">JSearch</span> (Basic plan).
          </>,
          <>
            Copy your API key into <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-fg">server/.env</code> as{' '}
            <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-fg">OPENWEBNINJA_API_KEY=…</code>
          </>,
          <>
            Restart the app with <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-fg">npm run dev</code>.
          </>,
        ].map((step, i) => (
          <li key={i} className="flex gap-4 px-5 py-3">
            <span className="tabular font-mono text-xs text-fg-4">0{i + 1}</span>
            <span className="text-fg-2">{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/40 px-5 py-3">
        <span className="text-xs text-fg-3">Until then, add postings you find manually.</span>
        <Link to="/jobs?add=1">
          <Button size="sm">Add a role manually</Button>
        </Link>
      </div>
    </Panel>
  );
}

function ResultsSkeleton() {
  return (
    <Panel className="divide-y divide-line">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex gap-4 p-5">
          <Skeleton className="size-10 rounded-md" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-72" />
            <Skeleton className="h-3 w-56" />
            <Skeleton className="h-3 w-full max-w-lg" />
          </div>
        </div>
      ))}
    </Panel>
  );
}

import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Briefcase, ChevronDown, ExternalLink, Plus, Search } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { api } from '../api/client.js';
import AddJobModal from '../components/AddJobModal.jsx';
import { Button, Card, EmptyState, ErrorNote, MatchBadge, PageHeader, Spinner, StatusBadge, inputClass } from '../components/ui.jsx';
import { MATCH_CATEGORIES, STATUSES, matchCategory } from '../lib/constants.js';

const COLUMNS = [
  { key: 'company', label: 'Company' },
  { key: 'title', label: 'Job Title' },
  { key: 'salary', label: 'Salary' },
  { key: 'location', label: 'Location' },
  { key: 'score', label: 'Match' },
  { key: 'status', label: 'Status' },
];

export default function Jobs() {
  const { data: jobs, error, loading, setData } = useApi('/jobs');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: 'created_at', dir: 'desc' });
  const [updateError, setUpdateError] = useState('');

  const statusFilter = params.get('status') || '';
  const matchFilter = params.get('match') || '';
  const showAdd = params.get('add') === '1';

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next, { replace: true });
  };

  const visible = useMemo(() => {
    if (!jobs) return [];
    const q = query.trim().toLowerCase();
    const filtered = jobs.filter((job) => {
      if (statusFilter && job.status !== statusFilter) return false;
      if (matchFilter === 'unscored' ? job.score != null : matchFilter && matchCategory(job.score)?.label !== matchFilter) return false;
      if (!q) return true;
      return [job.company, job.title, job.location, job.salary, job.notes].some((v) => v?.toLowerCase().includes(q));
    });
    const dir = sort.dir === 'asc' ? 1 : -1;
    return filtered.sort((a, b) => {
      let av = a[sort.key];
      let bv = b[sort.key];
      if (sort.key === 'status') {
        av = STATUSES.indexOf(av);
        bv = STATUSES.indexOf(bv);
      }
      if (av == null) return 1; // empty values always last
      if (bv == null) return -1;
      return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * dir;
    });
  }, [jobs, query, statusFilter, matchFilter, sort]);

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'score' ? 'desc' : 'asc' }));
  }

  async function changeStatus(job, status) {
    setUpdateError('');
    const previous = jobs;
    setData(jobs.map((j) => (j.id === job.id ? { ...j, status } : j))); // optimistic
    try {
      await api(`/jobs/${job.id}`, { method: 'PATCH', body: { status } });
    } catch (e) {
      setData(previous);
      setUpdateError(e.message);
    }
  }

  return (
    <>
      <PageHeader
        title="Job Tracker"
        subtitle={jobs ? `${visible.length} of ${jobs.length} jobs` : 'All the roles you are tracking'}
        actions={
          <Button icon={Plus} onClick={() => setParam('add', '1')}>
            Add job
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input className={`${inputClass} pl-9`} placeholder="Search company, title, location…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <select className={`${inputClass} md:w-44`} value={statusFilter} onChange={(e) => setParam('status', e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select className={`${inputClass} md:w-44`} value={matchFilter} onChange={(e) => setParam('match', e.target.value)}>
              <option value="">All match levels</option>
              {MATCH_CATEGORIES.map((c) => (
                <option key={c.label}>{c.label}</option>
              ))}
              <option value="unscored">Not scored</option>
            </select>
          </div>
        </div>

        <div className="p-4 empty:hidden">
          <ErrorNote message={error || updateError} />
        </div>

        {loading && !jobs ? (
          <div className="grid place-items-center py-20">
            <Spinner />
          </div>
        ) : jobs?.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="Your tracker is empty"
            text="Add a job you've found to start tracking it through the pipeline."
            action={
              <Button icon={Plus} onClick={() => setParam('add', '1')}>
                Add your first job
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted">No jobs match these filters.</p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    {COLUMNS.map((col) => (
                      <th key={col.key} className="px-4 py-3 font-medium">
                        <button onClick={() => toggleSort(col.key)} className="inline-flex items-center gap-1 hover:text-slate-200">
                          {col.label}
                          <SortIcon active={sort.key === col.key} dir={sort.dir} />
                        </button>
                      </th>
                    ))}
                    <th className="px-4 py-3 font-medium">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((job) => (
                    <tr key={job.id} onClick={() => navigate(`/jobs/${job.id}`)} className="cursor-pointer transition hover:bg-panel-2">
                      <td className="px-4 py-3 font-medium text-slate-100">{job.company}</td>
                      <td className="max-w-64 truncate px-4 py-3 text-slate-300">{job.title}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{job.salary || '—'}</td>
                      <td className="px-4 py-3 text-muted">
                        {job.location || '—'}
                        {job.work_mode && job.work_mode !== job.location && <span className="ml-1 text-xs text-slate-500">· {job.work_mode}</span>}
                      </td>
                      <td className="px-4 py-3">
                        <MatchBadge score={job.score} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <StatusSelect value={job.status} onChange={(s) => changeStatus(job, s)} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <JobLink url={job.url} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {visible.map((job) => (
                <li key={job.id} className="p-4">
                  <Link to={`/jobs/${job.id}`} className="block">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-100">{job.title}</div>
                        <div className="truncate text-sm text-muted">{job.company}</div>
                      </div>
                      <MatchBadge score={job.score} />
                    </div>
                    <div className="mt-2 text-xs text-muted">{[...new Set([job.location, job.work_mode, job.salary].filter(Boolean))].join(' · ') || 'No details'}</div>
                  </Link>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <StatusSelect value={job.status} onChange={(s) => changeStatus(job, s)} />
                    <JobLink url={job.url} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {showAdd && (
        <AddJobModal
          onClose={() => setParam('add', '')}
          onCreated={(job) => {
            setData((list) => [job, ...(list || [])]);
            setParam('add', '');
          }}
        />
      )}
    </>
  );
}

function SortIcon({ active, dir }) {
  if (!active) return <ArrowUpDown className="size-3 opacity-40" />;
  return dir === 'asc' ? <ArrowUp className="size-3 text-accent" /> : <ArrowDown className="size-3 text-accent" />;
}

export function StatusSelect({ value, onChange }) {
  return (
    <div className="relative inline-flex">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
        aria-label="Change status"
      >
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <span className="pointer-events-none flex items-center gap-1">
        <StatusBadge status={value} />
        <ChevronDown className="size-3 text-muted" />
      </span>
    </div>
  );
}

function JobLink({ url }) {
  if (!url) return <span className="text-muted">—</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
      Open <ExternalLink className="size-3" />
    </a>
  );
}

import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Kanban, ListFilter, Plus, Rows3, Search, Sparkles, X } from 'lucide-react';
import { aiErrorToast } from '../lib/aiErrors.js';
import { Page } from '../components/Layout.jsx';
import { Button, Empty, ErrorNote, Input, Segmented, Skeleton, Tooltip, cx } from '../components/ui.jsx';
import { StatusDot, StatusMenu } from '../components/Status.jsx';
import { MatchMeter, MatchRing } from '../components/Match.jsx';
import Menu from '../components/Menu.jsx';
import CompanyMark from '../components/CompanyMark.jsx';
import AddJobModal from '../components/AddJobModal.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import { MATCH_TIERS, STATUSES, matchTier, nextAction } from '../lib/constants.js';
import { formatDate } from '../lib/format.js';

const COLUMNS = [
  { key: 'company', label: 'Company', className: 'w-[22%]' },
  { key: 'title', label: 'Position' },
  { key: 'status', label: 'Status', className: 'w-40' },
  { key: 'applied_at', label: 'Applied', className: 'w-24' },
  { key: 'score', label: 'Match', className: 'w-28' },
  { key: 'next', label: 'Next action', className: 'w-44', sortable: false },
];

const TONE_TEXT = { warning: 'text-warning', success: 'text-success', muted: 'text-fg-4' };

export default function Jobs() {
  const { data: jobs, error, loading, setData, reload } = useApi('/jobs');
  const [scoring, setScoring] = useState(false);
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const [query, setQuery] = useState('');

  const view = params.get('view') === 'board' ? 'board' : 'table';
  const statusFilter = params.get('status') || '';
  const matchFilter = params.get('match') || '';
  const sortKey = params.get('sort') || 'created_at';
  const sortDir = params.get('dir') || (sortKey === 'score' ? 'desc' : sortKey === 'created_at' ? 'desc' : 'asc');

  const setParam = (updates) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(updates)) v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const visible = useMemo(() => {
    if (!jobs) return [];
    const q = query.trim().toLowerCase();
    const list = jobs.filter((job) => {
      if (statusFilter && view === 'table' && job.status !== statusFilter) return false;
      if (matchFilter === 'unscored' ? job.score != null : matchFilter && matchTier(job.score)?.label !== matchFilter) return false;
      return !q || [job.company, job.title, job.location, job.notes].some((v) => v?.toLowerCase().includes(q));
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    const value = (j) => (sortKey === 'status' ? STATUSES.indexOf(j.status) : j[sortKey]);
    return list.sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      if (av == null) return 1;
      if (bv == null) return -1;
      return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * dir;
    });
  }, [jobs, query, statusFilter, matchFilter, sortKey, sortDir, view]);

  function toggleSort(key) {
    if (sortKey === key) setParam({ sort: key, dir: sortDir === 'asc' ? 'desc' : 'asc' });
    else setParam({ sort: key, dir: key === 'score' || key === 'applied_at' ? 'desc' : 'asc' });
  }

  async function changeStatus(job, status, { undoable = true } = {}) {
    const from = job.status;
    const patch = (fields) => setData((list) => list.map((j) => (j.id === job.id ? { ...j, ...fields } : j)));
    patch({ status }); // optimistic
    try {
      patch(await api(`/jobs/${job.id}`, { method: 'PATCH', body: { status } }));
      if (undoable) {
        toast({
          title: `Moved to ${status}`,
          description: `${job.title} · ${job.company}`,
          action: { label: 'Undo', onClick: () => changeStatus({ ...job, status }, from, { undoable: false }) },
        });
      }
    } catch (e) {
      patch({ status: from });
      toast({ title: 'Could not update status', description: e.message, tone: 'error' });
    }
  }

  const filtersActive = statusFilter || matchFilter || query;
  const unscored = jobs?.filter((j) => j.score == null && (j.description || '').trim().length >= 80).length ?? 0;

  async function scoreUnscored() {
    setScoring(true);
    try {
      const { scored } = await api('/ai/match-unscored', { method: 'POST' });
      await reload();
      toast({ title: `Scored ${scored} role${scored === 1 ? '' : 's'}`, tone: 'success' });
    } catch (err) {
      await reload(); // keep any that finished before the error
      aiErrorToast(toast, err);
    } finally {
      setScoring(false);
    }
  }

  return (
    <Page
      title="Applications"
      width="max-w-[1400px]"
      actions={
        <>
          <Segmented
            size="sm"
            value={view}
            onChange={(v) => setParam({ view: v === 'board' ? 'board' : '' })}
            options={[
              { value: 'table', label: 'Table', icon: Rows3 },
              { value: 'board', label: 'Board', icon: Kanban },
            ]}
          />
          {unscored > 0 && (
            <Button size="sm" icon={Sparkles} loading={scoring} onClick={scoreUnscored}>
              <span className="hidden sm:inline">{scoring ? 'Scoring…' : `Score ${unscored}`}</span>
            </Button>
          )}
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setParam({ add: '1' })}>
            <span className="hidden sm:inline">Add role</span>
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-4" />
          <Input className="pl-8" placeholder="Search applications" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === 'table' && (
            <FilterMenu
              label="Status"
              value={statusFilter}
              onChange={(v) => setParam({ status: v })}
              options={STATUSES.map((s) => ({ value: s, label: s, icon: <StatusDot status={s} /> }))}
            />
          )}
          <FilterMenu
            label="Match"
            value={matchFilter}
            onChange={(v) => setParam({ match: v })}
            options={[...MATCH_TIERS.map((t) => ({ value: t.label, label: t.label, hint: `${t.min}+` })), { value: 'unscored', label: 'Not scored' }]}
          />
          {filtersActive && (
            <Button
              size="sm"
              variant="ghost"
              icon={X}
              onClick={() => {
                setQuery('');
                setParam({ status: '', match: '' });
              }}
            >
              Clear
            </Button>
          )}
        </div>
        {jobs && (
          <span className="tabular font-mono text-[11px] text-fg-4 sm:ml-auto">
            {visible.length} of {jobs.length}
          </span>
        )}
      </div>

      <ErrorNote message={error} className="mb-4" />

      {loading && !jobs ? (
        <TableSkeleton />
      ) : jobs?.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-strong">
          <Empty
            title="No applications yet"
            description="Save roles from Job Discovery or add one you found elsewhere. Each role moves through Discovered → Applied → Interview here."
            action={
              <div className="flex gap-2">
                <Button variant="primary" size="sm" icon={Plus} onClick={() => setParam({ add: '1' })}>
                  Add role
                </Button>
                <Link to="/discover">
                  <Button size="sm" icon={Search}>
                    Job Discovery
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      ) : view === 'board' ? (
        <Board jobs={visible} onMove={changeStatus} />
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-line">
          <Empty title="No matches" description="No applications match these filters." />
        </div>
      ) : (
        <Table jobs={visible} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} onStatus={changeStatus} />
      )}

      {params.get('add') === '1' && (
        <AddJobModal
          onClose={() => setParam({ add: '' })}
          onCreated={(job) => {
            setData((list) => [job, ...(list || [])]);
            setParam({ add: '' });
            toast({ title: 'Role added', description: `${job.title} · ${job.company}`, tone: 'success' });
          }}
        />
      )}
    </Page>
  );
}

function FilterMenu({ label, value, onChange, options }) {
  const current = options.find((o) => o.value === value);
  return (
    <Menu
      label={`Filter by ${label}`}
      items={[{ key: 'all', label: `All`, selected: !value, onSelect: () => onChange('') }, ...options.map((o) => ({ ...o, selected: o.value === value, onSelect: () => onChange(o.value) }))]}
      trigger={({ toggle, open, ...aria }) => (
        <button
          {...aria}
          onClick={toggle}
          className={cx(
            'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[13px] transition-colors',
            value ? 'border-accent/40 bg-accent/[0.08] text-fg' : 'border-line-strong text-fg-2 hover:border-[#36363d] hover:text-fg',
            open && 'border-[#36363d]',
          )}
        >
          <ListFilter className="size-3.5 text-fg-3" />
          {label}
          {current && <span className="text-fg-2">: {current.label}</span>}
        </button>
      )}
    />
  );
}

function Table({ jobs, sortKey, sortDir, onSort, onStatus }) {
  const navigate = useNavigate();
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      {/* Desktop */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full table-fixed text-left">
          <thead>
            <tr className="border-b border-line">
              {COLUMNS.map((col) => (
                <th key={col.key} className={cx('h-9 px-3 text-xs font-normal text-fg-3 first:pl-4', col.className)}>
                  {col.sortable === false ? (
                    col.label
                  ) : (
                    <button onClick={() => onSort(col.key)} className="inline-flex items-center gap-1 transition-colors hover:text-fg">
                      {col.label}
                      {sortKey === col.key && (sortDir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  )}
                </th>
              ))}
              <th className="w-12 pr-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {jobs.map((job) => {
              const next = nextAction(job);
              return (
                <tr
                  key={job.id}
                  tabIndex={0}
                  onClick={() => navigate(`/jobs/${job.id}`)}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && navigate(`/jobs/${job.id}`)}
                  className="group h-11 cursor-pointer transition-colors hover:bg-raised/50 focus-visible:bg-raised/50"
                >
                  <td className="px-3 pl-4">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CompanyMark name={job.company} size="sm" />
                      <span className="truncate text-[13px] font-medium text-fg">{job.company}</span>
                    </div>
                  </td>
                  <td className="px-3">
                    <div className="truncate text-[13px] text-fg-2">{job.title}</div>
                  </td>
                  <td className="px-3" onClick={(e) => e.stopPropagation()}>
                    <StatusMenu value={job.status} onChange={(s) => onStatus(job, s)} />
                  </td>
                  <td className="tabular px-3 font-mono text-xs text-fg-3">{job.applied_at ? formatDate(job.applied_at, { day: 'numeric', month: 'short' }) : '—'}</td>
                  <td className="px-3">
                    <MatchMeter score={job.score} />
                  </td>
                  <td className={cx('truncate px-3 text-xs', TONE_TEXT[next.tone] || 'text-fg-2')}>{next.label}</td>
                  <td className="pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                    {job.url && (
                      <Tooltip label="Open posting">
                        <a href={job.url} target="_blank" rel="noreferrer" className="inline-grid size-7 place-items-center rounded-md text-fg-4 opacity-0 transition hover:bg-raised hover:text-fg group-hover:opacity-100 focus:opacity-100">
                          <ExternalLink className="size-3.5" />
                        </a>
                      </Tooltip>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <ul className="divide-y divide-line md:hidden">
        {jobs.map((job) => {
          const next = nextAction(job);
          return (
            <li key={job.id} className="px-4 py-3">
              <Link to={`/jobs/${job.id}`} className="flex items-start gap-3">
                <CompanyMark name={job.company} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-fg">{job.title}</div>
                  <div className="truncate text-xs text-fg-3">{job.company}</div>
                </div>
                <MatchRing score={job.score} size={32} />
              </Link>
              <div className="mt-2 flex items-center justify-between gap-3 pl-11">
                <StatusMenu value={job.status} onChange={(s) => onStatus(job, s)} />
                <span className={cx('truncate text-xs', TONE_TEXT[next.tone] || 'text-fg-3')}>{next.label}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Board({ jobs, onMove }) {
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const columns = STATUSES.map((status) => ({ status, jobs: jobs.filter((j) => j.status === status) }));

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
      <div className="flex gap-3">
        {columns.map((col) => (
          <section
            key={col.status}
            onDragOver={(e) => {
              e.preventDefault();
              setOverCol(col.status);
            }}
            onDragLeave={() => setOverCol((c) => (c === col.status ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              const job = jobs.find((j) => j.id === dragId);
              if (job && job.status !== col.status) onMove(job, col.status);
              setDragId(null);
              setOverCol(null);
            }}
            className={cx(
              'flex w-[272px] shrink-0 flex-col rounded-lg border bg-surface/50 transition-colors',
              overCol === col.status ? 'border-accent/40 bg-accent/[0.04]' : 'border-line',
            )}
          >
            <header className="flex h-10 items-center gap-2 px-3">
              <StatusDot status={col.status} />
              <h3 className="text-[13px] font-medium text-fg">{col.status}</h3>
              <span className="tabular font-mono text-[11px] text-fg-4">{col.jobs.length}</span>
            </header>
            <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
              {col.jobs.map((job) => {
                const next = nextAction(job);
                return (
                  <Link
                    key={job.id}
                    to={`/jobs/${job.id}`}
                    draggable
                    onDragStart={() => setDragId(job.id)}
                    onDragEnd={() => setDragId(null)}
                    className={cx(
                      'block rounded-md border border-line-strong bg-surface p-3 transition-[border-color,opacity,transform] hover:border-[#3a3a42]',
                      dragId === job.id && 'opacity-40',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="line-clamp-2 text-[13px] font-medium leading-snug text-fg">{job.title}</div>
                        <div className="mt-0.5 truncate text-xs text-fg-3">{job.company}</div>
                      </div>
                      <MatchRing score={job.score} size={28} />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                      <span className={cx('truncate', TONE_TEXT[next.tone] || 'text-fg-3')}>{next.label}</span>
                      {job.created_at && <span className="tabular shrink-0 font-mono text-fg-4">{formatDate(job.created_at, { day: 'numeric', month: 'short' })}</span>}
                    </div>
                  </Link>
                );
              })}
              {col.jobs.length === 0 && <div className="grid flex-1 place-items-center rounded-md border border-dashed border-line py-6 text-[11px] text-fg-4">Drop here</div>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="h-9 border-b border-line" />
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex h-11 items-center gap-4 border-b border-line px-4 last:border-0">
          <Skeleton className="size-6" />
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

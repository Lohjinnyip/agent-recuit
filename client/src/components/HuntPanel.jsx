import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Loader2, Radar } from 'lucide-react';
import { Button, Panel, cx } from './ui.jsx';
import { MatchRing } from './Match.jsx';
import UsageLimits from './UsageLimits.jsx';
import { useToast } from './Toast.jsx';
import { api } from '../api/client.js';
import { timeAgo } from '../lib/format.js';

const POLL_MS = 2500;

// One-click hunt: the server searches, screens, saves and scores; this panel shows progress
// and the roles the latest run added to Applications.
export default function HuntPanel() {
  const toast = useToast();
  const [state, setState] = useState(null);
  const [starting, setStarting] = useState(false);
  const wasRunning = useRef(false);

  async function load() {
    const next = await api('/hunt');
    setState(next);
    if (wasRunning.current && !next.running) {
      const r = next.run;
      if (r?.status === 'done') {
        toast({
          title: r.added ? `Hunt found ${r.added} new role${r.added === 1 ? '' : 's'}` : 'Hunt finished: nothing new',
          description: r.added ? `${r.scored} scored with AI. They're in Applications.` : 'Every match was already tracked or screened out.',
          tone: 'success',
        });
      } else if (r?.status === 'failed') {
        toast({ title: 'Hunt failed', description: r.error, tone: 'error' });
      }
    }
    wasRunning.current = next.running;
    return next;
  }

  useEffect(() => {
    load().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while a hunt is running.
  useEffect(() => {
    if (!state?.running) return;
    const t = setInterval(() => load().catch(() => {}), POLL_MS);
    return () => clearInterval(t);
  }, [state?.running]); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    setStarting(true);
    try {
      await api('/hunt', { method: 'POST' });
      wasRunning.current = true;
      await load();
    } catch (err) {
      toast({ title: 'Could not start hunt', description: err.message, tone: 'error' });
    } finally {
      setStarting(false);
    }
  }

  const run = state?.run;
  const running = state?.running;
  const reasons = run?.reasons ? Object.entries(run.reasons) : [];

  return (
    <Panel className="relative mb-10 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-accent/[0.07] blur-3xl" />

      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span className={cx('grid size-11 shrink-0 place-items-center rounded-xl border', running ? 'border-accent/40 bg-accent/10 text-accent-fg' : 'border-line-strong bg-raised text-fg-2')}>
            <Radar className={cx('size-5', running && 'animate-pulse')} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-fg">Auto hunt</h2>
            <p className="mt-1 max-w-lg text-[14px] leading-relaxed text-fg-3">
              Searches for junior video editor, content creator and motion roles in KL / Selangor, skips anything too senior, off-track or already tracked, then
              scores the best few with AI and adds them to Applications.
            </p>
            {state?.source && (
              <p className="mt-2 text-xs text-fg-4">
                Source: <span className="text-fg-3">{state.source.label}</span>
                {state.daily && <> · runs automatically once a day</>}
              </p>
            )}
          </div>
        </div>

        <Button variant="primary" size="lg" className="h-11 px-5 sm:shrink-0" icon={running ? undefined : Radar} loading={starting} disabled={running || !state?.source} onClick={start}>
          {running ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Hunting…
            </>
          ) : (
            'Hunt now'
          )}
        </Button>
      </div>

      <UsageLimits usage={state?.usage} engine={state?.source?.engine} />

      {running && run && (
        <div className="relative border-t border-line px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between text-[14px]">
            <span className="text-fg-2">{run.stage || 'Working'}…</span>
            <span className="text-xs text-fg-4">Usually 1–3 minutes</span>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-raised">
            <div className="hunt-progress h-full w-1/3 rounded-full bg-accent" />
          </div>
        </div>
      )}

      {!running && run && (
        <div className="relative border-t border-line">
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {[
              ['Found', run.found],
              ['Screened out', run.screened_out],
              ['Already tracked', run.duplicates],
              ['Added', run.added],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface px-5 py-3.5">
                <div className="text-xs text-fg-3">{label}</div>
                <div className="tabular mt-0.5 text-xl font-medium text-fg">{value}</div>
              </div>
            ))}
          </div>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-4">
              <span>
                Last run {timeAgo(run.started_at)} · {run.trigger === 'daily' ? 'automatic' : 'manual'}
                {run.status === 'failed' && <span className="text-danger"> · failed</span>}
              </span>
              {reasons.length > 0 && <span>Skipped: {reasons.map(([r, n]) => `${n} ${r.toLowerCase()}`).join(', ')}</span>}
            </div>
            {run.status === 'failed' && <p className="mt-2 text-[14px] text-[#e48b85]">{run.error}</p>}
            {run.status === 'done' && run.error && <p className="mt-2 text-[14px] leading-relaxed text-warning">{run.error}</p>}

            {state.added.length > 0 && (
              <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                {state.added.map((job) => (
                  <li key={job.id}>
                    <Link to={`/jobs/${job.id}`} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-raised/40">
                      <MatchRing score={job.score} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium text-fg">{job.title}</div>
                        <div className="truncate text-xs text-fg-3">
                          {job.company}
                          {job.location && ` · ${job.location}`}
                        </div>
                      </div>
                      <ArrowUpRight className="size-4 shrink-0 text-fg-4" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

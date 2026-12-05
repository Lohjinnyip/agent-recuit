import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, Download, FileText, Lock, Minus, Trash2 } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, ErrorNote, Eyebrow, IconButton, Panel, PanelHeader, Skeleton, cx } from '../components/ui.jsx';
import ResumeDocument from '../components/ResumeDocument.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import { formatDate, timeAgo } from '../lib/format.js';

const CORE_KEYWORDS = ['Video Editing', 'Premiere Pro', 'After Effects', 'Motion Graphics'];

// Deterministic checks on the master profile: formatting/readiness, not a job-specific match.
function atsChecks(p) {
  const skillText = Object.values(p.skills).flat().join(' ').toLowerCase();
  const words = p.summary?.split(/\s+/).filter(Boolean).length ?? 0;
  const liveProjects = p.projects.filter((x) => x.live && x.url).length;
  const missing = CORE_KEYWORDS.filter((k) => !skillText.includes(k.toLowerCase()));
  return [
    { pass: true, label: 'Single-column, text-based layout', detail: 'No tables, columns or graphics for parsers to trip on.' },
    { pass: !!(p.email && p.phone), label: 'Email and phone present' },
    { pass: !!p.location, label: 'Location included', detail: 'Malaysian recruiters filter by city.' },
    { pass: !!(p.links?.portfolio || p.links?.github), label: 'Portfolio / showreel linked' },
    { pass: words >= 30 && words <= 80, label: 'Summary is 30–80 words', detail: `Currently ${words} words.` },
    { pass: missing.length === 0, label: 'Core video keywords listed', detail: missing.length ? `Missing: ${missing.join(', ')}` : CORE_KEYWORDS.join(', ') },
    { pass: liveProjects >= 3, label: 'At least 3 portfolio pieces linked', detail: `${liveProjects} with links.` },
    { pass: p.experience.every((e) => e.start && e.end), label: 'Every role is dated' },
    { pass: p.education.length > 0, label: 'Education listed' },
  ];
}

export default function ResumeStudio() {
  const [params] = useSearchParams();
  const docId = params.get('doc');
  const { data: profile } = useApi('/profile');
  const { data: versions, reload: reloadVersions } = useApi('/profile/versions');

  return (
    <Page
      title="Resume Studio"
      width="max-w-[1400px]"
      actions={
        <a href={docId ? `/api/documents/${docId}/pdf` : '/api/profile/pdf'} target="_blank" rel="noreferrer">
          <Button size="sm" variant="primary" icon={Download}>
            Export PDF
          </Button>
        </a>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <Versions profile={profile} versions={versions} activeId={docId} />
        {docId ? <Tailored key={docId} id={docId} onDeleted={reloadVersions} /> : <Original profile={profile} />}
      </div>
    </Page>
  );
}

function Versions({ profile, versions, activeId }) {
  return (
    <aside className="space-y-5">
      <div>
        <Eyebrow className="mb-2">Original</Eyebrow>
        <Link
          to="/resume"
          className={cx(
            'block rounded-md border p-3 transition-colors',
            !activeId ? 'border-accent/30 bg-accent/[0.06]' : 'border-line hover:border-line-strong hover:bg-raised/40',
          )}
        >
          <div className="flex items-center gap-2 text-[14px] font-medium text-fg">
            <FileText className={cx('size-3.5', !activeId ? 'text-accent-fg' : 'text-fg-3')} />
            Original resume
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-fg-3">
            <Lock className="size-3" /> Master profile · read-only
          </div>
          {profile?._updatedAt && <div className="mt-1 text-xs text-fg-4">Edited {timeAgo(profile._updatedAt)}</div>}
        </Link>
      </div>
      <div>
        <Eyebrow className="mb-2">Tailored · {versions?.length ?? 0}</Eyebrow>
        {versions?.length ? (
          <ul className="space-y-0.5">
            {versions.map((v) => (
              <li key={v.id}>
                <Link
                  to={`/resume?doc=${v.id}`}
                  className={cx(
                    'flex items-center justify-between gap-3 rounded-md px-3 py-2 transition-colors',
                    String(v.id) === activeId ? 'bg-raised' : 'hover:bg-raised/50',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] text-fg">{v.company}</span>
                    <span className="block truncate text-xs text-fg-3">
                      {v.title} · {formatDate(v.created_at, { day: 'numeric', month: 'short' })}
                    </span>
                  </span>
                  {v.ats_score != null && <span className="tabular shrink-0 font-mono text-[12px] text-fg-3">{v.ats_score}%</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs leading-relaxed text-fg-3">
            None yet. Open a role in Applications and choose <span className="text-fg-2">Tailor resume</span>. Each version only rewords what is in
            your original.
          </p>
        )}
      </div>
    </aside>
  );
}

function Paper({ children }) {
  return <div className="min-w-0 rounded-lg border border-line bg-[#0d0d0f] p-3 sm:p-8">{children}</div>;
}

function Original({ profile }) {
  const checks = profile ? atsChecks(profile) : [];
  const passed = checks.filter((c) => c.pass).length;
  return (
    <>
      <Paper>{profile ? <ResumeDocument profile={profile} /> : <Skeleton className="mx-auto aspect-[1/1.414] w-full max-w-[794px]" />}</Paper>
      <aside className="space-y-4">
        <Panel>
          <PanelHeader title="ATS readiness" description="Formatting and content checks" />
          <Score value={passed} of={checks.length || 9} bars={checks.map((c) => c.pass)} />
          <ul className="space-y-3 p-4">
            {checks.map((c) => (
              <CheckRow key={c.label} pass={c.pass} label={c.label} detail={c.detail} />
            ))}
          </ul>
        </Panel>
        <p className="px-1 text-xs leading-relaxed text-fg-4">
          A job-specific ATS score appears on each tailored version: the share of that posting's keywords your resume actually contains.
        </p>
      </aside>
    </>
  );
}

function Tailored({ id, onDeleted }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: doc, error } = useApi(`/documents/${id}`);

  async function remove() {
    await api(`/documents/${id}`, { method: 'DELETE' });
    await onDeleted();
    toast({ title: 'Version deleted' });
    navigate('/resume');
  }

  if (error)
    return (
      <div className="xl:col-span-2">
        <ErrorNote message={error} />
      </div>
    );

  return (
    <>
      <Paper>{doc ? <ResumeDocument profile={doc.resume} /> : <Skeleton className="mx-auto aspect-[1/1.414] w-full max-w-[794px]" />}</Paper>
      <aside className="space-y-4">
        {doc && (
          <>
            <Panel>
              <PanelHeader
                title={doc.job.company}
                description={`${doc.job.title} · ${timeAgo(doc.created_at)}`}
                action={<IconButton icon={Trash2} label="Delete version" onClick={remove} className="hover:text-danger" />}
              />
              <div className="px-4 pt-4">
                <div className="text-xs text-fg-3">ATS keyword match</div>
              </div>
              <Score value={`${doc.ats.score}%`} sub={`original ${doc.ats.original_score}%`} bars={[...doc.ats.matched.map(() => true), ...doc.ats.missing.map(() => false)]} />
              <div className="space-y-3 p-4 pt-1">
                <Keywords title="In your resume" items={doc.ats.matched} tone="text-fg-2 border-line-strong" />
                <Keywords title="Missing — only add if genuinely true" items={doc.ats.missing} tone="text-fg-3 border-dashed border-line-strong" />
              </div>
              <div className="border-t border-line px-4 py-3">
                <Link to={`/jobs/${doc.job_id}`} className="text-xs text-fg-3 transition-colors hover:text-fg">
                  Open the role →
                </Link>
              </div>
            </Panel>

            {doc.warnings.length > 0 && (
              <Panel className="border-warning/25">
                <PanelHeader title="Review before sending" description="Caught by the no-fabrication check" />
                <ul className="space-y-2.5 p-4">
                  {doc.warnings.map((w) => (
                    <li key={w} className="flex gap-2.5 text-[14px] leading-relaxed text-fg-2">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                      {w}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {doc.changes.length > 0 && (
              <Panel>
                <PanelHeader title="What changed" />
                <ul className="space-y-2 p-4">
                  {doc.changes.map((c) => (
                    <li key={c} className="flex gap-2.5 text-xs leading-relaxed text-fg-3">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-4" />
                      {c}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}
      </aside>
    </>
  );
}

function Score({ value, of, sub, bars }) {
  return (
    <div className="px-4 pt-3">
      <div className="flex items-baseline gap-1.5">
        <span className="tabular text-[32px] font-medium leading-none tracking-[-0.03em] text-fg">{value}</span>
        {of != null && <span className="tabular font-mono text-sm text-fg-3">/ {of}</span>}
        {sub && <span className="ml-1 font-mono text-[12px] text-fg-4">{sub}</span>}
      </div>
      <div className="mt-3 flex gap-0.5">
        {bars.map((pass, i) => (
          <span key={i} className={cx('h-1 flex-1 rounded-full', pass ? 'bg-success' : 'bg-line-strong')} />
        ))}
      </div>
    </div>
  );
}

function CheckRow({ pass, label, detail }) {
  return (
    <li className="flex gap-2.5">
      <span className={cx('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full', pass ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning')}>
        {pass ? <Check className="size-2.5" strokeWidth={3} /> : <Minus className="size-2.5" strokeWidth={3} />}
      </span>
      <div className="min-w-0">
        <div className="text-[14px] text-fg-2">{label}</div>
        {detail && <div className="text-xs text-fg-4">{detail}</div>}
      </div>
    </li>
  );
}

function Keywords({ title, items, tone }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="mb-1.5 text-xs text-fg-3">{title}</div>
      <div className="flex flex-wrap gap-1">
        {items.map((k) => (
          <span key={k} className={cx('rounded border px-1.5 py-0.5 text-[12px]', tone)}>
            {k}
          </span>
        ))}
      </div>
    </div>
  );
}

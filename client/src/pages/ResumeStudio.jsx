import { Link } from 'react-router-dom';
import { Check, Download, FileText, Lock, Minus } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, Empty, Eyebrow, Panel, PanelHeader, Skeleton, cx } from '../components/ui.jsx';
import ResumeDocument from '../components/ResumeDocument.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDate, timeAgo } from '../lib/format.js';

const CORE_KEYWORDS = ['React', 'JavaScript', 'HTML', 'CSS'];

// Deterministic checks on the master profile. This is a formatting/readiness check,
// not a job-specific ATS match - that comes from tailoring against a posting.
function atsChecks(p) {
  const skillText = Object.values(p.skills).flat().join(' ').toLowerCase();
  const words = p.summary?.split(/\s+/).filter(Boolean).length ?? 0;
  const liveProjects = p.projects.filter((x) => x.live && x.url).length;
  const missing = CORE_KEYWORDS.filter((k) => !skillText.includes(k.toLowerCase()));
  return [
    { pass: true, label: 'Single-column, text-based layout', detail: 'No tables, columns or graphics for parsers to trip on.' },
    { pass: !!(p.email && p.phone), label: 'Email and phone present' },
    { pass: !!p.location, label: 'Location included', detail: 'Malaysian recruiters filter by city.' },
    { pass: !!(p.links?.portfolio || p.links?.github), label: 'Portfolio or GitHub linked' },
    { pass: words >= 30 && words <= 80, label: 'Summary is 30–80 words', detail: `Currently ${words} words.` },
    { pass: missing.length === 0, label: 'Core frontend keywords listed', detail: missing.length ? `Missing: ${missing.join(', ')}` : CORE_KEYWORDS.join(', ') },
    { pass: liveProjects >= 3, label: 'At least 3 live projects', detail: `${liveProjects} with live links.` },
    { pass: p.experience.every((e) => e.start && e.end), label: 'Every role is dated' },
    { pass: p.education.length > 0, label: 'Education listed' },
  ];
}

export default function ResumeStudio() {
  const { data: profile } = useApi('/profile');
  const { data: versions } = useApi('/profile/versions');

  const checks = profile ? atsChecks(profile) : [];
  const passed = checks.filter((c) => c.pass).length;

  return (
    <Page
      title="Resume Studio"
      width="max-w-[1400px]"
      actions={
        <Button size="sm" variant="primary" icon={Download} onClick={() => window.print()} disabled={!profile}>
          Export PDF
        </Button>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        {/* Versions */}
        <aside className="space-y-5">
          <div>
            <Eyebrow className="mb-2">Versions</Eyebrow>
            <div className="rounded-md border border-accent/30 bg-accent/[0.06] p-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-fg">
                <FileText className="size-3.5 text-accent-fg" />
                Original resume
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-fg-3">
                <Lock className="size-3" /> Master profile · read-only
              </div>
              {profile?._updatedAt && <div className="mt-1 text-xs text-fg-4">Edited {timeAgo(profile._updatedAt)}</div>}
            </div>
          </div>
          <div>
            <Eyebrow className="mb-2">Tailored</Eyebrow>
            {versions?.length ? (
              <ul className="space-y-1">
                {versions.map((v) => (
                  <li key={v.id}>
                    <Link to={`/jobs/${v.job_id}`} className="block rounded-md px-3 py-2 transition-colors hover:bg-raised">
                      <div className="truncate text-[13px] text-fg">{v.company}</div>
                      <div className="truncate text-xs text-fg-3">
                        {v.title} · {formatDate(v.created_at, { day: 'numeric', month: 'short' })}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-relaxed text-fg-3">
                No tailored versions yet. Each one will be generated from this original for a specific role, keeping every claim true to your
                profile.
              </p>
            )}
          </div>
        </aside>

        {/* Document */}
        <div className="min-w-0 rounded-lg border border-line bg-[#0d0d0f] p-3 sm:p-8">
          {profile ? <ResumeDocument profile={profile} /> : <Skeleton className="mx-auto aspect-[1/1.414] w-full max-w-[794px]" />}
        </div>

        {/* ATS */}
        <aside className="space-y-4">
          <Panel>
            <PanelHeader title="ATS readiness" description="Formatting and content checks" />
            <div className="px-4 pt-4">
              <div className="flex items-baseline gap-1.5">
                <span className="tabular text-[32px] font-medium leading-none tracking-[-0.03em] text-fg">{passed}</span>
                <span className="tabular font-mono text-sm text-fg-3">/ {checks.length || 9}</span>
              </div>
              <div className="mt-3 flex gap-0.5">
                {checks.map((c, i) => (
                  <span key={i} className={cx('h-1 flex-1 rounded-full', c.pass ? 'bg-success' : 'bg-line-strong')} />
                ))}
              </div>
            </div>
            <ul className="space-y-3 p-4">
              {checks.map((c) => (
                <li key={c.label} className="flex gap-2.5">
                  <span
                    className={cx(
                      'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full',
                      c.pass ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning',
                    )}
                  >
                    {c.pass ? <Check className="size-2.5" strokeWidth={3} /> : <Minus className="size-2.5" strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] text-fg-2">{c.label}</div>
                    {c.detail && <div className="text-xs text-fg-4">{c.detail}</div>}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <Empty
              title="Job-specific ATS score"
              description="When you tailor this resume for a role, the AI compares it with that posting's keywords and scores the fit. That arrives with the AI stage."
            />
          </Panel>
        </aside>
      </div>
    </Page>
  );
}

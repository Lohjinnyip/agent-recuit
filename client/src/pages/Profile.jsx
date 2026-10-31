import { ExternalLink, GraduationCap, Languages, Lock, Mail, MapPin, Phone } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { Card, CardHeader, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx';

const SKILL_GROUPS = {
  aiAssistedDevelopment: 'AI-assisted development',
  builtWith: 'Built with',
  designAnd3D: 'Design & 3D',
  tools: 'Tools',
};

const formatMonth = (value) =>
  /^\d{4}-\d{2}$/.test(value) ? new Date(`${value}-01`).toLocaleDateString('en-MY', { month: 'short', year: 'numeric' }) : value;

export default function Profile() {
  const { data: p, error } = useApi('/profile');

  if (error) return <ErrorNote message={error} />;
  if (!p)
    return (
      <div className="grid place-items-center py-24">
        <Spinner />
      </div>
    );

  return (
    <>
      <PageHeader title="My Profile" subtitle="Your master resume — the only source the AI is allowed to draw from." />

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 text-sm text-slate-300">
        <Lock className="mt-0.5 size-4 shrink-0 text-accent" />
        <p>
          Read-only. Tailored resumes are generated as separate copies and never change this profile. To correct anything, edit{' '}
          <code className="rounded bg-panel-2 px-1.5 py-0.5 text-xs">server/data/profile.json</code> and refresh.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-white">{p.name}</h2>
            <p className="text-sm text-accent">{p.headline}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{p.location}</span>
              <span className="inline-flex items-center gap-1.5"><Mail className="size-4" />{p.email}</span>
              <span className="inline-flex items-center gap-1.5"><Phone className="size-4" />{p.phone}</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">{p.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(p.links).map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-line bg-panel-2 px-2.5 py-1 text-xs capitalize text-slate-300 hover:border-accent/40 hover:text-white">
                  {name} <ExternalLink className="size-3" />
                </a>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Projects" subtitle={`${p.projects.length} projects — used as evidence in tailored resumes`} />
            <div className="grid gap-px bg-line sm:grid-cols-2">
              {p.projects.map((proj) => (
                <a key={proj.name} href={proj.url} target="_blank" rel="noreferrer" className="group bg-panel p-5 transition hover:bg-panel-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-slate-100 group-hover:text-white">{proj.name}</h3>
                    <ExternalLink className="size-3.5 shrink-0 text-muted group-hover:text-accent" />
                  </div>
                  <p className="mt-0.5 text-xs text-accent">{proj.type}</p>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{proj.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {proj.tech.map((t) => (
                      <span key={t} className="rounded bg-panel-2 px-1.5 py-0.5 text-[11px] text-slate-400 ring-1 ring-line">{t}</span>
                    ))}
                  </div>
                </a>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Experience" />
            <ol className="divide-y divide-line">
              {p.experience.map((job) => (
                <li key={`${job.company}-${job.start}`} className="p-5">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row">
                    <div>
                      <h3 className="text-sm font-medium text-slate-100">{job.role}</h3>
                      <p className="text-sm text-muted">{job.company}</p>
                    </div>
                    <span className="text-xs text-muted">{formatMonth(job.start)} – {formatMonth(job.end)}</span>
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-400">
                    {job.bullets.map((b) => <li key={b}>{b}</li>)}
                  </ul>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Skills" subtitle="Worded honestly to match interview reality" />
            <div className="space-y-4 p-5">
              {Object.entries(p.skills).map(([group, items]) => (
                <div key={group}>
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{SKILL_GROUPS[group] || group}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((s) => (
                      <span key={s} className="rounded-md bg-panel-2 px-2 py-1 text-xs text-slate-300 ring-1 ring-line">{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Target roles" />
            <div className="space-y-4 p-5 text-sm">
              {Object.entries(p.careerNotes.targetRoles).map(([tier, roles]) => (
                <div key={tier}>
                  <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                    {{ primary: 'Primary', secondary: 'Secondary', lowPriorityForNow: 'Low priority for now' }[tier] || tier}
                  </h3>
                  <ul className="space-y-1 text-slate-300">
                    {roles.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Education & languages" />
            <div className="space-y-4 p-5 text-sm">
              {p.education.map((e) => (
                <div key={e.degree} className="flex gap-3">
                  <GraduationCap className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div>
                    <div className="text-slate-200">{e.degree}</div>
                    <div className="text-xs text-muted">{e.school} · {formatMonth(e.end)}</div>
                  </div>
                </div>
              ))}
              <div className="flex gap-3">
                <Languages className="mt-0.5 size-4 shrink-0 text-accent" />
                <div className="text-slate-300">{p.languages.join(', ')}</div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

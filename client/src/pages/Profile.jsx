import { Link } from 'react-router-dom';
import { ArrowUpRight, Lock } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, ErrorNote, Eyebrow, Skeleton } from '../components/ui.jsx';
import { useApi } from '../hooks/useApi.js';
import { initials, timeAgo } from '../lib/format.js';

const SKILL_GROUPS = {
  videoAndMotion: 'Video & motion',
  aiTools: 'AI visual tools',
  designAnd3D: 'Design, photo & 3D',
  webAndVibeCoding: 'AI-assisted web',
  tools: 'Software',
};
const ROLE_TIERS = { primary: 'Primary', secondary: 'Secondary', lowPriorityForNow: 'Not yet' };

const month = (v) => (/^\d{4}-\d{2}$/.test(v) ? new Date(`${v}-01`).toLocaleDateString('en-MY', { month: 'short', year: 'numeric' }) : v);
const host = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

export default function Profile() {
  const { data: p, error } = useApi('/profile');

  return (
    <Page
      title="My Profile"
      width="max-w-[960px]"
      actions={
        <Link to="/resume">
          <Button size="sm">View as resume</Button>
        </Link>
      }
    >
      <ErrorNote message={error} />
      {!p ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : (
        <>
          <header className="flex flex-col gap-6 pb-8 sm:flex-row sm:items-center">
            <span className="grid size-16 shrink-0 place-items-center rounded-full border border-line-strong bg-raised text-lg font-medium text-fg-2">
              {initials(p.name)}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[30px] font-semibold tracking-[-0.02em] text-fg">{p.name}</h2>
              <p className="text-[15px] text-fg-2">{p.headline}</p>
              <p className="mt-1.5 text-[14px] text-fg-3">{[p.location, p.email, p.phone].join('  ·  ')}</p>
            </div>
          </header>

          <div className="mb-2 flex items-start gap-2.5 rounded-md border border-line bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-fg-3">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Read-only source of truth{p._updatedAt && <> · edited {timeAgo(p._updatedAt)}</>}. The AI may only reword what is here. Edit{' '}
              <code className="font-mono text-fg-2">server/data/profile.json</code> to change it.
            </span>
          </div>

          <Section title="Summary">
            <p className="max-w-[68ch] text-[15px] leading-[1.7] text-fg-2">{p.summary}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {Object.entries(p.links).map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 text-[14px] text-fg-2 transition-colors hover:text-fg">
                  {host(url)}
                  <ArrowUpRight className="size-3 text-fg-4 transition-colors group-hover:text-fg-2" />
                </a>
              ))}
            </div>
          </Section>

          <Section title="Skills" description="Worded to match what you can show in an interview.">
            <dl className="space-y-4">
              {Object.entries(p.skills).map(([group, items]) => (
                <div key={group} className="grid gap-1.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                  <dt className="text-[14px] text-fg-3">{SKILL_GROUPS[group] || group}</dt>
                  <dd className="text-[14px] leading-relaxed text-fg-2">{items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Projects" description={`${p.projects.length} projects used as evidence.`}>
            <ul className="divide-y divide-line border-y border-line">
              {p.projects.map((proj) => (
                <li key={proj.name}>
                  <a href={proj.url} target="_blank" rel="noreferrer" className="group grid gap-1 py-3.5 sm:grid-cols-[1fr_auto] sm:gap-6">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-medium text-fg">{proj.name}</span>
                        <span className="text-xs text-fg-4">{proj.type}</span>
                      </div>
                      <p className="mt-1 max-w-[64ch] text-[14px] leading-relaxed text-fg-3">{proj.description}</p>
                      <p className="mt-1.5 font-mono text-[12px] text-fg-4">{proj.tech.join(' · ')}</p>
                    </div>
                    <span className="inline-flex items-start gap-1 text-xs text-fg-3 transition-colors group-hover:text-fg">
                      {host(proj.url).split('/')[0]}
                      <ArrowUpRight className="size-3" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Experience">
            <ol className="space-y-5">
              {p.experience.map((job) => (
                <li key={`${job.company}-${job.start}`} className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-6">
                  <div>
                    <div className="text-[14px] text-fg">
                      <span className="font-medium">{job.role}</span> <span className="text-fg-3">· {job.company}</span>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[14px] leading-relaxed text-fg-3">
                      {job.bullets.map((b) => (
                        <li key={b} className="flex gap-2">
                          <span className="mt-2 size-1 shrink-0 rounded-full bg-fg-4" />
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <span className="tabular font-mono text-[12px] text-fg-4 sm:text-right">
                    {month(job.start)} – {month(job.end)}
                  </span>
                </li>
              ))}
            </ol>
          </Section>

          <Section title="Target roles">
            <dl className="space-y-4">
              {Object.entries(p.careerNotes.targetRoles).map(([tier, roles]) => (
                <div key={tier} className="grid gap-1.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                  <dt className="text-[14px] text-fg-3">{ROLE_TIERS[tier] || tier}</dt>
                  <dd className="text-[14px] leading-relaxed text-fg-2">{roles.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Education & languages">
            <ul className="space-y-2 text-[14px]">
              {p.education.map((e) => (
                <li key={e.degree} className="flex justify-between gap-6">
                  <span className="text-fg-2">
                    {e.degree} <span className="text-fg-3">· {e.school}</span>
                  </span>
                  <span className="tabular font-mono text-[12px] text-fg-4">{month(e.end)}</span>
                </li>
              ))}
              <li className="pt-2 text-fg-2">{p.languages.join(', ')}</li>
            </ul>
          </Section>
        </>
      )}
    </Page>
  );
}

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-t border-line py-8 first-of-type:border-t-0 md:grid-cols-[200px_1fr] md:gap-10">
      <div>
        <Eyebrow>{title}</Eyebrow>
        {description && <p className="mt-2 text-xs leading-relaxed text-fg-4">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

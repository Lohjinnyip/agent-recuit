// ATS-friendly, single-column resume rendered from the master profile.
// Plain text structure, standard headings, no tables or graphics - parsers read it top to bottom.

const month = (v) => (/^\d{4}-\d{2}$/.test(v) ? new Date(`${v}-01`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : v);

const SKILL_LABELS = {
  videoAndMotion: 'Video & motion',
  aiTools: 'AI visual tools',
  designAnd3D: 'Design, photo & 3D',
  webAndVibeCoding: 'AI-assisted web',
  tools: 'Software',
};

export default function ResumeDocument({ profile: p }) {
  const links = Object.values(p.links || {}).map((u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''));

  return (
    <article className="print-doc mx-auto w-full max-w-[794px] bg-white px-[7%] py-[6%] font-sans text-[#111] shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_24px_60px_-12px_rgb(0_0_0/0.6)] sm:rounded-sm">
      <header>
        <h1 className="text-[26px] font-semibold tracking-[-0.01em]">{p.name}</h1>
        <p className="mt-0.5 text-[13px] text-[#444]">{p.headline}</p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-[#444]">
          {[p.location, p.email, p.phone, ...links].join('  |  ')}
        </p>
      </header>

      <Section title="Summary">
        <p>{p.summary}</p>
      </Section>

      <Section title="Skills">
        <ul className="space-y-1">
          {Object.entries(p.skills).map(([group, items]) => (
            <li key={group}>
              <span className="font-semibold">{SKILL_LABELS[group] || group}:</span> {items.join(', ')}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Selected Projects">
        <div className="space-y-2.5">
          {p.projects.map((proj) => (
            <div key={proj.name}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{proj.name}</span>
                <span className="shrink-0 text-[11px] text-[#555]">{proj.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
              </div>
              <p>{proj.description}</p>
              <p className="text-[11px] text-[#555]">{proj.tech.join(' · ')}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Experience">
        <div className="space-y-2.5">
          {p.experience.map((job) => (
            <div key={`${job.company}-${job.start}`}>
              <div className="flex items-baseline justify-between gap-4">
                <span>
                  <span className="font-semibold">{job.role}</span>, {job.company}
                </span>
                <span className="shrink-0 text-[11px] text-[#555]">
                  {month(job.start)} – {month(job.end)}
                </span>
              </div>
              <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                {job.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Education">
        {p.education.map((e) => (
          <div key={e.degree} className="flex items-baseline justify-between gap-4">
            <span>
              <span className="font-semibold">{e.degree}</span>, {e.school}
            </span>
            <span className="shrink-0 text-[11px] text-[#555]">{month(e.end)}</span>
          </div>
        ))}
      </Section>

      <Section title="Languages">
        <p>{p.languages.join(', ')}</p>
      </Section>
    </article>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-5 text-[12px] leading-[1.55] break-inside-avoid-page">
      <h2 className="mb-1.5 border-b border-[#d4d4d4] pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#222]">{title}</h2>
      {children}
    </section>
  );
}

// Post-processing for AI-tailored resumes. The model only rewrites; this module makes
// sure the result still contains nothing that isn't in the master profile.

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

// Technologies a model might be tempted to slip in. If one appears in tailored text but
// nowhere in the master profile, it is flagged for the user to review.
const TECH_TERMS = [
  'DaVinci Resolve', 'Final Cut Pro', 'Final Cut', 'Avid', 'Media Composer', 'Cinema 4D', 'Maya', '3ds Max', 'Houdini', 'Unreal Engine', 'Unity',
  'Illustrator', 'InDesign', 'Lightroom', 'Audition', 'Pro Tools', 'Logic Pro', 'Runway', 'Midjourney', 'Sora', 'Kling', 'Pika', 'Stable Diffusion',
  'Drone', 'Gimbal', 'Cinematography', 'Videography', 'Live streaming', 'OBS', 'Meta Ads', 'Google Ads', 'TikTok Ads',
  'Angular', 'Vue', 'Svelte', 'Next.js', 'Nuxt', 'Remix', 'Redux', 'Zustand', 'GraphQL', 'Apollo', 'jQuery', 'Bootstrap', 'Sass', 'SCSS', 'Less',
  'Webpack', 'Jest', 'Cypress', 'Storybook', 'React Native', 'Flutter', 'Kotlin', 'Swift', 'Java', 'C#', '.NET', 'PHP', 'Laravel', 'Ruby', 'Rails',
  'Django', 'Flask', 'Go', 'Rust', 'AWS', 'Azure', 'GCP', 'Firebase', 'MongoDB', 'MySQL', 'PostgreSQL', 'Redis', 'Kubernetes', 'Jenkins', 'CI/CD',
  'WordPress', 'Shopify', 'Webflow', 'Figma', 'TypeScript', 'Node.js', 'Express', 'Python', 'Tailwind', 'Three.js', 'Docker', 'Supabase', 'SQLite',
  'Unit testing', 'Agile', 'Scrum', 'SEO', 'Google Analytics', 'Power BI', 'Salesforce',
];

const containsTerm = (text, term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text);
};

export function profileText(p) {
  return [
    p.headline,
    p.summary,
    ...Object.values(p.skills).flat(),
    ...p.projects.flatMap((x) => [x.name, x.description, ...(x.tech || [])]),
    ...p.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...p.education.map((e) => e.degree),
  ].join('\n');
}

export function resumeText(r) {
  return profileText(r);
}

/** Keyword coverage of `keywords` within `text`, case-insensitive. */
export function keywordCoverage(keywords, text) {
  const unique = [...new Map(keywords.filter(Boolean).map((k) => [norm(k), k.trim()])).values()];
  const lower = text.toLowerCase();
  const matched = unique.filter((k) => lower.includes(k.toLowerCase()));
  const missing = unique.filter((k) => !matched.includes(k));
  return { score: unique.length ? Math.round((matched.length / unique.length) * 100) : 0, matched, missing };
}

/** Merge model output onto the master profile, enforcing the no-fabrication rules. */
export function buildTailoredResume(master, ai) {
  const warnings = [];

  // Skills: only items that exist verbatim (case-insensitive) in that master group.
  const skills = {};
  for (const [group, items] of Object.entries(master.skills)) {
    const allowed = new Map(items.map((i) => [norm(i), i]));
    const proposed = ai.skills.find((s) => s.group === group)?.items ?? [];
    const kept = [];
    for (const item of proposed) {
      const original = allowed.get(norm(item));
      if (original) {
        if (!kept.includes(original)) kept.push(original);
      } else {
        warnings.push(`Removed skill "${item}" — it is not in your master profile.`);
      }
    }
    // Keep anything the model left out, after the re-ordered items.
    skills[group] = [...kept, ...items.filter((i) => !kept.includes(i))];
  }

  // Projects: must reference a master project by name; url and tech always come from master.
  const byName = new Map(master.projects.map((p) => [norm(p.name), p]));
  const projects = [];
  for (const p of ai.projects) {
    const original = byName.get(norm(p.name));
    if (!original) {
      warnings.push(`Dropped project "${p.name}" — no project with that name in your profile.`);
      continue;
    }
    if (!projects.some((x) => x.name === original.name)) projects.push({ ...original, description: p.description || original.description });
  }
  if (projects.length < 2) {
    projects.push(...master.projects.filter((p) => !projects.some((x) => x.name === p.name)).slice(0, 4 - projects.length));
  }

  // Experience: indexed against master; never more bullets than the original entry.
  const experience = [];
  master.experience.forEach((entry, index) => {
    const proposal = ai.experience.find((e) => e.index === index);
    if (proposal && !proposal.include && index !== 0) return;
    const bullets = proposal?.bullets?.length ? proposal.bullets.slice(0, entry.bullets.length) : entry.bullets;
    experience.push({ ...entry, bullets });
  });

  const resume = {
    name: master.name,
    location: master.location,
    email: master.email,
    phone: master.phone,
    links: master.links,
    headline: ai.headline || master.headline,
    summary: ai.summary || master.summary,
    skills,
    projects,
    experience,
    education: master.education,
    languages: master.languages,
  };

  // Flag technologies that appear in rewritten text but nowhere in the master profile.
  const source = profileText(master);
  const tailoredFreeText = [resume.headline, resume.summary, ...projects.map((p) => p.description), ...experience.flatMap((e) => e.bullets)].join('\n');
  for (const term of TECH_TERMS) {
    if (containsTerm(tailoredFreeText, term) && !containsTerm(source, term)) {
      warnings.push(`Mentions "${term}", which isn't in your profile. Review before sending.`);
    }
  }

  return { resume, warnings };
}

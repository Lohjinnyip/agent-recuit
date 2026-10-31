import { config } from '../config.js';

// JSearch (RapidAPI) aggregates Google for Jobs listings - including postings that
// originate on LinkedIn, JobStreet and Indeed - through a licensed API, so we never
// scrape those platforms directly.
const HOST = 'jsearch.p.rapidapi.com';
const CACHE_MS = 30 * 60 * 1000; // free plans are request-limited; reuse identical searches
const cache = new Map();

const EXPERIENCE_PARAM = {
  entry: 'no_experience',
  junior: 'under_3_years_experience',
};

function formatSalary(job) {
  const { job_min_salary: min, job_max_salary: max, job_salary_currency: cur, job_salary_period: period } = job;
  if (!min && !max) return null;
  const n = (v) => Math.round(v).toLocaleString('en-MY');
  const range = min && max && min !== max ? `${n(min)} – ${n(max)}` : n(min || max);
  const per = { MONTH: '/mo', YEAR: '/yr', HOUR: '/hr' }[period] || '';
  return `${cur === 'MYR' || !cur ? 'RM' : cur} ${range}${per}`;
}

function monthlySalary(job) {
  const value = job.job_min_salary || job.job_max_salary;
  if (!value) return null;
  return { YEAR: value / 12, HOUR: value * 173, MONTH: value }[job.job_salary_period] ?? value;
}

function workMode(job) {
  if (job.job_is_remote) return 'Remote';
  if (/\bhybrid\b/i.test(job.job_description || '')) return 'Hybrid';
  return 'On-site';
}

function experience(job) {
  const req = job.job_required_experience || {};
  if (req.no_experience_required) return 'No experience required';
  if (req.required_experience_in_months) {
    const years = Math.round(req.required_experience_in_months / 12);
    return years < 1 ? 'Under 1 year' : `${years}+ year${years > 1 ? 's' : ''}`;
  }
  return null;
}

// "Kuala Lumpur" + "Federal Territory of Kuala Lumpur" -> "Kuala Lumpur"
function location(job) {
  const { job_city: city, job_state: state, job_country: country } = job;
  if (city && state && !state.toLowerCase().includes(city.toLowerCase())) return `${city}, ${state}`;
  return city || state || country || null;
}

export function normalize(job) {
  return {
    external_id: job.job_id,
    company: job.employer_name || 'Unknown company',
    logo: job.employer_logo || null,
    title: job.job_title,
    location: location(job),
    work_mode: workMode(job),
    salary: formatSalary(job),
    salary_monthly: monthlySalary(job),
    url: job.job_apply_link || job.job_google_link || null,
    publisher: job.job_publisher || null,
    description: job.job_description || '',
    employment_type: job.job_employment_type || null,
    experience: experience(job),
    posted_at: job.job_posted_at_datetime_utc || null,
  };
}

export async function searchJobs({ query, location, mode, experience: level, datePosted, page = 1 }) {
  const params = new URLSearchParams({
    query: `${query} in ${location || 'Malaysia'}`,
    page: String(page),
    num_pages: '1',
    country: 'my',
    date_posted: datePosted || 'all',
  });
  if (mode === 'Remote') params.set('work_from_home', 'true');
  if (EXPERIENCE_PARAM[level]) params.set('job_requirements', EXPERIENCE_PARAM[level]);

  const url = `https://${HOST}/search?${params}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.jobs;

  const res = await fetch(url, {
    headers: { 'x-rapidapi-key': config.rapidApiKey, 'x-rapidapi-host': HOST },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const detail = res.status === 429 ? 'Monthly JSearch quota reached.' : res.status === 403 ? 'RAPIDAPI_KEY was rejected or not subscribed to JSearch.' : `JSearch returned ${res.status}.`;
    throw Object.assign(new Error(detail), { status: 502 });
  }
  const body = await res.json();
  let jobs = (body.data || []).map(normalize);
  if (mode === 'Hybrid' || mode === 'On-site') jobs = jobs.filter((j) => j.work_mode === mode);

  cache.set(url, { at: Date.now(), jobs });
  return jobs;
}

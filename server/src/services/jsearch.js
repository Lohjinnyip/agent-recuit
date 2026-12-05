import { config } from '../config.js';
import { recordRapidApiQuota } from './usage.js';

// JSearch (RapidAPI) aggregates Google for Jobs listings through a licensed API, so we never
// scrape job boards directly. Uses the v2 endpoint (/search-v2); the original /search was retired.
// For Malaysia many results are reposts on aggregator sites, so we prefer an original apply link.
const HOST = 'jsearch.p.rapidapi.com';

// Same JSearch API, two ways in: directly from OpenWeb Ninja (preferred when its key is set) or via RapidAPI.
function endpoint(params) {
  if (config.openWebNinjaKey) {
    return { url: `https://api.openwebninja.com/jsearch/search?${params}`, headers: { 'x-api-key': config.openWebNinjaKey }, name: 'OpenWeb Ninja' };
  }
  return { url: `https://${HOST}/search-v2?${params}`, headers: { 'x-rapidapi-key': config.rapidApiKey, 'x-rapidapi-host': HOST }, name: 'RapidAPI' };
}
const CACHE_MS = 30 * 60 * 1000; // free plan is 200 requests/month; reuse identical searches
const cache = new Map();

// Words in a title that put a role above a junior level.
const SENIOR = /\b(senior|sr\.?|lead|principal|staff|head|manager|architect)\b/i;
// Publishers that host the original posting, in order of preference.
const PREFERRED_PUBLISHERS = /linkedin|jobstreet|indeed|hiredly|maukerja|glints|careers|workday|greenhouse|lever/i;

function formatSalary(job) {
  if (job.job_salary_string) return job.job_salary_string;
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

// "Kuala Lumpur" + "Federal Territory of Kuala Lumpur" -> "Kuala Lumpur"
function location(job) {
  const { job_city: city, job_state: state, job_country: country } = job;
  if (city && state && !state.toLowerCase().includes(city.toLowerCase())) return `${city}, ${state}`;
  return city || state || job.job_location || country || null;
}

/** Prefer a direct / original-board link over an aggregator repost. */
function bestApplyLink(job) {
  const options = job.apply_options || [];
  const direct = options.find((o) => o.is_direct) || options.find((o) => PREFERRED_PUBLISHERS.test(o.publisher || ''));
  if (direct?.apply_link) return { url: direct.apply_link, publisher: direct.publisher };
  return { url: job.job_apply_link || job.job_google_link || null, publisher: job.job_publisher || null };
}

function yearsAsked(description = '') {
  const years = [...description.matchAll(/(\d+)\s*\+?\s*(?:-|to|–)?\s*\d*\s*\+?\s*years?/gi)].map((m) => Number(m[1])).filter((n) => n > 0 && n < 15);
  if (!years.length) return null;
  const min = Math.min(...years);
  return `${min}+ year${min > 1 ? 's' : ''}`;
}

export function normalize(job) {
  const apply = bestApplyLink(job);
  return {
    external_id: job.job_id,
    company: job.employer_name || 'Unknown company',
    logo: job.employer_logo || null,
    title: job.job_title,
    location: location(job),
    work_mode: workMode(job),
    salary: formatSalary(job),
    salary_monthly: monthlySalary(job),
    url: apply.url,
    publisher: apply.publisher,
    description: job.job_description || '',
    employment_type: job.job_employment_type || null,
    experience: yearsAsked(job.job_description),
    posted_at: job.job_posted_at_datetime_utc || null,
    senior: SENIOR.test(job.job_title || ''),
  };
}

export async function searchJobs({ query, location: where, mode, experience: level, datePosted, page = 1 }) {
  const params = new URLSearchParams({
    query: `${query} in ${where || 'Malaysia'}`,
    page: String(page),
    num_pages: '1',
    country: 'my',
    date_posted: datePosted || 'all',
  });

  const { url, headers, name } = endpoint(params);
  let jobs = cache.get(url)?.at > Date.now() - CACHE_MS ? cache.get(url).jobs : null;

  if (!jobs) {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(30000),
    });
    recordRapidApiQuota('jsearch', res.headers).catch(() => {});
    if (!res.ok) {
      const detail =
        res.status === 429 ? `Monthly JSearch quota reached on ${name}.`
        : res.status === 403 || res.status === 401 ? `The ${name} key was rejected or is not subscribed to JSearch.`
        : `JSearch returned ${res.status}.`;
      throw Object.assign(new Error(detail), { status: 502 });
    }
    const body = await res.json();
    const raw = Array.isArray(body.data) ? body.data : body.data?.jobs || [];
    jobs = raw.map(normalize);
    cache.set(url, { at: Date.now(), jobs });
  }

  // Filters the v2 endpoint does not take are applied here.
  if (mode && mode !== 'Any') jobs = jobs.filter((j) => j.work_mode === mode);
  if (level === 'entry' || level === 'junior') jobs = jobs.filter((j) => !j.senior);
  return jobs;
}

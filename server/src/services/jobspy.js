import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// JobSpy reads public LinkedIn and Indeed listings (no login). It runs locally through
// `uv`, so it is available on this PC but not on a cloud host - there JSearch is used.
const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'jobspy_search.py');
const TIMEOUT_MS = 4 * 60 * 1000;

let uvPath; // undefined = not looked up yet, null = not found

/** Locate the uv executable: UV_PATH, per-user Python Scripts folders, then PATH. */
function findUv() {
  if (uvPath !== undefined) return uvPath;
  const candidates = [process.env.UV_PATH];
  const pythonRoot = process.env.APPDATA && path.join(process.env.APPDATA, 'Python');
  if (pythonRoot && fs.existsSync(pythonRoot)) {
    for (const dir of fs.readdirSync(pythonRoot)) candidates.push(path.join(pythonRoot, dir, 'Scripts', 'uv.exe'));
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    candidates.push(path.join(dir, process.platform === 'win32' ? 'uv.exe' : 'uv'));
  }
  uvPath = candidates.find((p) => p && fs.existsSync(p)) || null;
  return uvPath;
}

export const hasJobspy = () => !!findUv();

const HYBRID = /\bhybrid\b/i;

function normalize(row) {
  const salary =
    row.min_amount != null
      ? `${row.currency === 'MYR' || !row.currency ? 'RM' : row.currency} ${Math.round(row.min_amount).toLocaleString('en-MY')}${
          row.max_amount && row.max_amount !== row.min_amount ? ` – ${Math.round(row.max_amount).toLocaleString('en-MY')}` : ''
        }${{ monthly: '/mo', yearly: '/yr', hourly: '/hr' }[row.interval] || ''}`
      : null;
  return {
    external_id: row.id || row.job_url,
    company: row.company || 'Unnamed company',
    title: row.title,
    location: (row.location || '').replace(/, (Federal Territory of Kuala Lumpur, )?(Malaysia|MY)$/i, '').replace(/, M14$/, '') || null,
    work_mode: row.is_remote ? 'Remote' : HYBRID.test(row.description || '') ? 'Hybrid' : 'On-site',
    salary,
    url: row.job_url,
    publisher: row.site === 'linkedin' ? 'LinkedIn' : row.site === 'indeed' ? 'Indeed' : row.site,
    description: row.description || '',
    posted_at: row.date_posted || null,
    level: row.job_level || null, // LinkedIn seniority, e.g. "entry level", "mid-senior level"
  };
}

/** Run one search. Resolves to normalized jobs. */
export function searchJobspy({ query, location = 'Kuala Lumpur, Malaysia', resultsWanted = 15, hoursOld = 24 * 14 }) {
  const uv = findUv();
  if (!uv) return Promise.reject(new Error('jobspy is not available on this machine (uv not found).'));
  const args = JSON.stringify({ search_term: query, location, results_wanted: resultsWanted, hours_old: hoursOld });

  return new Promise((resolve, reject) => {
    execFile(
      uv,
      ['run', '--quiet', '--python', '3.12', '--with', 'python-jobspy', 'python', '-I', SCRIPT, args],
      { timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(`jobspy failed: ${(stderr || err.message).trim().split('\n').pop()}`));
        try {
          resolve(JSON.parse(stdout.trim().split('\n').pop()).map(normalize));
        } catch {
          reject(new Error('jobspy returned output that could not be read.'));
        }
      },
    );
  });
}

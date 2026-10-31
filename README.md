# Recruiter Agent

An AI job-hunting assistant. It finds jobs, scores how well each one matches your profile, tailors your resume and cover letter, and tracks your applications. **Nothing is submitted without your approval.**

**Live:** https://jobs.dansonhar.com (backup: https://agent-ashen-mu.vercel.app), with a sign-in page

## How it fits together

```
 Phone / browser
       │
       ▼
 Vercel (Singapore, sin1)
   ├─ client/dist      React app (static)
   ├─ api/index.js     Express API (one serverless function)
   └─ Cron 09:00 MYT   → /api/cron/daily-hunt
       │
       ├──► Supabase Postgres (Singapore)   jobs, matches, documents, profile, sessions
       ├──► Google Gemini API               match scoring, resume tailoring, advisor chat
       └──► JSearch on RapidAPI             job search (Google for Jobs)
```

| Part | What it uses |
|---|---|
| Frontend | React 19, Vite 7, Tailwind v4, react-router |
| Backend | Node.js 22+, Express 5 |
| Database | Supabase Postgres via `postgres` (porsager) |
| AI | Google Gemini through its OpenAI-compatible endpoint (`openai` SDK) |
| Job sources | JSearch API (live and local), JobSpy (local PC only) |
| Hosting | Vercel: static site, serverless API, Cron |
| PDFs | pdfkit (ATS-friendly resumes) |

## Connected services

### Supabase (database)
- Project region: `ap-southeast-1` (Singapore), the same region as the Vercel functions, so queries are fast.
- Use the **Session pooler** connection string (port **5432**). The transaction pooler (6543) stalls when the app runs queries in parallel.
- Row Level Security is on with no policies. The browser never talks to Supabase directly; only the server does, through `DATABASE_URL`.
- Tables: `jobs`, `matches`, `documents`, `status_history`, `advisor_messages`, `profile`, `sessions`, `hunt_runs`, `api_quota`, `ai_requests`.

### Google Gemini (AI)
- Free key from [Google AI Studio](https://aistudio.google.com) → Get API key.
- When a model is busy or out of free quota (429/503), the app moves on to the next model in the chain:
  - Quality work (tailoring, advisor): `gemini-3.6-flash` → `3.5-flash` → `3.5-flash-lite` → `3.1-flash-lite`
  - Scoring (fast): the Lite models first
- Free quota resets at midnight Pacific time, which is 3–4pm Malaysia time. Settings → Usage shows what's left.

### JSearch on RapidAPI (job search)
- [JSearch on RapidAPI](https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch): the free plan gives 200 searches a month. The app uses `/search-v2`.
- The Hunt button and the daily hunt use it. The searches left this month appear next to the Hunt button.

### JobSpy (local only)
- Searches LinkedIn, Indeed, Glassdoor and others through `python-jobspy`, run with [`uv`](https://docs.astral.sh/uv/).
- It only works when the app runs on your PC; Vercel can't run Python. Online, the app uses JSearch.

### Vercel (hosting)
- `vercel.json` sets the build, the Singapore region, the 300s function limit, SPA routing and the daily Cron job (`0 1 * * *` UTC = 9am MYT).
- The Cron job calls `/api/cron/daily-hunt` with `Authorization: Bearer <CRON_SECRET>`. Without that header it gets a 401.
- **Note:** automatic deploys from `git push` are currently blocked by Vercel's team check, which doesn't recognise the commit author. After pushing, open the Vercel dashboard → Deployments → **Redeploy**.

## Environment variables

Secrets **never** go in git. Locally they live in `server/.env` (gitignored); copy [server/.env.example](server/.env.example) to start. On Vercel they live in Project → Settings → Environment Variables.

| Variable | Needed for | Secret? |
|---|---|---|
| `DATABASE_URL` | Supabase session pooler URL | 🔒 yes |
| `GEMINI_API_KEY` | AI features | 🔒 yes |
| `RAPIDAPI_KEY` | JSearch job search | 🔒 yes |
| `AUTH_USERNAME` | Sign-in username | no |
| `AUTH_PASSWORD_HASH` | Sign-in password (scrypt hash, not the password) | 🔒 yes |
| `CRON_SECRET` | Protects the daily-hunt endpoint (Vercel only) | 🔒 yes |
| `AI_PROVIDER` | `gemini` (default) or `openai` | no |
| `GEMINI_MODEL` | Main model, default `gemini-3.6-flash` | no |
| `APP_TIME_ZONE` | Default `Asia/Kuala_Lumpur` | no |
| `HUNT_DAILY` | `true` to auto-hunt while running locally | no |

## Run it locally

```bash
npm install
cp server/.env.example server/.env    # then fill in the values
npm run set-password -w server -- <username> <password>
npm run dev                           # client http://localhost:5173, API http://localhost:4000
```

## Common tasks

| Task | How |
|---|---|
| Change the sign-in password | `npm run set-password -w server -- <username> <new password>`, then copy the new `AUTH_PASSWORD_HASH` into Vercel and redeploy |
| Update your master profile | Edit `server/data/profile.json` (gitignored), then `npm run push-profile -w server` |
| Rotate an API key | Make a new key at the provider, update `server/.env` and the Vercel variable, then redeploy |

## Security

- The sign-in password is stored only as a scrypt hash. Sessions use an httpOnly, `SameSite=Strict`, secure cookie, and the database keeps only a SHA-256 hash of each session token.
- Every `/api` route except sign-in and the Cron endpoint requires a signed-in session.
- Gitignored: `.env` files, `.mcp.json` (holds API keys), and `server/data/*` (your resume, profile and the old local database).

## Ground rules the app follows

- **Approval first:** it never submits an application without your approval.
- **No bot bypassing:** it never bypasses CAPTCHAs, logins or anti-bot protection.
- **No fabrication:** it never invents experience. Tailored resumes only reword what's already in your profile, and a guard flags anything new.

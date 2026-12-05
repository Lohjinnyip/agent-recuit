# Recruiter Agent: Loh Jinn Yip

An AI job-hunting assistant set up for **Loh Jinn Yip** (Video Editor · Content Creator · AI Visual Creator, Kuala Lumpur). It hunts for junior video editor, content creator and motion graphics roles in KL / Selangor. Portfolio: https://lohjinnyip.github.io/Loh-Jinn-Yip-Portfolio/

An AI job-hunting assistant. It finds jobs, scores how well each one matches your profile, tailors your resume and cover letter, and tracks your applications. **Nothing is submitted without your approval.**

**Live:** not deployed yet. Deploy it to your own Vercel project (see below).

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

## Set up your own accounts (first time)

You need four free accounts. Do them in this order; each step gives you a value for `server/.env`.

**1. Supabase (database)**
1. Sign up at https://supabase.com → **New project**. Region: **Southeast Asia (Singapore)**. Save the database password somewhere safe.
2. Open **SQL Editor** → New query → paste all of [server/schema.sql](server/schema.sql) → **Run**. This creates the 11 tables.
3. Click **Connect** (top bar) → **Session pooler** → copy the URI. Replace `[YOUR-PASSWORD]` with your database password (if it contains `@`, write it as `%40`). This is `DATABASE_URL`.

**2. Google Gemini (AI)**
1. Go to https://aistudio.google.com → **Get API key** → **Create API key**. This is `GEMINI_API_KEY`.

**3. OpenWeb Ninja JSearch (job search)**
1. Sign up at https://app.openwebninja.com → find **JSearch** → **Subscribe** to the free plan.
2. Copy your API key (starts with `ak_`). This is `OPENWEBNINJA_API_KEY`. (RapidAPI's JSearch with `RAPIDAPI_KEY` also still works.)

**4. Fill in `server/.env` and load your data (on your Mac)**
```bash
npm install
cp server/.env.example server/.env          # paste DATABASE_URL, GEMINI_API_KEY, OPENWEBNINJA_API_KEY
npm run set-password -w server -- <username> <password>   # writes AUTH_USERNAME + AUTH_PASSWORD_HASH
npm run set-pin -w server -- <pin>                         # optional: PIN for the Login details page
npm run push-profile -w server                             # uploads server/data/profile.json
npm run dev                                                # open http://localhost:5173
```
Add a long random `CRON_SECRET` too (e.g. from `openssl rand -hex 32`).

**5. Vercel (hosting)**
1. Sign up at https://vercel.com with your GitHub account → **Add New → Project** → import `Lohjinnyip/agent-recuit`. Leave the build settings as they are (`vercel.json` sets them).
2. Before the first deploy, open **Environment Variables** and add every value from `server/.env`: `DATABASE_URL`, `GEMINI_API_KEY`, `OPENWEBNINJA_API_KEY`, `AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `CRON_SECRET`, `APP_TIME_ZONE`, and `VAULT_PIN_HASH` if you set a PIN.
3. **Deploy**. Your site is at `https://<project-name>.vercel.app`. Every `git push` to `main` redeploys it. If you change a variable later, redeploy for it to take effect.

## Environment variables

Secrets **never** go in git. Locally they live in `server/.env` (gitignored); copy [server/.env.example](server/.env.example) to start. On Vercel they live in Project → Settings → Environment Variables.

| Variable | Needed for | Secret? |
|---|---|---|
| `DATABASE_URL` | Supabase session pooler URL | 🔒 yes |
| `GEMINI_API_KEY` | AI features | 🔒 yes |
| `OPENWEBNINJA_API_KEY` | JSearch job search (OpenWeb Ninja) | 🔒 yes |
| `RAPIDAPI_KEY` | JSearch via RapidAPI, if not using OpenWeb Ninja | 🔒 yes |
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

-- Recruiter Agent database schema (Supabase Postgres).
-- Run once on a new Supabase project: Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Safe to re-run: every statement uses IF NOT EXISTS / ON CONFLICT.

-- Jobs being tracked.
CREATE TABLE IF NOT EXISTS jobs (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source       text NOT NULL DEFAULT 'manual',        -- manual | jsearch | jobspy
  external_id  text,
  company      text NOT NULL,
  title        text NOT NULL,
  location     text,
  work_mode    text,
  salary       text,
  url          text,
  description  text,
  posted_at    timestamptz,
  experience   text,
  notes        text,
  status       text NOT NULL DEFAULT 'Discovered',
  interview_at text,                                   -- local "YYYY-MM-DDTHH:MM" from the date picker
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, external_id)
);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs (status);
CREATE INDEX IF NOT EXISTS jobs_created_idx ON jobs (created_at DESC);

-- AI match analysis, one per job.
CREATE TABLE IF NOT EXISTS matches (
  job_id     bigint PRIMARY KEY REFERENCES jobs (id) ON DELETE CASCADE,
  score      integer NOT NULL,
  category   text,
  result     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tailored resumes and cover letters.
CREATE TABLE IF NOT EXISTS documents (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id     bigint REFERENCES jobs (id) ON DELETE CASCADE,
  kind       text NOT NULL,                            -- resume | cover_letter
  content    jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_job_idx ON documents (job_id);

-- Every status change, for the timeline and stats.
CREATE TABLE IF NOT EXISTS status_history (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id      bigint NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  from_status text,
  to_status   text NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS status_history_job_idx ON status_history (job_id);
CREATE INDEX IF NOT EXISTS status_history_to_idx ON status_history (to_status, created_at);

-- AI career advisor chat.
CREATE TABLE IF NOT EXISTS advisor_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role       text NOT NULL,                            -- user | assistant
  content    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Master profile (single row, id = 1). Filled by: npm run push-profile -w server
CREATE TABLE IF NOT EXISTS profile (
  id         integer PRIMARY KEY CHECK (id = 1),
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Sign-in sessions (only a SHA-256 of each token is stored).
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  text PRIMARY KEY,
  username    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  user_agent  text,
  vault_until timestamptz
);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

-- PIN lock state for the Login details page (single row).
CREATE TABLE IF NOT EXISTS vault_state (
  id           integer PRIMARY KEY CHECK (id = 1),
  failures     integer NOT NULL DEFAULT 0,
  locked_until timestamptz
);
INSERT INTO vault_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Auto hunt runs.
CREATE TABLE IF NOT EXISTS hunt_runs (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  engine       text NOT NULL,
  trigger      text NOT NULL DEFAULT 'manual',
  status       text NOT NULL DEFAULT 'running',        -- running | done | failed
  stage        text,
  found        integer NOT NULL DEFAULT 0,
  screened_out integer NOT NULL DEFAULT 0,
  duplicates   integer NOT NULL DEFAULT 0,
  added        integer NOT NULL DEFAULT 0,
  scored       integer NOT NULL DEFAULT 0,
  added_ids    jsonb NOT NULL DEFAULT '[]'::jsonb,
  reasons      jsonb NOT NULL DEFAULT '{}'::jsonb,
  error        text,
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);

-- Remaining RapidAPI (JSearch) quota, from response headers.
CREATE TABLE IF NOT EXISTS api_quota (
  service    text PRIMARY KEY,
  remaining  integer,
  quota      integer,
  reset_at   timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- AI requests counted per day (Google does not report remaining free quota).
CREATE TABLE IF NOT EXISTS ai_requests (
  day   date PRIMARY KEY,
  count integer NOT NULL DEFAULT 0
);

-- Row Level Security on, with no policies: only the server (direct Postgres connection) can read or write.
-- The browser never talks to Supabase directly.
ALTER TABLE jobs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches          ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents        ENABLE ROW LEVEL SECURITY;
ALTER TABLE status_history   ENABLE ROW LEVEL SECURITY;
ALTER TABLE advisor_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE vault_state      ENABLE ROW LEVEL SECURITY;
ALTER TABLE hunt_runs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_quota        ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_requests      ENABLE ROW LEVEL SECURITY;

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

fs.mkdirSync(config.dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(config.dataDir, 'recruiter.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const STATUSES = [
  'Discovered',
  'Shortlisted',
  'Ready to Apply',
  'Pending Approval',
  'Applied',
  'Interview',
  'Rejected',
  'No Response',
];

db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    source        TEXT NOT NULL DEFAULT 'manual',
    external_id   TEXT,
    company       TEXT NOT NULL,
    title         TEXT NOT NULL,
    location      TEXT,
    work_mode     TEXT,                 -- Remote / Hybrid / On-site
    salary        TEXT,
    url           TEXT,
    description   TEXT,
    status        TEXT NOT NULL DEFAULT 'Discovered',
    notes         TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (source, external_id)
  );

  CREATE TABLE IF NOT EXISTS matches (
    job_id        INTEGER PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
    score         INTEGER NOT NULL,
    category      TEXT NOT NULL,
    result_json   TEXT NOT NULL,        -- full AI analysis
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS documents (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id        INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
    kind          TEXT NOT NULL,        -- resume | cover_letter | answers
    content_json  TEXT NOT NULL,
    pdf_path      TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS status_history (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id        INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    from_status   TEXT,
    to_status     TEXT NOT NULL,
    note          TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

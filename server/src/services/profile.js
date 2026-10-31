import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const PROFILE_PATH = path.join(config.dataDir, 'profile.json');

// The master profile is read-only: nothing in the app writes to this file.
// Re-read on every call so manual edits apply without a restart.
export function loadProfile() {
  if (!fs.existsSync(PROFILE_PATH)) {
    throw Object.assign(new Error('Master profile not found at server/data/profile.json'), { status: 404 });
  }
  return JSON.parse(fs.readFileSync(PROFILE_PATH, 'utf8'));
}

export function profileUpdatedAt() {
  return fs.existsSync(PROFILE_PATH) ? fs.statSync(PROFILE_PATH).mtime.toISOString() : null;
}

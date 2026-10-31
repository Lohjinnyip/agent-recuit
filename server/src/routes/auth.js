import { Router } from 'express';
import {
  SESSION_COOKIE,
  attemptLogin,
  authConfigured,
  destroySession,
  lockoutRemaining,
  readCookie,
  sessionFromToken,
} from '../services/auth.js';

const router = Router();
const FAILURE_DELAY_MS = 600; // slows down password guessing

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cookieOptions(req, maxAge) {
  return {
    httpOnly: true, // not readable from page scripts
    sameSite: 'strict',
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    path: '/',
    ...(maxAge ? { maxAge } : {}),
  };
}

router.get('/me', (req, res) => {
  const session = sessionFromToken(readCookie(req, SESSION_COOKIE));
  if (!session) return res.status(401).json({ error: 'Not signed in', code: 'AUTH_REQUIRED', configured: authConfigured() });
  res.json({ username: session.username });
});

router.post('/login', async (req, res) => {
  if (!authConfigured()) {
    return res.status(503).json({ error: 'Sign-in is not configured on the server.', code: 'AUTH_NOT_CONFIGURED' });
  }
  const ip = req.ip;
  const locked = lockoutRemaining(ip);
  if (locked) {
    return res.status(429).json({ error: `Too many attempts. Try again in ${Math.ceil(locked / 60000)} minutes.`, code: 'LOCKED', retryInMs: locked });
  }

  const { username, password, remember } = req.body || {};
  const result = attemptLogin({ username, password, remember: !!remember, ip, userAgent: req.headers['user-agent'] });
  if (!result.ok) {
    await sleep(FAILURE_DELAY_MS);
    const lockedNow = lockoutRemaining(ip);
    if (lockedNow) {
      return res.status(429).json({ error: 'Too many attempts. Sign-in is locked for 15 minutes.', code: 'LOCKED', retryInMs: lockedNow });
    }
    return res.status(401).json({ error: 'Incorrect username or password.', code: 'BAD_CREDENTIALS', attemptsLeft: result.attemptsLeft });
  }

  // "Keep me signed in" sets a persistent cookie; otherwise it ends with the browser session.
  res.cookie(SESSION_COOKIE, result.token, cookieOptions(req, result.remember ? result.maxAge : undefined));
  res.json({ username: process.env.AUTH_USERNAME });
});

router.post('/logout', (req, res) => {
  destroySession(readCookie(req, SESSION_COOKIE));
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
  res.status(204).end();
});

/** Middleware: everything mounted after this requires a valid session. */
export function requireAuth(req, res, next) {
  const session = sessionFromToken(readCookie(req, SESSION_COOKIE));
  if (!session) return res.status(401).json({ error: 'Sign in to continue.', code: 'AUTH_REQUIRED' });
  req.user = session;
  next();
}

export default router;

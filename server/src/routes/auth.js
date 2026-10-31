import { Router } from 'express';
import { SESSION_COOKIE, attemptLogin, authConfigured, destroySession, readCookie, sessionFromToken } from '../services/auth.js';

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

router.get('/me', async (req, res) => {
  const session = await sessionFromToken(readCookie(req, SESSION_COOKIE));
  if (!session) return res.status(401).json({ error: 'Not signed in', code: 'AUTH_REQUIRED', configured: authConfigured() });
  res.json({ username: session.username });
});

router.post('/login', async (req, res) => {
  if (!authConfigured()) {
    return res.status(503).json({ error: 'Sign-in is not configured on the server.', code: 'AUTH_NOT_CONFIGURED' });
  }
  const { username, password, remember } = req.body || {};
  const result = await attemptLogin({ username, password, remember: !!remember, userAgent: req.headers['user-agent'] });
  if (!result.ok) {
    await sleep(FAILURE_DELAY_MS);
    return res.status(401).json({ error: 'Incorrect username or password.', code: 'BAD_CREDENTIALS' });
  }

  // "Keep me signed in" sets a persistent cookie; otherwise it ends with the browser session.
  res.cookie(SESSION_COOKIE, result.token, cookieOptions(req, result.remember ? result.maxAge : undefined));
  res.json({ username: process.env.AUTH_USERNAME });
});

router.post('/logout', async (req, res) => {
  await destroySession(readCookie(req, SESSION_COOKIE));
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
  res.status(204).end();
});

/** Middleware: everything mounted after this requires a valid session. */
export async function requireAuth(req, res, next) {
  const session = await sessionFromToken(readCookie(req, SESSION_COOKIE));
  if (!session) return res.status(401).json({ error: 'Sign in to continue.', code: 'AUTH_REQUIRED' });
  req.user = session; // { username, tokenHash }
  next();
}

export default router;

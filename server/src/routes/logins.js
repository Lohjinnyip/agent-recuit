import { Router } from 'express';
import { activeSessions, lock, pinConfigured, pinStatus, touchUnlock, unlock } from '../services/pin.js';

// Mounted after requireAuth: the user is already signed in; the PIN is a second lock.
const router = Router();
const FAILURE_DELAY_MS = 600;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

router.get('/status', async (req, res) => {
  res.json(await pinStatus(req.user.tokenHash));
});

router.post('/unlock', async (req, res) => {
  if (!pinConfigured()) return res.status(503).json({ error: 'The PIN is not set up on the server.', code: 'PIN_NOT_CONFIGURED' });
  const result = await unlock(req.user.tokenHash, req.body?.pin);
  if (result.ok) return res.json({ unlocked: true });
  await sleep(FAILURE_DELAY_MS);
  if (result.retryInMs) {
    return res.status(429).json({ error: 'Too many wrong PINs. Try again shortly.', code: 'PIN_COOLDOWN', retryInMs: result.retryInMs });
  }
  res.status(401).json({ error: 'Wrong PIN.', code: 'BAD_PIN', attemptsLeft: result.attemptsLeft });
});

router.post('/lock', async (req, res) => {
  await lock(req.user.tokenHash);
  res.status(204).end();
});

// Everything below needs an unlocked session.
router.use(async (req, res, next) => {
  if (!(await touchUnlock(req.user.tokenHash))) return res.status(423).json({ error: 'Enter your PIN to continue.', code: 'PIN_LOCKED' });
  next();
});

router.get('/sessions', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await activeSessions(req.user.tokenHash));
});

export default router;

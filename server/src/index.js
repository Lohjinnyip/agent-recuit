import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import healthRouter from './routes/health.js';
import jobsRouter from './routes/jobs.js';
import statsRouter from './routes/stats.js';
import profileRouter from './routes/profile.js';
import discoverRouter from './routes/discover.js';
import aiRouter from './routes/ai.js';
import documentsRouter from './routes/documents.js';
import authRouter, { requireAuth } from './routes/auth.js';
import huntRouter from './routes/hunt.js';
import { scheduleDailyHunt } from './services/hunt.js';

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// Sign-in endpoints are public; every other /api route requires a valid session.
app.use('/api/auth', authRouter);
app.use('/api', requireAuth);

app.use('/api/health', healthRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/profile', profileRouter);
app.use('/api/discover', discoverRouter);
app.use('/api/ai', aiRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/hunt', huntRouter);

app.use((err, _req, res, _next) => {
  if (!err.status || err.status >= 500) console.error(err);
  if (res.headersSent) return res.end();
  res.status(err.status || 500).json({ error: err.message || 'Server error', code: err.code });
});

// Listen on this computer only unless HOST says otherwise.
app.listen(config.port, process.env.HOST || '127.0.0.1', (err) => {
  if (err) {
    console.error(`Could not start API on port ${config.port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running on http://localhost:${config.port}`);
  scheduleDailyHunt();
});

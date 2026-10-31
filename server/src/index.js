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

const app = express();

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));

app.use('/api/health', healthRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/profile', profileRouter);
app.use('/api/discover', discoverRouter);
app.use('/api/ai', aiRouter);
app.use('/api/documents', documentsRouter);

app.use((err, _req, res, _next) => {
  if (!err.status || err.status >= 500) console.error(err);
  if (res.headersSent) return res.end();
  res.status(err.status || 500).json({ error: err.message || 'Server error', code: err.code });
});

app.listen(config.port, (err) => {
  if (err) {
    console.error(`Could not start API on port ${config.port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running on http://localhost:${config.port}`);
});

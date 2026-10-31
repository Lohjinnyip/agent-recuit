import { config } from './config.js';
import app from './app.js';
import { scheduleDailyHunt } from './services/hunt.js';

// Local development server. On Vercel, api/index.js serves the same app instead.
app.listen(config.port, process.env.HOST || '127.0.0.1', (err) => {
  if (err) {
    console.error(`Could not start API on port ${config.port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running on http://localhost:${config.port}`);
  scheduleDailyHunt();
});

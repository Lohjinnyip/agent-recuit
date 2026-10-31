// Vercel serverless entry point: every /api/* request is routed here (see vercel.json).
import { waitUntil } from '@vercel/functions';
import app from '../server/src/app.js';
import { DB_IDLE_TIMEOUT } from '../server/src/db/index.js';

// Vercel freezes the instance as soon as the response is sent, which also freezes postgres.js's
// idle timer. Frozen instances then hold their pooler connections until Vercel kills them, and the
// session pooler (15 clients) runs out. Keep the instance awake until the pool has had time to close
// its idle connections. One shared timer per instance, pushed back by every request.
const HOLD_MS = (DB_IDLE_TIMEOUT + 1) * 1000;
let lastRequestAt = 0;
let hold = null;

function holdUntilDbIdle() {
  lastRequestAt = Date.now();
  if (!hold) {
    hold = new Promise((resolve) => {
      const check = () => {
        const left = lastRequestAt + HOLD_MS - Date.now();
        if (left > 0) return setTimeout(check, left);
        hold = null;
        resolve();
      };
      setTimeout(check, HOLD_MS);
    });
  }
  waitUntil(hold);
}

export default function handler(req, res) {
  res.on('close', holdUntilDbIdle);
  return app(req, res);
}

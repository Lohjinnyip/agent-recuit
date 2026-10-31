import { waitUntil } from '@vercel/functions';

/**
 * Run work after the response has been sent. On Vercel the function stays alive until
 * the promise settles (up to its max duration); locally the Node process keeps running anyway.
 */
export function inBackground(label, promise) {
  const guarded = Promise.resolve(promise).catch((err) => console.warn(`[background] ${label} failed: ${err.message}`));
  try {
    waitUntil(guarded);
  } catch {
    // Not running on Vercel: nothing else to do.
  }
  return guarded;
}

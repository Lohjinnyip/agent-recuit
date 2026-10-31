// All requests go through the Vite proxy to the Express API.
// AI provider keys live only on the server; the browser never sees them.

/** Tell the app the session is gone (expired, signed out elsewhere) so it shows sign-in. */
export function signalAuthRequired() {
  window.dispatchEvent(new Event('auth:required'));
}

export async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === 'AUTH_REQUIRED' && !path.startsWith('/auth/')) signalAuthRequired();
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, code: data.code, data });
  }
  return data;
}

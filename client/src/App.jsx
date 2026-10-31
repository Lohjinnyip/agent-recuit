import { useEffect, useState } from 'react';
import { api } from './api/client.js';

// Stage 3 placeholder: confirms the client <-> server <-> database link.
// Replaced by the full dashboard layout in Stage 4.
export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/health').then(setHealth).catch((e) => setError(e.message));
  }, []);

  return (
    <main className="min-h-full grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6">
        <h1 className="text-xl font-semibold">Recruiter Agent</h1>
        <p className="mt-1 text-sm text-muted">Environment check</p>
        <ul className="mt-5 space-y-2 text-sm">
          {error && <li className="text-red-400">API unreachable: {error}</li>}
          {!health && !error && <li className="text-muted">Checking…</li>}
          {health && (
            <>
              <Row label="API" value="online" ok />
              <Row label="Database" value={health.database} ok />
              <Row label="OpenAI" value={`${health.openai} (${health.model})`} ok={health.openai === 'configured'} />
            </>
          )}
        </ul>
      </div>
    </main>
  );
}

function Row({ label, value, ok }) {
  return (
    <li className="flex items-center justify-between rounded-lg bg-panel-2 px-3 py-2">
      <span className="text-muted">{label}</span>
      <span className={ok ? 'text-emerald-400' : 'text-amber-400'}>{value}</span>
    </li>
  );
}

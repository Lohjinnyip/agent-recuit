import { useCallback, useEffect, useState } from 'react';
import { Delete, KeyRound, Lock, Monitor, Smartphone } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, ErrorNote, Eyebrow, Panel, Skeleton, cx } from '../components/ui.jsx';
import { formatDateTime, timeAgo } from '../lib/format.js';
import { api } from '../api/client.js';

const PIN_LENGTH = 4;

// Who is signed in to this account, behind a PIN. The server only answers a session that has
// entered the PIN in the last few minutes. Leaving the page locks it again.
export default function LoginDetails() {
  const [state, setState] = useState('loading'); // loading | locked | unlocked
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  const check = useCallback(() => {
    api('/logins/status')
      .then((s) => {
        setStatus(s);
        setState(s.unlocked ? 'unlocked' : 'locked');
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    check();
    return () => {
      api('/logins/lock', { method: 'POST' }).catch(() => {});
    };
  }, [check]);

  const lockNow = () => {
    api('/logins/lock', { method: 'POST' }).catch(() => {});
    setState('locked');
  };

  return (
    <Page
      title="Login details"
      width="max-w-[860px]"
      actions={state === 'unlocked' && <Button size="sm" variant="ghost" icon={Lock} onClick={lockNow}>Lock</Button>}
    >
      <ErrorNote message={error} className="mb-6" />
      {state === 'loading' && !error && <Skeleton className="mx-auto mt-16 h-64 w-full max-w-sm" />}
      {state === 'locked' && <PinPad status={status} onUnlocked={() => setState('unlocked')} />}
      {state === 'unlocked' && <Sessions onLocked={() => setState('locked')} />}
    </Page>
  );
}

/* ---------- PIN ---------- */

function PinPad({ status, onUnlocked }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [shake, setShake] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(status?.retryInMs ? Date.now() + status.retryInMs : 0);
  const [now, setNow] = useState(Date.now());
  const cooling = cooldownUntil > now;

  useEffect(() => {
    if (!cooldownUntil) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= cooldownUntil) {
        setCooldownUntil(0);
        setMessage('');
      }
    }, 1000);
    return () => clearInterval(t);
  }, [cooldownUntil]);

  const submit = useCallback(
    async (value) => {
      setBusy(true);
      try {
        await api('/logins/unlock', { method: 'POST', body: { pin: value } });
        onUnlocked();
      } catch (err) {
        const d = err.data || {};
        if (d.code === 'PIN_COOLDOWN') {
          setCooldownUntil(Date.now() + d.retryInMs);
          setNow(Date.now());
          setMessage('Too many wrong PINs.');
        } else if (d.code === 'BAD_PIN') {
          setMessage(`Wrong PIN · ${d.attemptsLeft} ${d.attemptsLeft === 1 ? 'try' : 'tries'} left`);
        } else {
          setMessage(err.message);
        }
        setPin('');
        setShake((n) => n + 1);
      } finally {
        setBusy(false);
      }
    },
    [onUnlocked],
  );

  const press = useCallback(
    (digit) => {
      if (busy || cooling) return;
      setPin((p) => (p.length >= PIN_LENGTH ? p : p + digit));
    },
    [busy, cooling],
  );

  // Check as soon as the last digit is in.
  useEffect(() => {
    if (pin.length === PIN_LENGTH && !busy) submit(pin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);
  const back = useCallback(() => setPin((p) => p.slice(0, -1)), []);

  // Physical keyboard support.
  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, back]);

  if (status && !status.configured) {
    return (
      <Panel className="mx-auto mt-10 max-w-md p-6">
        <p className="text-[14px] font-medium text-fg">PIN not set up yet</p>
        <p className="mt-1 text-[14px] leading-relaxed text-fg-3">
          Run <code className="font-mono text-fg-2">npm run set-pin -w server -- 8888</code> and add VAULT_PIN_HASH to the server.
        </p>
      </Panel>
    );
  }

  const remaining = Math.max(0, cooldownUntil - now);
  const countdown = `${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}`;

  return (
    <div className="mx-auto flex max-w-xs flex-col items-center pt-6 sm:pt-12">
      <span className="grid size-12 place-items-center rounded-full border border-line-strong bg-raised">
        <KeyRound className="size-5 text-fg-2" strokeWidth={1.75} />
      </span>
      <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-fg">Enter your PIN</h2>
      <p className="mt-1 text-[14px] text-fg-3">Sign-in activity is locked.</p>

      <div key={shake} className={cx('mt-7 flex gap-3.5', shake > 0 && 'animate-shake')} aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={cx(
              'size-3.5 rounded-full border transition-colors duration-150',
              i < pin.length ? 'border-accent bg-accent' : 'border-line-strong bg-transparent',
            )}
          />
        ))}
      </div>

      <p className={cx('mt-4 h-5 text-[14px]', cooling || message ? 'text-[#e48b85]' : 'text-transparent')}>
        {cooling ? `${message || 'Locked.'} Try again in ${countdown}` : message || '.'}
      </p>

      <div className="mt-4 grid w-full grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} onClick={() => press(d)} disabled={busy || cooling}>{d}</Key>
        ))}
        <span />
        <Key onClick={() => press('0')} disabled={busy || cooling}>0</Key>
        <Key onClick={back} disabled={busy || cooling || !pin} label="Delete digit">
          <Delete className="size-5" strokeWidth={1.75} />
        </Key>
      </div>
    </div>
  );
}

function Key({ children, label, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid h-14 place-items-center rounded-xl border border-line bg-surface text-[22px] font-medium text-fg transition-[background-color,transform] duration-100 hover:bg-raised active:scale-[0.96] disabled:opacity-40"
      {...props}
    >
      {children}
    </button>
  );
}

/* ---------- Signed-in devices ---------- */

function Sessions({ onLocked }) {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/logins/sessions')
      .then(setSessions)
      .catch((err) => {
        if (err.data?.code === 'PIN_LOCKED') onLocked();
        else setError(err.message);
      });
  }, [onLocked]);

  return (
    <>
      <Eyebrow>Private</Eyebrow>
      <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-fg">Login details</h2>
      <p className="mt-1 mb-6 text-[14px] text-fg-3">
        {sessions ? `${sessions.length} ${sessions.length === 1 ? 'device is' : 'devices are'} signed in to this account.` : 'Devices signed in to this account.'}
        {' '}If you don't recognise one, change your password.
      </p>

      <ErrorNote message={error} className="mb-6" />

      {!sessions && !error && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {sessions && (
        <Panel className="divide-y divide-line">
          {sessions.map((s, i) => (
            <SessionRow key={i} session={s} />
          ))}
        </Panel>
      )}
    </>
  );
}

function SessionRow({ session }) {
  const { browser, os, mobile } = describeDevice(session.userAgent);
  const Icon = mobile ? Smartphone : Monitor;
  return (
    <div className="flex items-start gap-3.5 px-4 py-3.5">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-line-strong bg-raised">
        <Icon className="size-4 text-fg-2" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[14px] font-medium text-fg">{browser} on {os}</span>
          {session.current && (
            <span className="rounded-full border border-success/30 bg-success/10 px-2 py-px text-[12px] font-medium text-success">This device</span>
          )}
        </div>
        <div className="mt-0.5 text-[13px] text-fg-3">
          Signed in as {session.username} · {formatDateTime(session.signedInAt)} ({timeAgo(session.signedInAt)})
        </div>
        <div className="text-[13px] text-fg-4">Session ends {formatDateTime(session.expiresAt)}</div>
      </div>
    </div>
  );
}

/** "Chrome on Windows"-style labels from a user-agent string. */
function describeDevice(ua = '') {
  ua = ua || '';
  const os = /iPhone/.test(ua) ? 'iPhone'
    : /iPad/.test(ua) ? 'iPad'
    : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac'
    : /Linux/.test(ua) ? 'Linux'
    : 'unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /OPR\//.test(ua) ? 'Opera'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome'
    : /Safari/.test(ua) ? 'Safari'
    : /curl|node|python/i.test(ua) ? 'Script'
    : 'Unknown browser';
  return { browser, os, mobile: /Mobile|iPhone|Android/.test(ua) };
}

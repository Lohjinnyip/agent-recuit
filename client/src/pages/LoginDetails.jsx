import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Delete, ExternalLink, Eye, EyeOff, KeyRound, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { Button, Empty, ErrorNote, Eyebrow, Field, IconButton, Input, Panel, Skeleton, Textarea, cx } from '../components/ui.jsx';
import { api } from '../api/client.js';

const PIN_LENGTH = 4;

// Saved job-site logins behind a PIN. The server keeps them encrypted and only returns them
// to a session that has entered the PIN in the last few minutes. Leaving the page locks it again.
export default function LoginDetails() {
  const [state, setState] = useState('loading'); // loading | locked | unlocked
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  const check = useCallback(() => {
    api('/vault/status')
      .then((s) => {
        setStatus(s);
        setState(s.unlocked ? 'unlocked' : 'locked');
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    check();
    return () => {
      api('/vault/lock', { method: 'POST' }).catch(() => {});
    };
  }, [check]);

  const lockNow = () => {
    api('/vault/lock', { method: 'POST' }).catch(() => {});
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
      {state === 'unlocked' && <Entries onLocked={() => setState('locked')} />}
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
        await api('/vault/unlock', { method: 'POST', body: { pin: value } });
        onUnlocked();
      } catch (err) {
        const d = err.data || {};
        if (d.code === 'VAULT_COOLDOWN') {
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
          Run <code className="font-mono text-fg-2">npm run set-pin -w server -- 8888</code> and add VAULT_PIN_HASH and VAULT_KEY to the server.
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
      <p className="mt-1 text-[14px] text-fg-3">Your saved logins are locked.</p>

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

/* ---------- Entries ---------- */

const BLANK = { site: '', url: '', username: '', password: '', notes: '' };

function Entries({ onLocked }) {
  const toast = useToast();
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // entry or BLANK

  // Any 423 means the unlock window has run out.
  const call = useCallback(
    async (...args) => {
      try {
        return await api(...args);
      } catch (err) {
        if (err.data?.code === 'VAULT_LOCKED') onLocked();
        throw err;
      }
    },
    [onLocked],
  );

  useEffect(() => {
    call('/vault/entries').then(setEntries).catch((e) => setError(e.message));
  }, [call]);

  async function save(entry) {
    const saved = entry.id
      ? await call(`/vault/entries/${entry.id}`, { method: 'PUT', body: entry })
      : await call('/vault/entries', { method: 'POST', body: entry });
    setEntries((list) => [saved, ...list.filter((e) => e.id !== saved.id)]);
    setEditing(null);
    toast({ title: entry.id ? 'Login updated' : 'Login saved', tone: 'success' });
  }

  async function remove(entry) {
    if (!window.confirm(`Delete the login for ${entry.site}?`)) return;
    try {
      await call(`/vault/entries/${entry.id}`, { method: 'DELETE' });
      setEntries((list) => list.filter((e) => e.id !== entry.id));
      toast({ title: 'Login deleted', description: entry.site });
    } catch (e) {
      toast({ title: 'Delete failed', description: e.message, tone: 'error' });
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Private</Eyebrow>
          <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-fg">Login details</h2>
          <p className="mt-1 text-[14px] text-fg-3">Encrypted on the server. Locks when you leave this page or after 5 idle minutes.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setEditing(BLANK)}>Add login</Button>
      </div>

      <ErrorNote message={error} className="mb-6" />

      {!entries && !error && (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}

      {entries?.length === 0 && (
        <Panel>
          <Empty
            title="No logins saved yet"
            description="Save your JobStreet, LinkedIn, Maukerja or other job-site logins here so they're in one place."
            action={<Button icon={Plus} onClick={() => setEditing(BLANK)}>Add your first login</Button>}
          />
        </Panel>
      )}

      {entries?.length > 0 && (
        <div className="space-y-3">
          {entries.map((e) => (
            <EntryCard key={e.id} entry={e} onEdit={() => setEditing(e)} onDelete={() => remove(e)} />
          ))}
        </div>
      )}

      {editing && <EntryForm initial={editing} onSave={save} onClose={() => setEditing(null)} />}
    </>
  );
}

function EntryCard({ entry, onEdit, onDelete }) {
  const [reveal, setReveal] = useState(false);
  const href = entry.url && (/^https?:\/\//i.test(entry.url) ? entry.url : `https://${entry.url}`);

  return (
    <Panel className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[16px] font-medium text-fg">{entry.site}</h3>
          {href && (
            <a href={href} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[13px] text-accent-fg hover:underline">
              <span className="truncate">{entry.url.replace(/^https?:\/\//i, '')}</span>
              <ExternalLink className="size-3 shrink-0" />
            </a>
          )}
        </div>
        <div className="-mr-1.5 -mt-1 flex shrink-0">
          <IconButton icon={Pencil} label="Edit" onClick={onEdit} />
          <IconButton icon={Trash2} label="Delete" onClick={onDelete} className="hover:text-danger" />
        </div>
      </div>

      <dl className="mt-3 divide-y divide-line rounded-md border border-line bg-canvas">
        {entry.username && <Row label="Username" value={entry.username} />}
        {entry.password && (
          <Row
            label="Password"
            value={entry.password}
            display={reveal ? entry.password : '•'.repeat(Math.min(entry.password.length, 12))}
            mono
            extra={<IconButton icon={reveal ? EyeOff : Eye} label={reveal ? 'Hide' : 'Show'} onClick={() => setReveal((r) => !r)} />}
          />
        )}
      </dl>
      {entry.notes && <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-fg-3">{entry.notes}</p>}
    </Panel>
  );
}

function Row({ label, value, display, mono, extra }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex items-center gap-3 py-1 pr-1 pl-3">
      <dt className="w-20 shrink-0 text-xs text-fg-3">{label}</dt>
      <dd className={cx('min-w-0 flex-1 truncate text-[14px] text-fg', mono && 'font-mono')}>{display ?? value}</dd>
      {extra}
      <IconButton icon={copied ? Check : Copy} label={copied ? 'Copied' : 'Copy'} onClick={copy} className={copied ? 'text-success' : undefined} />
    </div>
  );
}

function EntryForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState(initial);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={initial.id ? `Edit ${initial.site}` : 'Add login'}
      description="Only you can see this, after entering your PIN."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="login-form" loading={busy}>Save</Button>
        </>
      }
    >
      <form id="login-form" onSubmit={submit} className="space-y-4">
        <ErrorNote message={error} />
        <Field label="Site">
          <Input autoFocus required value={form.site} onChange={set('site')} placeholder="JobStreet" />
        </Field>
        <Field label="Link">
          <Input value={form.url} onChange={set('url')} placeholder="https://my.jobstreet.com" inputMode="url" />
        </Field>
        <Field label="Username or email">
          <Input value={form.username} onChange={set('username')} autoComplete="off" />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete="new-password" className="pr-9" />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 grid w-9 place-items-center text-fg-3 hover:text-fg"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Field label="Notes">
          <Textarea rows={3} value={form.notes} onChange={set('notes')} placeholder="Security question, recovery email, etc." />
        </Field>
      </form>
    </Modal>
  );
}

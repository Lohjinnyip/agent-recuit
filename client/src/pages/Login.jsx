import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck, Sparkles, Target } from 'lucide-react';
import { api } from '../api/client.js';
import { cx } from '../components/ui.jsx';

const FEATURES = [
  { icon: Target, title: 'Scored against your real profile', text: 'Every role is read like a hiring manager would, with the gaps stated plainly.' },
  { icon: Sparkles, title: 'Tailored, never invented', text: 'Resumes and cover letters only reword what you have actually done.' },
  { icon: ShieldCheck, title: 'You stay in control', text: 'Nothing is ever submitted to an employer without your approval.' },
];

export default function Login({ onSignedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); // { message, detail }
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [shake, setShake] = useState(0);
  const passwordRef = useRef(null);

  const locked = lockedUntil > now;

  // Live countdown while sign-in is locked.
  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= lockedUntil) {
        setLockedUntil(0);
        setError(null);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);

  async function submit(e) {
    e.preventDefault();
    if (loading || locked) return;
    setLoading(true);
    setError(null);
    try {
      const user = await api('/auth/login', { method: 'POST', body: { username, password, remember } });
      onSignedIn(user);
    } catch (err) {
      const d = err.data || {};
      if (d.code === 'LOCKED') {
        setLockedUntil(Date.now() + (d.retryInMs || 0));
        setNow(Date.now());
        setError({ message: 'Sign-in is temporarily locked', detail: 'Too many incorrect attempts.' });
      } else if (d.code === 'BAD_CREDENTIALS') {
        setError({
          message: 'Incorrect username or password',
          detail: d.attemptsLeft != null && d.attemptsLeft <= 3 ? `${d.attemptsLeft} attempt${d.attemptsLeft === 1 ? '' : 's'} left before a 15-minute lock.` : null,
        });
        setPassword('');
        passwordRef.current?.focus();
      } else {
        setError({ message: err.message || 'Could not reach the server', detail: d.code ? null : 'Check that the app is running (npm run dev).' });
      }
      setShake((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  const remaining = Math.max(0, lockedUntil - now);
  const countdown = `${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}`;

  return (
    <div className="grid min-h-full bg-canvas lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-line bg-sidebar lg:flex lg:flex-col">
        <div aria-hidden className="login-grid absolute inset-0 opacity-60" />
        <div aria-hidden className="absolute -top-40 -left-32 size-[560px] rounded-full bg-accent/[0.14] blur-[120px]" />
        <div aria-hidden className="absolute -bottom-48 right-[-120px] size-[420px] rounded-full bg-[#2a9f93]/[0.08] blur-[110px]" />

        <div className="relative flex flex-1 flex-col justify-between p-12 xl:p-16">
          <Brand />

          <div className="max-w-md">
            <p className="font-mono text-[12px] tracking-[0.12em] text-fg-3 uppercase">Private workspace</p>
            <h1 className="mt-4 text-[44px] leading-[1.05] font-semibold tracking-[-0.035em] text-fg xl:text-[52px]">
              Your job search,
              <br />
              <span className="bg-gradient-to-r from-fg via-[#d6d0fb] to-accent-fg bg-clip-text text-transparent">run like a product.</span>
            </h1>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-fg-2">
              Discover roles, see honestly how you match, and prepare every application from one place.
            </p>

            <ul className="mt-12 space-y-6">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong bg-surface/80 text-fg-2 backdrop-blur">
                    <Icon className="size-4" strokeWidth={1.75} />
                  </span>
                  <span>
                    <span className="block text-[14px] font-medium text-fg">{title}</span>
                    <span className="mt-0.5 block text-[14px] leading-relaxed text-fg-3">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-fg-4">© {new Date().getFullYear()} Recruiter Agent · Built by Danson Har</p>
        </div>
      </aside>

      {/* Sign-in form */}
      <main className="relative flex items-center justify-center px-5 py-12 sm:px-10">
        <div aria-hidden className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-accent/[0.05] to-transparent lg:hidden" />

        <div className="animate-enter relative w-full max-w-[380px]">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>

          <div className="mb-8">
            <h2 className="text-[28px] font-semibold tracking-[-0.025em] text-fg">Welcome back</h2>
            <p className="mt-1.5 text-[15px] text-fg-3">Sign in to your private workspace.</p>
          </div>

          <form key={shake} onSubmit={submit} className={cx('space-y-4', shake > 0 && 'animate-shake')} noValidate>
            <Field label="Username" htmlFor="username">
              <input
                id="username"
                autoComplete="username"
                autoFocus
                required
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={locked}
                className={inputClass}
                placeholder="Your username"
              />
            </Field>

            <Field label="Password" htmlFor="password">
              <div className="relative">
                <input
                  id="password"
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={locked}
                  className={cx(inputClass, 'pr-11')}
                  placeholder="••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-fg-3 transition-colors hover:bg-raised hover:text-fg"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[14px] text-fg-2 select-none">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="peer sr-only" />
              <span className="grid size-4 place-items-center rounded border border-line-strong bg-canvas transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40">
                <svg viewBox="0 0 12 12" className={cx('size-2.5 text-white transition-opacity', remember ? 'opacity-100' : 'opacity-0')}>
                  <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              Keep me signed in on this device
            </label>

            {error && (
              <div role="alert" className="animate-fade flex gap-3 rounded-lg border border-danger/25 bg-danger/[0.07] px-3.5 py-3">
                <Lock className="mt-0.5 size-4 shrink-0 text-danger" />
                <div className="text-[14px] leading-snug">
                  <p className="font-medium text-[#ef9a94]">{error.message}</p>
                  {locked ? (
                    <p className="mt-0.5 text-fg-3">
                      Try again in <span className="tabular font-mono text-fg-2">{countdown}</span>
                    </p>
                  ) : (
                    error.detail && <p className="mt-0.5 text-fg-3">{error.detail}</p>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || locked || !username || !password}
              className="group relative mt-2 flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-accent text-[15px] font-medium text-white shadow-[0_8px_24px_-8px_rgb(139_124_246/0.6),inset_0_1px_0_rgb(255_255_255/0.18)] transition-[background-color,transform,opacity] duration-150 hover:bg-[#9a8cf8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Signing in
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-10 flex items-start gap-2.5 border-t border-line pt-6 text-xs leading-relaxed text-fg-4">
            <ShieldCheck className="mt-px size-3.5 shrink-0" />
            <p>Private, single-user workspace. Sessions are verified on the server, and repeated failed attempts lock sign-in for 15 minutes.</p>
          </div>
        </div>
      </main>
    </div>
  );
}

const inputClass =
  'h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-[15px] text-fg placeholder:text-fg-4 outline-none transition-[border-color,box-shadow,background-color] duration-150 hover:border-[#36363d] focus:border-accent/70 focus:bg-[#131316] focus:ring-4 focus:ring-accent/15 disabled:opacity-50';

function Field({ label, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-[14px] font-medium text-fg-2">
        {label}
      </label>
      {children}
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 24 24" className="size-8" aria-hidden>
        <rect width="24" height="24" rx="6" fill="var(--color-fg)" />
        <path d="M7 17V7h5.2a3.1 3.1 0 0 1 .6 6.15L16.5 17" fill="none" stroke="var(--color-canvas)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[16px] font-semibold tracking-tight text-fg">Recruiter Agent</span>
    </div>
  );
}

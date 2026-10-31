import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Briefcase, FileText, LayoutDashboard, Menu, Radar, Sparkles, UserRound, X } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/jobs', label: 'Job Tracker', icon: Briefcase },
  { to: '/discover', label: 'Discover', icon: Radar },
  { to: '/resume', label: 'Resume Studio', icon: FileText },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/profile', label: 'My Profile', icon: UserRound },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="min-h-full lg:pl-64">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/80 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-muted hover:bg-panel-2 hover:text-white" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-panel transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Brand />
          <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-muted hover:text-white lg:hidden" aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-accent/10 text-white ring-1 ring-inset ring-accent/25' : 'text-muted hover:bg-panel-2 hover:text-slate-200'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`size-4 ${isActive ? 'text-accent' : ''}`} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <ProfileChip />
      </aside>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent-2 shadow-lg shadow-accent/25">
        <Radar className="size-4 text-white" />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-white">Recruiter Agent</div>
        <div className="text-[11px] text-muted">AI career copilot</div>
      </div>
    </div>
  );
}

function ProfileChip() {
  const { data: profile } = useApi('/profile');
  if (!profile) return null;
  const initials = profile.name.split(' ').map((p) => p[0]).join('').slice(0, 2);
  return (
    <NavLink to="/profile" className="m-3 flex items-center gap-3 rounded-xl border border-line bg-panel-2 p-3 transition hover:border-accent/40">
      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent/80 to-accent-2/80 text-xs font-semibold text-white">
        {initials}
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-slate-100">{profile.name}</div>
        <div className="truncate text-xs text-muted">{profile.headline}</div>
      </div>
    </NavLink>
  );
}

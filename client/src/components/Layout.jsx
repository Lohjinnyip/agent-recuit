import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { FileText, Kanban, KeyRound, LayoutGrid, LogOut, Menu as MenuIcon, Search, Settings, Sparkles, UserRound, X } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from './AuthGate.jsx';
import { Tooltip, cx } from './ui.jsx';
import { initials } from '../lib/format.js';

const NAV = [
  {
    items: [
      { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
      { to: '/discover', label: 'Job Discovery', icon: Search },
      { to: '/jobs', label: 'Applications', icon: Kanban, count: 'jobs' },
      { to: '/resume', label: 'Resume Studio', icon: FileText },
      { to: '/assistant', label: 'AI Career Advisor', icon: Sparkles },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'My Profile', icon: UserRound },
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/logins', label: 'Login details', icon: KeyRound },
    ],
  },
];

const NavContext = createContext({ openNav: () => {} });

export default function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <NavContext.Provider value={{ openNav: () => setOpen(true) }}>
      <div className="min-h-full lg:pl-[232px]">
        {open && <div className="animate-fade fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setOpen(false)} />}
        <Sidebar open={open} onClose={() => setOpen(false)} pathname={location.pathname} />
        <main className="flex min-h-full flex-col">
          <Outlet />
        </main>
      </div>
    </NavContext.Provider>
  );
}

function Sidebar({ open, onClose, pathname }) {
  const { data: health, reload } = useApi('/health');
  const { data: profile } = useApi('/profile');
  const { user, signOut } = useAuth();

  // Keep the counts fresh as the user moves around.
  useEffect(() => {
    reload();
  }, [pathname, reload]);

  return (
    <aside
      className={cx(
        'fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col border-r border-line bg-sidebar transition-transform duration-200 ease-out lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <div className="flex h-12 items-center justify-between px-4">
        <Brand />
        <button onClick={onClose} className="rounded-md p-1 text-fg-3 hover:text-fg lg:hidden" aria-label="Close navigation">
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pt-3">
        {NAV.map((group, gi) => (
          <div key={gi}>
            {group.label && <div className="mb-1 px-2.5 text-[12px] font-medium text-fg-4">{group.label}</div>}
            <ul className="space-y-px">
              {group.items.map(({ to, label, icon: Icon, end, count }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cx(
                        'group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[14px] transition-colors duration-150',
                        isActive ? 'bg-raised font-medium text-fg' : 'text-fg-2 hover:bg-raised/60 hover:text-fg',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute inset-y-2 -left-2.5 w-0.5 rounded-r bg-accent" />}
                        <Icon className={cx('size-4 shrink-0', isActive ? 'text-fg' : 'text-fg-3 group-hover:text-fg-2')} strokeWidth={1.75} />
                        <span className="flex-1 truncate">{label}</span>
                        {count && health?.[count] > 0 && <span className="tabular font-mono text-[12px] text-fg-4">{health[count]}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {profile && (
        <div className="m-2.5 flex items-center gap-1">
          <NavLink to="/profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-2 transition-colors hover:bg-raised">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong bg-raised text-[12px] font-medium text-fg-2">
              {initials(profile.name)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-medium text-fg">{profile.name}</span>
              <span className="block truncate text-[12px] text-fg-3">Signed in as {user?.username}</span>
            </span>
          </NavLink>
          <Tooltip label="Sign out">
            <button onClick={signOut} aria-label="Sign out" className="grid size-8 place-items-center rounded-md text-fg-3 transition-colors hover:bg-raised hover:text-fg">
              <LogOut className="size-4" strokeWidth={1.75} />
            </button>
          </Tooltip>
        </div>
      )}
    </aside>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
        <rect width="24" height="24" rx="6" fill="var(--color-fg)" />
        <path d="M7 17V7h5.2a3.1 3.1 0 0 1 .6 6.15L16.5 17" fill="none" stroke="var(--color-canvas)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[14px] font-semibold tracking-tight text-fg">Recruiter Agent</span>
    </div>
  );
}

/* Every page renders inside <Page>: a sticky header bar + animated content area. */
export function Page({ title, actions, children, width = 'max-w-[1200px]', flush = false }) {
  const { openNav } = useContext(NavContext);
  const { pathname } = useLocation();
  return (
    <>
      <div className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-canvas/85 px-3 backdrop-blur-md sm:px-6">
        <button onClick={openNav} className="-ml-1 rounded-md p-1.5 text-fg-3 hover:bg-raised hover:text-fg lg:hidden" aria-label="Open navigation">
          <MenuIcon className="size-4" />
        </button>
        <h1 className="flex-1 truncate text-[14px] font-medium text-fg">{title}</h1>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </div>
      <div key={pathname} className={cx('animate-enter mx-auto w-full flex-1', !flush && 'px-4 py-6 sm:px-6 lg:py-8', width)}>
        {children}
      </div>
    </>
  );
}

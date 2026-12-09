import { useState } from 'react';
import { Link, useRouter } from '../lib/router';
import { useAuth, applyTheme } from '../lib/auth';
import { api } from '../lib/api';
import { Menu, MenuItem, cx } from './ui';

export const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/academic', label: 'Academic' },
  { to: '/career', label: 'Career' },
  { to: '/assessments', label: 'Assessments' },
  { to: '/progress', label: 'Progress' },
  { to: '/lyra', label: 'Lyra' },
];

function isActive(path, to) {
  return to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`);
}

export function ThemeToggle() {
  const { me, reloadMe } = useAuth();
  const dark = (typeof document !== 'undefined' && document.documentElement.dataset.theme) === 'dark';
  const [, force] = useState(0);
  const toggle = async () => {
    const next = dark ? 'light' : 'dark';
    applyTheme(next);
    force((n) => n + 1);
    if (me) {
      try {
        await api.patch('/settings/preferences', { theme: next });
        reloadMe();
      } catch {
        /* the local choice still applies */
      }
    }
  };
  return (
    <button onClick={toggle} className="glass flex h-9 w-9 items-center justify-center rounded-md" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
      <span aria-hidden="true">{dark ? '☀' : '☾'}</span>
    </button>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-medium">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="var(--primary-bg)" />
        <path d="M8 9l8 15 8-15" fill="none" stroke="var(--primary-fg)" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      Vantage
    </Link>
  );
}

export default function Shell({ children }) {
  const { path, navigate } = useRouter();
  const { me, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="glass sticky top-0 z-30 border-x-0 border-t-0">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Logo />
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                aria-current={isActive(path, n.to) ? 'page' : undefined}
                className={cx('rounded-md px-3 py-1.5 text-sm', isActive(path, n.to) ? 'bg-surface-2 font-medium' : 'text-muted hover:text-fg')}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Menu label={<span className="max-w-32 truncate">{me?.user?.name?.split(' ')[0] || 'Account'}</span>}>
              <MenuItem onClick={() => navigate('/profile')}>Profile</MenuItem>
              <MenuItem onClick={() => navigate('/settings')}>Settings</MenuItem>
              <MenuItem onClick={() => navigate('/academic/import')}>Import records</MenuItem>
              <MenuItem
                onClick={async () => {
                  await signOut();
                  navigate('/signin', { replace: true });
                }}
              >
                Sign out
              </MenuItem>
            </Menu>
            <button className="glass flex h-9 w-9 items-center justify-center rounded-md md:hidden" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              ☰
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-line px-4 py-2 md:hidden" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={cx('block rounded-md px-3 py-2 text-sm', isActive(path, n.to) ? 'bg-surface-2 font-medium' : 'text-muted')}>
                {n.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8">
        {children}
      </main>
    </div>
  );
}

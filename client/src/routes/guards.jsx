import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useMatches } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { Loading } from '@/components/app/kit';

function Opening() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <Loading label="Opening Vantage" />
    </div>
  );
}

// Root: page titles and #hash scrolling for links such as /career#projects.
export function RootLayout() {
  const matches = useMatches();
  const { hash, pathname } = useLocation();
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title;
  useEffect(() => {
    document.title = title ? `${title} · Vantage` : 'Vantage';
  }, [title]);
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const t = setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' }), 80);
    return () => clearTimeout(t);
  }, [hash, pathname]);
  return <Outlet />;
}

// Signed-out users go to sign-in, keeping where they were headed.
export function RequireAuth() {
  const { status, signedOutOnPurpose } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <Opening />;
  if (status === 'signed_out') {
    const next = !signedOutOnPurpose && loc.pathname !== '/' && loc.pathname !== '/dashboard' ? `?next=${encodeURIComponent(loc.pathname + loc.search + loc.hash)}` : '';
    return <Navigate to={`/sign-in${next}`} replace />;
  }
  return <Outlet />;
}

// With no target career, everything waits for onboarding except Academic Health and Project
// recommendations, which has its own "Choose a career to begin" state.
export function RequireCareer() {
  const { me } = useAuth();
  const { pathname } = useLocation();
  const open = pathname === '/academic' || pathname.startsWith('/academic/') || pathname === '/project-recommendations';
  if (me?.student?.needs_career && !open) return <Navigate to="/onboarding/career" replace />;
  return <Outlet />;
}

export function OnboardingGate() {
  const { me } = useAuth();
  if (!me?.student?.needs_career) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// Sign-in and sign-up are for signed-out users. Reset password works either way.
export function PublicOnly() {
  const { status, me } = useAuth();
  if (status === 'loading') return <Opening />;
  if (status === 'signed_in') return <Navigate to={me?.student?.needs_career ? '/onboarding/career' : '/dashboard'} replace />;
  return <Outlet />;
}

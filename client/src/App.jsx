import { useEffect } from 'react';
import { useAuth } from './lib/auth';
import { matchPath, useRouter } from './lib/router';
import { Loading } from './components/ui';
import Shell from './components/Shell';
import { SignIn, SignUp, ForgotPassword, ResetPassword } from './pages/Auth';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Academic from './pages/Academic';
import Import from './pages/Import';
import Career from './pages/Career';
import Assessments, { AttemptPage } from './pages/Assessments';
import Progress from './pages/Progress';
import Lyra from './pages/Lyra';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

const PUBLIC = [
  ['/signin', SignIn],
  ['/signup', SignUp],
  ['/forgot-password', ForgotPassword],
  ['/reset-password', ResetPassword],
];

const PRIVATE = [
  ['/', Dashboard, 'Dashboard'],
  ['/academic', Academic, 'Academic'],
  ['/academic/import', Import, 'Import records'],
  ['/career', Career, 'Career'],
  ['/assessments', Assessments, 'Assessments'],
  ['/assessments/attempts/:id', AttemptPage, 'Assessment'],
  ['/progress', Progress, 'Progress'],
  ['/lyra', Lyra, 'Lyra'],
  ['/profile', Profile, 'Profile'],
  ['/settings', Settings, 'Settings'],
];

function find(list, path) {
  for (const [pattern, Component, title] of list) {
    const params = matchPath(pattern, path);
    if (params) return { Component, params, title };
  }
  return null;
}

function Redirect({ to }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

function NotFound() {
  return (
    <div className="py-16">
      <h1 className="text-2xl">Page not found</h1>
      <p className="mt-2 text-sm text-muted">The page you opened does not exist. Use the navigation to continue.</p>
    </div>
  );
}

export default function App() {
  const { status, me } = useAuth();
  const { path, search } = useRouter();

  const pub = find(PUBLIC, path);
  const priv = find(PRIVATE, path);
  useEffect(() => {
    document.title = priv?.title ? `${priv.title} · Vantage` : 'Vantage';
  }, [priv?.title]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loading label="Opening Vantage" />
      </div>
    );
  }

  if (status === 'signed_out') {
    if (pub) return <pub.Component />;
    const next = path !== '/' ? `?next=${encodeURIComponent(path + search)}` : '';
    return <Redirect to={`/signin${next}`} />;
  }

  // Signed in.
  if (pub && path !== '/reset-password') return <Redirect to="/" />;
  if (me?.student?.needs_career && path !== '/onboarding' && path !== '/settings') return <Redirect to="/onboarding" />;
  if (path === '/onboarding') return me?.student?.needs_career ? <Onboarding /> : <Redirect to="/" />;
  if (pub) return <pub.Component />;

  return <Shell>{priv ? <priv.Component params={priv.params} /> : <NotFound />}</Shell>;
}

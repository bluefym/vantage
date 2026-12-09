import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Link, useQuery, useRouter } from '../lib/router';
import { checkEmail, checkPassword, checkUsername, signUpErrors, checkConfirm } from '../lib/rules';
import { Button, ErrorNote, Input } from '../components/ui';
import { Logo, ThemeToggle } from '../components/Shell';

function AuthFrame({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pb-16 pt-8 sm:pt-16">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6 rounded-lg border border-line bg-surface p-6">{children}</div>
          {footer && <div className="mt-4 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

const set = (setter) => (k) => (e) => setter((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

export function SignIn() {
  const { signIn } = useAuth();
  const { navigate } = useRouter();
  const q = useQuery();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const on = set(setForm);

  const submit = async (e) => {
    e.preventDefault();
    const fe = {};
    if (!form.identifier.trim()) fe.identifier = 'Enter your username or email.';
    if (!form.password) fe.password = 'Enter your password.';
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    setError(null);
    try {
      const me = await signIn(form);
      navigate(me.student.needs_career ? '/onboarding' : q.next || '/', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title="Sign in"
      subtitle="Track your academic health and career readiness in one place."
      footer={
        <>
          New to Vantage?{' '}
          <Link to="/signup" className="font-medium text-fg underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {q.reset === 'done' && <p className="text-sm text-ok">Password updated. Sign in with your new password.</p>}
        <ErrorNote error={error} />
        <Input label="Username or email" autoComplete="username" value={form.identifier} onChange={on('identifier')} error={errors.identifier} autoFocus />
        <Input label="Password" type="password" autoComplete="current-password" value={form.password} onChange={on('password')} error={errors.password} />
        <Button type="submit" loading={busy}>
          Sign in
        </Button>
        <Link to="/forgot-password" className="text-center text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          Forgot your password?
        </Link>
      </form>
    </AuthFrame>
  );
}

function useAvailability(field, value, check) {
  const [state, setState] = useState(null);
  useEffect(() => {
    const v = value.trim();
    if (!v || check(v)) return setState(null);
    setState('checking');
    const t = setTimeout(async () => {
      try {
        const r = await api.get(`/auth/availability?${field}=${encodeURIComponent(v)}`);
        setState(r[field]?.available ? 'available' : 'taken');
      } catch {
        setState(null);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [field, value, check]);
  return state;
}

export function SignUp() {
  const { signUp } = useAuth();
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', confirm_password: '' });
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const on = set(setForm);
  const userState = useAvailability('username', form.username, checkUsername);
  const emailState = useAvailability('email', form.email, checkEmail);

  const local = signUpErrors(form);
  const show = (k) => (touched[k] ? local[k] : null) || serverErrors[k];
  if (userState === 'taken' && !local.username) local.username = 'That username is taken.';
  if (emailState === 'taken' && !local.email) local.email = 'An account with that email already exists.';
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, username: true, email: true, password: true, confirm_password: true });
    if (Object.keys(local).length) return;
    setBusy(true);
    setError(null);
    try {
      await signUp(form);
      navigate('/onboarding', { replace: true });
    } catch (err) {
      setServerErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const hint = (s, ok) => (s === 'checking' ? 'Checking…' : s === 'available' ? ok : undefined);

  return (
    <AuthFrame
      title="Create your account"
      subtitle="You will choose your target role on the next screen."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-fg underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <ErrorNote error={error} />
        <Input label="Full name" autoComplete="name" value={form.name} onChange={on('name')} onBlur={blur('name')} error={show('name')} autoFocus />
        <Input
          label="Username"
          autoComplete="username"
          value={form.username}
          onChange={on('username')}
          onBlur={blur('username')}
          error={show('username') || (userState === 'taken' ? 'That username is taken.' : null)}
          hint={hint(userState, 'Username is available.') || '3 to 30 letters, numbers, underscores or dots.'}
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={on('email')}
          onBlur={blur('email')}
          error={show('email') || (emailState === 'taken' ? 'An account with that email already exists.' : null)}
          hint={hint(emailState, 'Email is available.')}
        />
        <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={on('password')} onBlur={blur('password')} error={show('password')} hint="At least 8 characters." />
        <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm_password} onChange={on('confirm_password')} onBlur={blur('confirm_password')} error={show('confirm_password')} />
        <Button type="submit" loading={busy}>
          Create account
        </Button>
      </form>
    </AuthFrame>
  );
}

export function ForgotPassword() {
  const [identifier, setIdentifier] = useState('');
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return setError(new Error('Enter your username or email.'));
    setBusy(true);
    setError(null);
    try {
      const r = await api.post('/auth/password-reset/request', { identifier });
      setDone(r.message);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthFrame title="Reset your password" subtitle="We will email a single-use link to the address on your account." footer={<Link to="/signin" className="underline-offset-4 hover:underline">Back to sign in</Link>}>
      {done ? (
        <p className="text-sm">{done}</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <ErrorNote error={error} />
          <Input label="Username or email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoFocus />
          <Button type="submit" loading={busy}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPassword() {
  const { token } = useQuery();
  const { navigate } = useRouter();
  const [form, setForm] = useState({ password: '', confirm_password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const on = set(setForm);
  const submit = async (e) => {
    e.preventDefault();
    const fe = { password: checkPassword(form.password), confirm_password: checkConfirm(form.password, form.confirm_password) };
    const clean = Object.fromEntries(Object.entries(fe).filter(([, v]) => v));
    setErrors(clean);
    if (Object.keys(clean).length) return;
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/password-reset/confirm', { token, ...form });
      navigate('/signin?reset=done', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  if (!token) {
    return (
      <AuthFrame title="Reset link needed">
        <p className="text-sm text-muted">Open the link from your email, or request a new one.</p>
        <Link to="/forgot-password" className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline">
          Request a new link
        </Link>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Choose a new password">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <ErrorNote error={error} />
        <Input label="New password" type="password" autoComplete="new-password" value={form.password} onChange={on('password')} error={errors.password} hint="At least 8 characters." autoFocus />
        <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm_password} onChange={on('confirm_password')} error={errors.confirm_password} />
        <Button type="submit" loading={busy}>
          Update password
        </Button>
      </form>
    </AuthFrame>
  );
}

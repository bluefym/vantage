import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRouter, useSearch } from '@/routes/hooks';
import { checkEmail, checkUsername } from '@/lib/validation/rules';
import { resetConfirmSchema, resetRequestSchema, signInSchema, signUpSchema } from '@/lib/validation/schemas';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { AlertBox, Button } from '@/components/app/kit';
import { TextField, applyServerErrors } from '@/components/app/FormFields';
import { Logo } from '@/components/layout/Logo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

function AuthFrame({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Logo to="/sign-in" />
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:pt-16">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-medium">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          <Card className="mt-6 py-6">
            <CardContent className="px-6">{children}</CardContent>
          </Card>
          {footer && <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

const linkCls = 'font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline';

// ---- Sign in --------------------------------------------------------------------------------

export function SignIn() {
  const { signIn } = useAuth();
  const { navigate } = useRouter();
  const q = useSearch();
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { identifier: '', password: '' } });

  // Failures are generic ("Username or password is incorrect"); a lockout says how long to wait.
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const me = await signIn(values);
      navigate(me.student.needs_career ? '/onboarding/career' : q.next || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.status === 429 ? err : new Error(err.status >= 500 ? err.message : 'Username, email or password is incorrect.'));
    }
  });

  return (
    <AuthFrame
      title="Sign in"
      subtitle="Track your academic health and career readiness in one place."
      footer={
        <>
          New to Vantage?{' '}
          <Link to="/sign-up" className={linkCls}>
            Create an account
          </Link>
        </>
      }
    >
      <Form {...form}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {q.reset === 'done' && <AlertBox tone="ok" title="Password updated. Sign in with your new password." />}
          {error && <AlertBox tone={error.status === 429 ? 'watch' : 'risk'} title={error.message} />}
          <TextField control={form.control} name="identifier" label="Username or email" autoComplete="username" autoFocus />
          <TextField control={form.control} name="password" label="Password" type="password" autoComplete="current-password" />
          <Button type="submit" loading={form.formState.isSubmitting}>
            Sign in
          </Button>
          <Link to="/reset-password" className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:underline">
            Forgot your password?
          </Link>
        </form>
      </Form>
    </AuthFrame>
  );
}

// ---- Sign up --------------------------------------------------------------------------------

function useDebounced(value, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Live availability: checked 400 ms after typing stops, only once the value is well formed.
function useAvailability(field, raw, check) {
  const value = (raw || '').trim();
  const debounced = useDebounced(value);
  const valid = Boolean(debounced) && !check(debounced);
  const q = useApiQuery(valid ? `/auth/availability?${field}=${encodeURIComponent(debounced)}` : null, { staleTime: 60_000, placeholderData: undefined });
  if (!value || check(value)) return null;
  if (debounced !== value || q.isFetching) return 'checking';
  if (!q.data) return null;
  return q.data[field]?.available ? 'available' : 'taken';
}

function AvailabilityField({ control, name, label, state, okText, takenText, description, ...inputProps }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...field} {...inputProps} aria-invalid={Boolean(fieldState.error) || state === 'taken' || undefined} />
          </FormControl>
          {!fieldState.error && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
              {state === 'checking' && (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Checking
                </>
              )}
              {state === 'available' && (
                <>
                  <Check className="size-3.5" aria-hidden="true" /> {okText}
                </>
              )}
              {state === 'taken' && <span className="text-destructive">{takenText}</span>}
              {!state && description}
            </p>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SignUp() {
  const { signUp } = useAuth();
  const { navigate } = useRouter();
  const [error, setError] = useState(null);
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    mode: 'onTouched',
    defaultValues: { name: '', username: '', email: '', password: '', confirm_password: '' },
  });
  const [username, email] = useWatch({ control: form.control, name: ['username', 'email'] });
  const userState = useAvailability('username', username, checkUsername);
  const emailState = useAvailability('email', email, checkEmail);

  const submit = form.handleSubmit(async (values) => {
    if (userState === 'taken' || emailState === 'taken') return;
    setError(null);
    try {
      await signUp(values);
      navigate('/onboarding/career', { replace: true });
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });

  return (
    <AuthFrame
      title="Create your account"
      subtitle="You will choose your target career on the next screen."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" className={linkCls}>
            Sign in
          </Link>
        </>
      }
    >
      <Form {...form}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && !Object.keys(error.fields || {}).length && <AlertBox tone="risk" title={error.message} />}
          <TextField control={form.control} name="name" label="Full name" autoComplete="name" autoFocus />
          <AvailabilityField
            control={form.control}
            name="username"
            label="Username"
            autoComplete="username"
            state={userState}
            okText="Username is available."
            takenText="That username is taken."
            description="3 to 30 letters, numbers, underscores or dots."
          />
          <AvailabilityField control={form.control} name="email" label="Email" type="email" autoComplete="email" state={emailState} okText="Email is available." takenText="An account with that email already exists." />
          <TextField control={form.control} name="password" label="Password" type="password" autoComplete="new-password" description="At least 8 characters." />
          <TextField control={form.control} name="confirm_password" label="Confirm password" type="password" autoComplete="new-password" />
          <Button type="submit" loading={form.formState.isSubmitting}>
            Create account
          </Button>
        </form>
      </Form>
    </AuthFrame>
  );
}

// ---- Reset password: request a link with either identifier, or set a new password ------------

function RequestReset() {
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(resetRequestSchema), defaultValues: { identifier: '' } });
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const r = await api.post('/auth/password-reset/request', values);
      setDone(r.message || 'If an account matches, a reset link is on its way.');
    } catch (err) {
      setError(err);
    }
  });
  return (
    <AuthFrame
      title="Reset your password"
      subtitle="Enter your username or email. We will send a single-use link to the address on your account."
      footer={
        <Link to="/sign-in" className={linkCls}>
          Back to sign in
        </Link>
      }
    >
      {done ? (
        <p className="text-sm" role="status">
          {done}
        </p>
      ) : (
        <Form {...form}>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            {error && <AlertBox tone="risk" title={error.message} />}
            <TextField control={form.control} name="identifier" label="Username or email" autoComplete="username" autoFocus />
            <Button type="submit" loading={form.formState.isSubmitting}>
              Send reset link
            </Button>
          </form>
        </Form>
      )}
    </AuthFrame>
  );
}

function ConfirmReset({ token }) {
  const { navigate } = useRouter();
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(resetConfirmSchema), defaultValues: { password: '', confirm_password: '' } });
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await api.post('/auth/password-reset/confirm', { token, ...values });
      navigate('/sign-in?reset=done', { replace: true });
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    }
  });
  return (
    <AuthFrame title="Choose a new password">
      <Form {...form}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && (
            <AlertBox
              tone="risk"
              title={error.message}
              action={
                <Link to="/reset-password" className={linkCls}>
                  Request a new link
                </Link>
              }
            />
          )}
          <TextField control={form.control} name="password" label="New password" type="password" autoComplete="new-password" description="At least 8 characters." autoFocus />
          <TextField control={form.control} name="confirm_password" label="Confirm password" type="password" autoComplete="new-password" />
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update password
          </Button>
        </form>
      </Form>
    </AuthFrame>
  );
}

export function ResetPassword() {
  const { token } = useSearch();
  return token ? <ConfirmReset token={token} /> : <RequestReset />;
}

import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { checkEmail, checkUsername } from '@shared/validation/rules';
import { resetRequestSchema, signInSchema, signUpSchema } from '@shared/validation/schemas';
import { PASSWORD_INPUT, TextField, USERNAME_INPUT, applyServerErrors } from '@/components/form';
import { AuthFrame } from '@/components/layout';
import { ServerAddress } from '@/components/ServerAddress';
import { AlertBox, Button, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApiQuery } from '@/lib/queries';
import { api } from '@/lib/session';

// After signing in or up, the guards in app/_layout.jsx open the right page.

export function SignIn() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { identifier: '', password: '' } });

  // Failures are generic; a lockout says how long to wait, and connection problems say so.
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await signIn(values);
    } catch (err) {
      const specific = !err.status || err.status === 429 || err.status >= 500;
      setError(specific ? err : new Error('Username, email or password is incorrect.'));
    }
  });

  return (
    <AuthFrame
      title="Sign in"
      subtitle="Track your academic health and career readiness in one place."
      footer={
        <Button variant="link" onPress={() => router.push('/sign-up')}>
          New to Vantage? Create an account
        </Button>
      }
    >
      {error && <AlertBox tone={error.status === 429 ? 'watch' : 'risk'} title={error.message} />}
      <ServerAddress />
      <TextField control={form.control} name="identifier" label="Username or email" {...USERNAME_INPUT} />
      <TextField control={form.control} name="password" label="Password" {...PASSWORD_INPUT} autoComplete="current-password" onSubmitEditing={submit} />
      <Button onPress={submit} loading={form.formState.isSubmitting}>
        Sign in
      </Button>
      <Button variant="link" onPress={() => router.push('/reset-password')}>
        Forgot your password?
      </Button>
    </AuthFrame>
  );
}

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

const availabilityProps = (state, { okText, takenText, hint }) => ({
  hint: { checking: 'Checking', available: okText }[state] || hint,
  error: state === 'taken' ? takenText : undefined,
});

export function SignUp() {
  const { signUp } = useAuth();
  const router = useRouter();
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
        <Button variant="link" onPress={() => router.back()}>
          Already have an account? Sign in
        </Button>
      }
    >
      {error && !Object.keys(error.fields || {}).length && <AlertBox tone="risk" title={error.message} />}
      <TextField control={form.control} name="name" label="Full name" autoComplete="name" autoCapitalize="words" />
      <TextField
        control={form.control}
        name="username"
        label="Username"
        {...USERNAME_INPUT}
        {...availabilityProps(userState, { okText: 'Username is available.', takenText: 'That username is taken.', hint: '3 to 30 letters, numbers, underscores or dots.' })}
      />
      <TextField
        control={form.control}
        name="email"
        label="Email"
        {...USERNAME_INPUT}
        autoComplete="email"
        keyboardType="email-address"
        {...availabilityProps(emailState, { okText: 'Email is available.', takenText: 'An account with that email already exists.' })}
      />
      <TextField control={form.control} name="password" label="Password" {...PASSWORD_INPUT} autoComplete="new-password" hint="At least 8 characters." />
      <TextField control={form.control} name="confirm_password" label="Confirm password" {...PASSWORD_INPUT} autoComplete="new-password" onSubmitEditing={submit} />
      <Button onPress={submit} loading={form.formState.isSubmitting}>
        Create account
      </Button>
    </AuthFrame>
  );
}

// Asks for a link. The link itself opens the web page, where the new password is set.
export function ResetPassword() {
  const router = useRouter();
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
        <Button variant="link" onPress={() => router.back()}>
          Back to sign in
        </Button>
      }
    >
      {done ? (
        <Txt size="sm" accessibilityLiveRegion="polite">
          {done}
        </Txt>
      ) : (
        <>
          {error && <AlertBox tone="risk" title={error.message} />}
          <TextField control={form.control} name="identifier" label="Username or email" {...USERNAME_INPUT} onSubmitEditing={submit} />
          <Button onPress={submit} loading={form.formState.isSubmitting}>
            Send reset link
          </Button>
        </>
      )}
    </AuthFrame>
  );
}

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { useAuth } from '@/features/auth/AuthProvider';
import { useApi, useDataChanged, CAREER_SECTIONS } from '@/lib/api/queries';
import { useRouter } from '@/routes/hooks';
import { humanise } from '@/lib/format';
import { Button, ErrorNote, Loading, cx } from '@/components/app/kit';
import { Logo } from '@/components/layout/Logo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

// Role picker. Used for onboarding and again from Career to change role.
export function RolePicker({ currentId, onDone, submitLabel = 'Continue' }) {
  const { data, error, loading, reload } = useApi('/career/roles');
  const changed = useDataChanged();
  const [selected, setSelected] = useState(currentId || null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  if (loading && !data) return <Loading label="Loading roles" />;
  if (error) return <ErrorNote error={error} onRetry={reload} />;

  const save = async () => {
    setBusy(true);
    setSaveError(null);
    try {
      await api.post('/career/role', { role_id: selected });
      changed(['/career', '/assessments', '/dashboard', '/progress', '/settings', '/recommendations', '/project-recommendations'], CAREER_SECTIONS);
      await onDone?.(selected);
    } catch (err) {
      setSaveError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Target career" className="grid gap-3 sm:grid-cols-2">
        {data.roles.map((r) => (
          <button
            key={r.id}
            role="radio"
            aria-checked={selected === r.id}
            onClick={() => setSelected(r.id)}
            className={cx('rounded-lg border bg-card p-4 text-left transition-colors', selected === r.id ? 'border-foreground ring-1 ring-foreground' : 'border-border hover:border-muted-foreground')}
          >
            <p className="font-medium">{r.name}</p>
            {r.description && <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>}
            <p className="mt-3 text-xs text-muted-foreground">
              {r.requirements.length} required skills · {r.requirements.slice(0, 4).map((q) => q.name).join(', ')}
              {r.requirements.length > 4 ? '…' : ''}
            </p>
            {selected === r.id && (
              <ul className="mt-3 grid gap-1 text-xs">
                {r.requirements.map((q) => (
                  <li key={q.skill_id} className="flex justify-between gap-2">
                    <span>{q.name}</span>
                    <span className="text-muted-foreground">{humanise(q.required_level)}</span>
                  </li>
                ))}
              </ul>
            )}
          </button>
        ))}
      </div>
      <ErrorNote error={saveError} />
      <div className="flex justify-end">
        <Button onClick={save} disabled={!selected || selected === currentId} loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

export default function Onboarding() {
  const { reloadMe, me } = useAuth();
  const { navigate } = useRouter();
  return (
    <div className="min-h-svh">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" className="mx-auto max-w-4xl px-4 pb-16 pt-6">
        <p className="text-sm text-muted-foreground">Welcome{me?.user?.name ? `, ${me.user.name.split(' ')[0]}` : ''}</p>
        <h1 className="mt-1 text-2xl font-medium">Choose your target career</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Your career sets the skills Vantage measures your readiness against. Select one to see its required skills and levels, then confirm. You can change it later in Settings, and your history is kept. Academic Health is open while you decide.
        </p>
        <div className="mt-6">
          <RolePicker
            submitLabel="Confirm and continue"
            onDone={async () => {
              await reloadMe();
              navigate('/dashboard', { replace: true });
            }}
          />
        </div>
      </main>
    </div>
  );
}

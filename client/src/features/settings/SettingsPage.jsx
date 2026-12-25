import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, changePassword } from '@/lib/api/client';
import { useApi, useApiMutation, CAREER_SECTIONS } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useRouter } from '@/routes/hooks';
import { humanise, num } from '@/lib/format';
import { accountSchema, attendanceTargetSchema, deleteAccountSchema, passwordChangeSchema } from '@/lib/validation/schemas';
import { Form } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button, Card, ErrorNote, Input, Loading, Modal, PageHeader } from '@/components/app/kit';
import { HoldConfirm } from '@/components/app/HoldConfirm';
import { EmptyState } from '@/components/app/EmptyState';
import { SaveStatus, useSaveState } from '@/components/app/SaveStatus';
import { TextField, applyServerErrors } from '@/components/app/FormFields';
import { RolePicker } from '@/features/onboarding/CareerOnboarding';
import { AddExtraSkill } from '@/features/career/CareerPage';
import { LyraSettings } from '@/features/lyra/LyraSettings';

function Footer({ save, label = 'Save', disabled }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-full">
      <SaveStatus state={save.state} error={save.error} />
      <Button type="submit" loading={save.saving} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}

function Account({ s }) {
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const form = useForm({ resolver: zodResolver(accountSchema), defaultValues: { name: s.account.name, username: s.account.username, email: s.account.email } });
  const mutation = useApiMutation((body) => api.patch('/settings/account', body), { invalidate: ['/settings'] });
  const submit = form.handleSubmit((values) =>
    save
      .run(async () => {
        await mutation.mutateAsync(values);
        await reloadMe();
        form.reset(values);
      })
      .catch((err) => applyServerErrors(form, err)),
  );
  return (
    <Card title="Account" id="account">
      <Form {...form}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <TextField control={form.control} name="name" label="Full name" autoComplete="name" className="sm:col-span-2" />
          <TextField control={form.control} name="username" label="Username" autoComplete="username" description="3 to 30 letters, numbers, underscores or dots." />
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
          <Footer save={save} label="Save account" />
        </form>
      </Form>
    </Card>
  );
}

function Password() {
  const save = useSaveState();
  const blank = { current_password: '', password: '', confirm_password: '' };
  const form = useForm({ resolver: zodResolver(passwordChangeSchema), defaultValues: blank });
  const submit = form.handleSubmit((values) =>
    save
      .run(async () => {
        await changePassword(values);
        form.reset(blank);
      })
      .catch((err) => applyServerErrors(form, err)),
  );
  return (
    <Card title="Password" id="password">
      <Form {...form}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3" noValidate>
          <TextField control={form.control} name="current_password" label="Current password" type="password" autoComplete="current-password" />
          <TextField control={form.control} name="password" label="New password" type="password" autoComplete="new-password" description="At least 8 characters." />
          <TextField control={form.control} name="confirm_password" label="Confirm new password" type="password" autoComplete="new-password" />
          <Footer save={save} label="Update password" />
        </form>
      </Form>
    </Card>
  );
}

function TargetCareer() {
  const { me, reloadMe } = useAuth();
  const [open, setOpen] = useState(false);
  const save = useSaveState();
  const role = me?.student?.target_role;
  return (
    <Card
      title="Target career"
      id="career"
      action={
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          {role ? 'Change' : 'Choose'}
        </Button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">{role ? role.name : 'No target career yet.'}</p>
        <SaveStatus state={save.state} error={save.error} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Assessment scores carry over for shared skills. Readiness history for each role is kept.</p>
      <Modal open={open} onClose={() => setOpen(false)} title="Change target career" size="lg">
        <RolePicker
          currentId={role?.id}
          submitLabel="Switch career"
          onDone={() =>
            save.run(async () => {
              setOpen(false);
              await reloadMe();
            })
          }
        />
      </Modal>
    </Card>
  );
}

function ExtraSkills() {
  const list = useApi('/career/extra-skills');
  const [adding, setAdding] = useState(false);
  const save = useSaveState();
  const remove = useApiMutation((s) => api.del(`/career/extra-skills/${s.skill_id}`), { invalidate: ['/career', '/assessments', '/settings', '/recommendations', '/project-recommendations'], lyra: CAREER_SECTIONS });
  const skills = list.data?.extra_skills || list.data?.skills || [];
  return (
    <Card
      title="Extra skills"
      id="extra-skills"
      subtitle="Skills beyond your career, from the catalogue. They form a smaller, separate part of readiness."
      action={
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          Add skill
        </Button>
      }
    >
      {list.loading && !list.data ? (
        <Loading />
      ) : skills.length ? (
        <ul className="divide-y divide-border">
          {skills.map((s) => (
            <li key={s.skill_id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm">{s.name}</p>
                <p className="text-xs text-muted-foreground">Target {humanise(s.target_level)}</p>
              </div>
              <HoldConfirm
                doneLabel="Removed"
                busy={remove.isPending}
                hint="Press and hold to remove this skill. Past assessment results stay in your history."
                onHold={() => save.run(() => remove.mutateAsync(s)).catch(() => {})}
              >
                Remove
              </HoldConfirm>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No extra skills" body="Add skills you are building beyond your career." />
      )}
      <div className="mt-3 flex justify-end">
        <SaveStatus state={save.state} error={save.error} />
      </div>
      <AddExtraSkill open={adding} onClose={() => setAdding(false)} onAdded={() => save.run(async () => list.reload())} />
    </Card>
  );
}

function Appearance({ s }) {
  const { setTheme } = useTheme();
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const id = useId();
  const choose = (v) =>
    save
      .run(async () => {
        const ok = await setTheme(v);
        if (!ok) throw new Error('Could not save your theme. Try again.');
        await reloadMe();
      })
      .catch(() => {});
  return (
    <Card title="Theme" id="theme">
      <fieldset>
        <legend className="sr-only">Theme</legend>
        <RadioGroup value={s.theme} onValueChange={choose} className="flex flex-wrap gap-6">
          {[
            ['light', 'Light'],
            ['dark', 'Dark'],
          ].map(([v, label]) => (
            <div key={v} className="flex items-center gap-2">
              <RadioGroupItem value={v} id={`${id}-${v}`} />
              <Label htmlFor={`${id}-${v}`} className="font-normal">
                {label}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </fieldset>
      <div className="mt-3">
        <SaveStatus state={save.state} error={save.error} />
      </div>
    </Card>
  );
}

function AttendanceTarget({ s }) {
  const save = useSaveState();
  const form = useForm({ resolver: zodResolver(attendanceTargetSchema), defaultValues: { attendance_target: String(s.attendance_target) } });
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), { invalidate: ['/settings', '/academic', '/dashboard'], lyra: ['attendance'] });
  const submit = form.handleSubmit((values) => save.run(() => mutation.mutateAsync(values)).catch((err) => applyServerErrors(form, err)));
  return (
    <Card title="Attendance target" id="attendance-target" subtitle="Attendance is compared against this target across Vantage.">
      <Form {...form}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-start" noValidate>
          <TextField control={form.control} name="attendance_target" label="Target %" type="number" min="50" max="100" inputMode="numeric" />
          <div className="flex items-center justify-end gap-3 sm:mt-[1.375rem]">
            <SaveStatus state={save.state} error={save.error} />
            <Button type="submit" variant="secondary" loading={save.saving}>
              Save
            </Button>
          </div>
        </form>
      </Form>
    </Card>
  );
}

function LearningOptions({ s }) {
  const id = useId();
  const save = useSaveState();
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), { invalidate: ['/settings', '/recommendations'] });
  return (
    <Card title="Learning options" id="learning-options" subtitle="How courses and certifications are ordered. Free options come first unless you change this.">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id}>Show paid options first</Label>
        <Switch id={id} checked={s.recommendations_paid_first} disabled={save.saving} onCheckedChange={(v) => save.run(() => mutation.mutateAsync({ recommendations_paid_first: v })).catch(() => {})} />
      </div>
      <div className="mt-3">
        <SaveStatus state={save.state} error={save.error} />
      </div>
    </Card>
  );
}

function Export() {
  const ds = useApi('/settings/export/datasets');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const download = async (d) => {
    setBusy(d);
    setError(null);
    try {
      await api.download(`/settings/export?dataset=${d}`, `vantage-${d}.csv`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card title="Data export" id="export" subtitle="Download any part of your data as CSV.">
      {ds.loading && !ds.data ? (
        <Loading />
      ) : (
        <div className="flex flex-wrap gap-2">
          {(ds.data?.datasets || []).map((d) => (
            <Button key={d} size="sm" variant="secondary" loading={busy === d} onClick={() => download(d)}>
              {humanise(d)}
            </Button>
          ))}
        </div>
      )}
      {error && <p className="mt-3 text-sm text-destructive">{error.message}</p>}
    </Card>
  );
}

function DeleteAccount() {
  const { clearSession } = useAuth();
  const { navigate } = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(deleteAccountSchema), defaultValues: { password: '', confirmation: '' }, mode: 'onChange' });
  const values = form.watch();
  const ready = values.confirmation === 'DELETE' && values.password.length > 0;
  const submit = form.handleSubmit(async (v) => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/settings/delete-account', v);
      clearSession();
      navigate('/sign-in', { replace: true });
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
    } finally {
      setBusy(false);
    }
  });
  return (
    <Card title="Delete account" id="delete" subtitle="Permanently removes your account and every record, assessment and conversation.">
      <form onSubmit={(e) => e.preventDefault()} className="flex max-w-md flex-col gap-4" noValidate>
        <p className="text-sm text-muted-foreground">This cannot be undone. Export anything you want to keep first.</p>
        <ErrorNote error={error} />
        <Input label="Password" type="password" autoComplete="current-password" {...form.register('password')} error={form.formState.errors.password?.message} />
        <Input label="Type DELETE to confirm" autoComplete="off" {...form.register('confirmation')} error={form.formState.errors.confirmation?.message} />
        <div>
          <HoldConfirm size="md" holdTime={2500} doneLabel="Deleting" busy={busy} disabled={!ready} hint="Press and hold to delete your account permanently." onHold={submit}>
            Hold to delete account
          </HoldConfirm>
        </div>
      </form>
    </Card>
  );
}

export default function SettingsPage() {
  const s = useApi('/settings');
  if (s.loading && !s.data) return <Loading label="Loading settings" />;
  if (s.error && !s.data) return <ErrorNote error={s.error} onRetry={s.reload} />;
  return (
    <>
      <PageHeader title="Settings" description="Each section saves on its own." />
      <div className="flex flex-col gap-4">
        <Account key={`${s.data.account.username}-${s.data.account.email}`} s={s.data} />
        <Password />
        <TargetCareer />
        <ExtraSkills />
        <LearningOptions s={s.data} />
        <div className="grid gap-4 md:grid-cols-2">
          <Appearance s={s.data} />
          <AttendanceTarget key={num(s.data.attendance_target)} s={s.data} />
        </div>
        <Card title="Lyra" id="lyra">
          <LyraSettings settings={s.data} />
        </Card>
        <Export />
        <DeleteAccount />
      </div>
    </>
  );
}

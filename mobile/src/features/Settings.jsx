import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { humanise } from '@shared/format';
import { useSaveState } from '@shared/useSaveState';
import { accountSchema, attendanceTargetSchema, deleteAccountSchema, passwordChangeSchema } from '@shared/validation/schemas';
import { PASSWORD_INPUT, RadioGroup, Switch, TextField, USERNAME_INPUT, applyServerErrors } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Screen } from '@/components/layout';
import { Sheet } from '@/components/Sheet';
import { Button, Card, EmptyState, ErrorNote, PageIntro, QueryState, Rows, SaveStatus, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { shareDownload } from '@/lib/files';
import { CAREER_SECTIONS, useApi, useApiMutation, useDataChanged } from '@/lib/queries';
import { api, changePassword } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { RolePicker } from './CareerOnboarding';
import { AddExtraSkill } from './ExtraSkills';
import { LyraSettings } from './LyraSettings';

function SaveButton({ save, onPress, children }) {
  return (
    <>
      <SaveStatus state={save.state} error={save.error} />
      <Button onPress={onPress} loading={save.saving}>
        {children}
      </Button>
    </>
  );
}

function Account({ account }) {
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const form = useForm({ resolver: zodResolver(accountSchema), defaultValues: account });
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
    <Card title="Account">
      <TextField control={form.control} name="name" label="Full name" autoComplete="name" autoCapitalize="words" />
      <TextField control={form.control} name="username" label="Username" {...USERNAME_INPUT} hint="3 to 30 letters, numbers, underscores or dots." />
      <TextField control={form.control} name="email" label="Email" {...USERNAME_INPUT} autoComplete="email" keyboardType="email-address" />
      <SaveButton save={save} onPress={submit}>
        Save account
      </SaveButton>
    </Card>
  );
}

const BLANK = { current_password: '', password: '', confirm_password: '' };

function Password() {
  const save = useSaveState();
  const form = useForm({ resolver: zodResolver(passwordChangeSchema), defaultValues: BLANK });
  const submit = form.handleSubmit((values) =>
    save
      .run(async () => {
        await changePassword(values);
        form.reset(BLANK);
      })
      .catch((err) => applyServerErrors(form, err)),
  );
  return (
    <Card title="Password">
      <TextField control={form.control} name="current_password" label="Current password" {...PASSWORD_INPUT} autoComplete="current-password" />
      <TextField control={form.control} name="password" label="New password" {...PASSWORD_INPUT} autoComplete="new-password" hint="At least 8 characters." />
      <TextField control={form.control} name="confirm_password" label="Confirm new password" {...PASSWORD_INPUT} autoComplete="new-password" />
      <SaveButton save={save} onPress={submit}>
        Update password
      </SaveButton>
    </Card>
  );
}

function TargetCareer() {
  const { me, reloadMe } = useAuth();
  const [open, setOpen] = useState(false);
  const save = useSaveState();
  const role = me?.student?.target_role;
  const done = () =>
    save.run(async () => {
      setOpen(false);
      await reloadMe();
    });
  return (
    <Card
      title="Target career"
      action={
        <Button variant="secondary" accessibilityLabel={role ? 'Change target career' : 'Choose target career'} onPress={() => setOpen(true)}>
          {role ? 'Change' : 'Choose'}
        </Button>
      }
    >
      <Txt size="sm">{role ? role.name : 'No target career yet.'}</Txt>
      <Txt size="xs" muted>
        Assessment scores carry over for shared skills. Readiness history for each role is kept.
      </Txt>
      <SaveStatus state={save.state} error={save.error} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Change target career">
        <RolePicker currentId={role?.id} submitLabel="Switch career" onDone={done} />
      </Sheet>
    </Card>
  );
}

const SKILL_PATHS = ['/career', '/assessments', '/settings', '/recommendations', '/project-recommendations'];

function ExtraSkills() {
  const list = useApi('/career/extra-skills');
  const changed = useDataChanged();
  const [adding, setAdding] = useState(false);
  const save = useSaveState();
  const remove = useApiMutation((s) => api.del(`/career/extra-skills/${s.skill_id}`), { invalidate: SKILL_PATHS, lyra: CAREER_SECTIONS });
  const skills = list.data?.extra_skills || list.data?.skills || [];
  return (
    <Card
      title="Extra skills"
      subtitle="Skills beyond your career, from the catalogue. They form a smaller, separate part of readiness."
      action={
        <Button variant="secondary" onPress={() => setAdding(true)}>
          Add skill
        </Button>
      }
    >
      {!list.data ? (
        <QueryState query={list} />
      ) : skills.length ? (
        <Rows
          items={skills}
          keyOf={(s) => s.skill_id}
          render={(s) => (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Txt size="sm">{s.name}</Txt>
                <Txt size="xs" muted>
                  Target {humanise(s.target_level)}
                </Txt>
              </View>
              <HoldConfirm
                accessibilityLabel={`Remove ${s.name}`}
                doneLabel="Removed"
                busy={remove.isPending}
                hint="Press and hold to remove this skill. Past assessment results stay in your history."
                onHold={() => save.run(() => remove.mutateAsync(s)).catch(() => {})}
              >
                Remove
              </HoldConfirm>
            </View>
          )}
        />
      ) : (
        <EmptyState title="No extra skills">Add skills you are building beyond your career.</EmptyState>
      )}
      <SaveStatus state={save.state} error={save.error} />
      <AddExtraSkill open={adding} onClose={() => setAdding(false)} onAdded={() => changed(SKILL_PATHS, CAREER_SECTIONS)} />
    </Card>
  );
}

function LearningOptions({ paidFirst }) {
  const save = useSaveState();
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), { invalidate: ['/settings', '/recommendations'] });
  return (
    <Card title="Learning options" subtitle="How courses and certifications are ordered. Free options come first unless you change this.">
      <Switch label="Show paid options first" checked={paidFirst} disabled={save.saving} onChange={(v) => save.run(() => mutation.mutateAsync({ recommendations_paid_first: v })).catch(() => {})} />
      <SaveStatus state={save.state} error={save.error} />
    </Card>
  );
}

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Appearance() {
  // The header button changes the theme too, so this shows the one in use.
  const { theme, setTheme } = useTheme();
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const choose = (v) =>
    save
      .run(async () => {
        if (!(await setTheme(v))) throw new Error('Could not save your theme. Try again.');
        await reloadMe();
      })
      .catch(() => {});
  return (
    <Card title="Theme">
      <RadioGroup label="Theme" value={theme} onChange={choose} options={THEMES} disabled={save.saving} />
      <SaveStatus state={save.state} error={save.error} />
    </Card>
  );
}

function AttendanceTarget({ target }) {
  const save = useSaveState();
  const form = useForm({ resolver: zodResolver(attendanceTargetSchema), defaultValues: { attendance_target: String(target) } });
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), { invalidate: ['/settings', '/academic', '/dashboard'], lyra: ['attendance'] });
  const submit = form.handleSubmit((values) => save.run(() => mutation.mutateAsync(values)).catch((err) => applyServerErrors(form, err)));
  return (
    <Card title="Attendance target" subtitle="Attendance is compared against this target across Vantage.">
      <TextField control={form.control} name="attendance_target" label="Target %" keyboardType="numeric" />
      <SaveButton save={save} onPress={submit}>
        Save target
      </SaveButton>
    </Card>
  );
}

function Export() {
  const ds = useApi('/settings/export/datasets');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const share = async (d) => {
    setBusy(d);
    setError(null);
    try {
      await shareDownload(`/settings/export?dataset=${d}`, `vantage-${d}.csv`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card title="Data export" subtitle="Save or share any part of your data as CSV.">
      {ds.data ? (
        <View style={styles.actions}>
          {ds.data.datasets.map((d) => (
            <Button key={d} variant="secondary" accessibilityLabel={`Export ${humanise(d)}`} loading={busy === d} disabled={Boolean(busy)} onPress={() => share(d)}>
              {humanise(d)}
            </Button>
          ))}
        </View>
      ) : (
        <QueryState query={ds} />
      )}
      <ErrorNote error={error} />
    </Card>
  );
}

function DeleteAccount() {
  const { forgetSession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const form = useForm({ resolver: zodResolver(deleteAccountSchema), defaultValues: { password: '', confirmation: '' }, mode: 'onTouched' });
  const [password, confirmation] = useWatch({ control: form.control, name: ['password', 'confirmation'] });
  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/settings/delete-account', values);
      await forgetSession();
    } catch (err) {
      applyServerErrors(form, err);
      setError(err);
      setBusy(false);
    }
  });
  return (
    <Card title="Delete account" subtitle="Permanently removes your account and every record, assessment and conversation.">
      <Txt size="sm" muted>
        This cannot be undone. Export anything you want to keep first.
      </Txt>
      {error && !Object.keys(error.fields || {}).length && <ErrorNote error={error} />}
      <TextField control={form.control} name="password" label="Password" {...PASSWORD_INPUT} autoComplete="current-password" />
      <TextField control={form.control} name="confirmation" label="Type DELETE to confirm" autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
      <HoldConfirm holdTime={2500} doneLabel="Deleting" busy={busy} disabled={!password || confirmation !== 'DELETE'} hint="Press and hold to delete your account permanently." onHold={submit}>
        Hold to delete account
      </HoldConfirm>
    </Card>
  );
}

export function SettingsScreen() {
  const s = useApi('/settings');
  if (!s.data) {
    return (
      <Screen>
        <QueryState query={s} label="Loading settings" />
      </Screen>
    );
  }
  const { account, attendance_target: target, recommendations_paid_first: paidFirst } = s.data;
  return (
    <Screen>
      <PageIntro description="Each section saves on its own." />
      <Account account={account} />
      <Password />
      <TargetCareer />
      <ExtraSkills />
      <LearningOptions paidFirst={paidFirst} />
      <Appearance />
      <AttendanceTarget target={target} />
      <Card title="Lyra">
        <LyraSettings settings={s.data} />
      </Card>
      <Export />
      <DeleteAccount />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

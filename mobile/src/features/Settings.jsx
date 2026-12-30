import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { humanise } from '@shared/format';
import { DATASET_LABELS } from '@shared/labels';
import { COLORS, DESIGN_THEMES, SHAPE } from '@shared/tokens';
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
      title="Job goal"
      action={
        <Button variant="secondary" accessibilityLabel={role ? 'Change job goal' : 'Pick job goal'} onPress={() => setOpen(true)}>
          {role ? 'Change' : 'Choose'}
        </Button>
      }
    >
      <Txt size="sm">{role ? role.name : 'No job goal yet.'}</Txt>
      <Txt size="sm" muted>
        Your quiz scores carry over for shared skills. Your history for each job goal is kept.
      </Txt>
      <SaveStatus state={save.state} error={save.error} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Change job goal">
        <RolePicker currentId={role?.id} submitLabel="Switch job goal" onDone={done} />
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
      title="Skills you added"
      subtitle="Skills beyond your job goal. They add a smaller part to your job readiness."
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
                <Txt size="sm" muted>
                  Target {humanise(s.target_level)}
                </Txt>
              </View>
              <HoldConfirm
                accessibilityLabel={`Remove ${s.name}`}
                doneLabel="Removed"
                busy={remove.isPending}
                hint="Press and hold to remove this skill. Past quiz results stay in your history."
                onHold={() => save.run(() => remove.mutateAsync(s)).catch(() => {})}
              >
                Remove
              </HoldConfirm>
            </View>
          )}
        />
      ) : (
        <EmptyState title="No skills added yet">Add skills you are building beyond your job goal.</EmptyState>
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

// A strip drawn in one theme: its canvas, heading font, a card with a line, and a primary button.
function ThemePreview({ designTheme }) {
  const { theme } = useTheme();
  const c = COLORS[designTheme][theme];
  const { radius, font, shadow } = SHAPE[designTheme];
  return (
    <View style={[styles.preview, { backgroundColor: c.background, borderColor: c.border, borderRadius: radius.control }]}>
      <Txt size="lg" color={c.foreground} style={{ fontFamily: font.heading }} maxFontSizeMultiplier={1}>
        Aa
      </Txt>
      <View style={[styles.previewCard, shadow, { backgroundColor: c.card, borderColor: c.border, borderRadius: radius.card }]}>
        <View style={[styles.previewLine, { backgroundColor: c.mutedForeground }]} />
        <View style={[styles.previewButton, { backgroundColor: c.primary, borderColor: c.primaryBorder, borderRadius: radius.control }]} />
      </View>
    </View>
  );
}

function ThemeCards({ value, onChange, disabled }) {
  const { colors, radius } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={styles.themes}>
      {DESIGN_THEMES.map((d) => {
        const on = d === value;
        return (
          <Pressable
            key={d}
            accessibilityRole="radio"
            accessibilityLabel={d.toUpperCase()}
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(d)}
            style={[styles.themeCard, { borderRadius: radius.box, borderWidth: on ? 2 : 1, padding: on ? 7 : 8, borderColor: on ? colors.foreground : colors.border, backgroundColor: colors.card, opacity: disabled ? 0.5 : 1 }]}
          >
            <Txt size="sm" medium style={styles.themeName}>
              {d.toUpperCase()}
            </Txt>
            <View importantForAccessibility="no-hide-descendants">
              <ThemePreview designTheme={d} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// The theme and light or dark are two separate choices. Both apply at once and save on their own.
function Appearance() {
  // The header button changes the theme too, so this shows the one in use.
  const { theme, setTheme, designTheme, setDesignTheme } = useTheme();
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const change = (apply) => (v) =>
    save
      .run(async () => {
        const ok = await apply(v);
        await reloadMe();
        if (!ok) throw new Error('Could not save your choice. Try again.');
      })
      .catch(() => {});
  return (
    <Card title="Appearance" subtitle="Choose how Vantage looks. Your choice is saved to your account.">
      <Txt size="sm" medium>
        Theme
      </Txt>
      <ThemeCards value={designTheme} onChange={change(setDesignTheme)} disabled={save.saving} />
      <Txt size="sm" medium>
        Light or dark
      </Txt>
      <RadioGroup label="Light or dark" value={theme} onChange={change(setTheme)} options={THEMES} disabled={save.saving} />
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
    <Card title="Download your data" subtitle="Save or share any part of your data as a CSV file.">
      {ds.data ? (
        <View style={styles.actions}>
          {ds.data.datasets.map((d) => (
            <Button key={d} variant="secondary" accessibilityLabel={`Download ${DATASET_LABELS[d] || humanise(d)}`} loading={busy === d} disabled={Boolean(busy)} onPress={() => share(d)}>
              {DATASET_LABELS[d] || humanise(d)}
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
    <Card title="Delete account" subtitle="Permanently removes your account and every record, quiz and conversation.">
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
  themes: { flexDirection: 'row', gap: 8 },
  themeCard: { flex: 1, minHeight: 48, gap: 8 },
  themeName: { textAlign: 'center' },
  preview: { height: 60, borderWidth: 1, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', gap: 5, overflow: 'hidden' },
  previewCard: { flex: 1, borderWidth: 1, padding: 6, gap: 6 },
  previewLine: { height: 4, borderRadius: 2 },
  previewButton: { height: 12, width: '70%', borderWidth: 1 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

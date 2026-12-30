import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { humanise } from '@shared/format';
import { Screen, TopBar } from '@/components/layout';
import { Button, ErrorNote, Loading, Title, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CAREER_SECTIONS, useApi, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';

// Role picker. Used for onboarding and again to change the job goal.
export function RolePicker({ currentId, onDone, submitLabel = 'Continue' }) {
  const { colors, radius } = useTheme();
  const { data, error, reload } = useApi('/career/roles');
  const changed = useDataChanged();
  const [selected, setSelected] = useState(currentId || null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading job goals" />;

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
    <View style={styles.list}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Job goal" style={styles.list}>
        {data.roles.map((r) => {
          const on = selected === r.id;
          return (
            <Pressable
              key={r.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setSelected(r.id)}
              style={[styles.role, { borderRadius: radius.box, backgroundColor: colors.card, borderColor: on ? colors.foreground : colors.border }]}
            >
              <Txt medium>{r.name}</Txt>
              {Boolean(r.description) && (
                <Txt size="sm" muted>
                  {r.description}
                </Txt>
              )}
              <Txt size="sm" muted style={styles.skills}>
                {r.requirements.length} needed skills · {r.requirements.slice(0, 4).map((q) => q.name).join(', ')}
                {r.requirements.length > 4 ? '…' : ''}
              </Txt>
              {on &&
                r.requirements.map((q) => (
                  <View key={q.skill_id} style={styles.requirement}>
                    <Txt size="sm" style={styles.name}>
                      {q.name}
                    </Txt>
                    <Txt size="sm" muted>
                      {humanise(q.required_level)}
                    </Txt>
                  </View>
                ))}
            </Pressable>
          );
        })}
      </View>
      <ErrorNote error={saveError} />
      <Button onPress={save} disabled={!selected || selected === currentId} loading={busy}>
        {submitLabel}
      </Button>
    </View>
  );
}

export function CareerOnboarding() {
  const { me, reloadMe } = useAuth();
  const router = useRouter();
  return (
    <Screen top bottom>
      <TopBar />
      <View style={styles.heading}>
        <Txt size="sm" muted>
          Welcome{me?.user?.name ? `, ${me.user.name.split(' ')[0]}` : ''}
        </Txt>
        <Title>Pick your job goal</Title>
        <Txt size="sm" muted>
          Pick a job goal to see the skills it needs. You can change it later in Settings, and your history is kept. You can use Grades and attendance while you decide.
        </Txt>
      </View>
      <RolePicker
        submitLabel="Confirm and continue"
        onDone={reloadMe}
      />
      <Button variant="secondary" onPress={() => router.push('/academic')}>
        Open Grades and attendance
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  heading: { gap: 4 },
  role: { borderWidth: 1, padding: 16, gap: 4 },
  skills: { marginTop: 8 },
  requirement: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { flexShrink: 1 },
});

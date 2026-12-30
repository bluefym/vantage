import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { date, num } from '@shared/format';
import { Screen } from '@/components/layout';
import { Button, Card, Grid, PageIntro, Stat, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/queries';
import { useTheme } from '@/lib/theme';

export function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { me, reloadMe } = useAuth();
  const roles = useApi('/career/role-history');
  // The counts change as the student works, and the app can stay open for days.
  useEffect(() => {
    reloadMe().catch(() => {});
  }, [reloadMe]);
  if (!me) return null;
  const { user, student, counts } = me;
  const history = roles.data?.history || [];
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <Screen onRefresh={() => Promise.all([reloadMe().catch(() => {}), roles.reload()])}>
      <PageIntro
        actions={
          <Button variant="secondary" onPress={() => router.navigate('/settings')}>
            Edit in settings
          </Button>
        }
      />
      <Card>
        <View style={styles.person}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.initials, { borderColor: colors.border }]}>
            <Txt size="lg" medium>
              {initials}
            </Txt>
          </View>
          <View style={styles.flex}>
            <Txt size="lg" medium>
              {user.name}
            </Txt>
            <Txt size="sm" muted>
              @{user.username}
            </Txt>
            <Txt size="sm" muted>
              {user.email}
            </Txt>
            <Txt size="sm" muted>
              Member since {date(user.created_at, { month: 'long', year: 'numeric' })}
            </Txt>
          </View>
        </View>
      </Card>
      <Card title="At a glance">
        <Grid>
          <Stat label="Academic records" value={num(counts.academic_records)} />
          <Stat label="Skill quizzes" value={num(counts.completed_assessments)} />
          <Stat label="Projects" value={num(counts.projects)} />
        </Grid>
      </Card>
      <Card
        title="Job goal"
        action={
          <Button variant="secondary" onPress={() => router.navigate('/career')}>
            Open Job skills
          </Button>
        }
      >
        <Txt medium>{student.target_role?.name || 'Not chosen yet'}</Txt>
        {history.length > 1 && (
          <View>
            {history.map((h, i) => (
              <Txt key={i} size="sm" muted>
                {h.role_name || h.name} · from {date(h.selected_at)}
              </Txt>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  initials: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

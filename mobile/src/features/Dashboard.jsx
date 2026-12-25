import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MISSING_SECTIONS, date, num, pct, relative, signed, statusOf } from '@shared/format';
import { Screen } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Badge, StatusBadge } from '@/components/status';
import { TopFactors } from '@/components/TopFactors';
import { AlertBox, Button, Card, EmptyState, ErrorNote, Grid, Loading, Meter, PageIntro, Rows, Stat, TextLink, Title, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/queries';
import { ActionList } from './ActionList';

function AcademicCard({ a }) {
  const router = useRouter();
  return (
    <Card title="Academic health" action={<Badge status={a.status} />} subtitle={a.updated_at ? `Updated ${relative(a.updated_at)}` : 'Add records to see your status'}>
      {a.status ? (
        <>
          <Grid>
            <Stat label="Attendance" value={pct(a.attendance_pct)} hint={`Target ${pct(a.attendance_target)}`} />
            <Stat label="CGPA" value={num(a.cgpa, 2)} />
            <Stat label="Trend" value={statusOf(a.trend).label} />
          </Grid>
          <TopFactors items={a.top_features} />
          {a.missing?.length > 0 && (
            <Txt size="xs" muted>
              Adding {a.missing.map((m) => MISSING_SECTIONS[m] || m).join(', ')} will sharpen this status.
            </Txt>
          )}
        </>
      ) : (
        <EmptyState title="No academic records yet" action={<Button variant="secondary" onPress={() => router.navigate('/academic?form=attendance')}>Add your first record</Button>}>
          Attendance, internal marks and semester results give the clearest picture.
        </EmptyState>
      )}
      <TextLink onPress={() => router.navigate('/academic')}>Open Academic Health</TextLink>
    </Card>
  );
}

function CareerCard({ c, change }) {
  const router = useRouter();
  return (
    <Card title="Career readiness" action={c.role ? <Badge status={c.status} /> : null} subtitle={c.role ? `Target role: ${c.role.name}` : 'No target role yet'}>
      {c.role ? (
        <View style={styles.stack}>
          <View style={styles.score}>
            <Txt size="metric" medium num>
              {num(c.readiness_score)}
            </Txt>
            <Txt size="sm" muted>
              of 100
            </Txt>
          </View>
          <Meter value={c.readiness_score} tone={statusOf(c.status).tone} label="Readiness score" />
          {change != null && (
            <Txt size="sm" muted num>
              {signed(change)} points this week
            </Txt>
          )}
        </View>
      ) : (
        <EmptyState title="Choose a target role" action={<Button variant="secondary" onPress={() => router.navigate('/career')}>Choose a role</Button>}>
          Readiness is measured against the skills your role needs.
        </EmptyState>
      )}
      <TextLink onPress={() => router.navigate('/career')}>Open Career Readiness</TextLink>
    </Card>
  );
}

function WeekCard({ w }) {
  return (
    <Card title="This week" subtitle={`From ${date(w.week_start, { day: 'numeric', month: 'short' })}`}>
      <Grid>
        <Stat label="Records added" value={num(w.records_added)} />
        <Stat label="Steps done" value={num(w.actions_done)} />
        <Stat label="Assessments" value={num(w.assessments_completed.length)} />
        <Stat label="Academic composite" value={signed(w.academic_composite.change)} />
      </Grid>
      {w.assessments_completed.length > 0 && (
        <Rows
          items={w.assessments_completed}
          keyOf={(x, i) => i}
          render={(x) => (
            <View style={styles.between}>
              <Txt size="sm" style={styles.flex}>
                {x.skill}
              </Txt>
              <Txt size="sm" muted num>
                {num(x.score)}
              </Txt>
            </View>
          )}
        />
      )}
    </Card>
  );
}

export function DashboardScreen() {
  const router = useRouter();
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi('/dashboard');
  const first = me?.user?.name?.split(' ')[0];

  if (!data) return <Screen>{error && !loading ? <ErrorNote error={error} onRetry={reload} /> : <Loading label="Loading your dashboard" />}</Screen>;

  const { academic, career, alerts, actions, weekly } = data;
  const divergence = alerts.find((x) => x.type === 'divergence');
  const otherAlerts = alerts.filter((x) => x.type !== 'divergence');

  return (
    <Screen onRefresh={reload}>
      <View style={styles.stack}>
        <Title>{first ? `Hello, ${first}` : 'Dashboard'}</Title>
        <PageIntro
          description="Your academic health and career readiness side by side, with the next steps that move them most."
          actions={
            <>
              <Button onPress={() => router.navigate('/assessments')}>Take an assessment</Button>
              <Button variant="secondary" onPress={() => router.navigate('/academic?form=attendance')}>
                Add record
              </Button>
            </>
          }
        />
      </View>

      {divergence && (
        <AlertBox tone="divergence" title={divergence.title} action={<StatusBadge status="divergence" />}>
          {divergence.message}
        </AlertBox>
      )}
      <AcademicCard a={academic} />
      <CareerCard c={career} change={weekly.readiness.change} />
      <Card title="Priority actions" subtitle="Ordered by expected impact">
        <ActionList actions={actions} />
      </Card>
      <WeekCard w={weekly} />
      {career.role && <LyraCard section="career_readiness" />}

      {otherAlerts.length > 0 && (
        <View style={styles.alerts}>
          <Txt medium accessibilityRole="header">
            Alerts
          </Txt>
          {otherAlerts.map((x) => (
            <AlertBox key={x.id} tone={x.status_tone} title={x.title} action={<Badge status={x.status_tone} label={x.status_label} />}>
              {x.message}
            </AlertBox>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  alerts: { gap: 12 },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1 },
});

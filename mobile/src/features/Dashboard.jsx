import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MISSING_SECTIONS, attendanceLine, date, num, pct, relative, signed, statusLine, statusOf } from '@shared/format';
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
    <Card title="Grades and attendance" action={<Badge status={a.status} />} subtitle={a.updated_at ? `Updated ${relative(a.updated_at)}` : 'Add records to see your status'}>
      {a.status ? (
        <>
          <Txt size="sm">{statusLine(a.status, a.top_features)}</Txt>
          <Grid>
            <Stat label="Attendance" value={pct(a.attendance_pct)} hint={`Target ${pct(a.attendance_target)}`} />
            <Stat label="CGPA" value={num(a.cgpa, 2)} hint="All semesters, out of 10" />
            <Stat label="Trend" value={statusOf(a.trend).label} hint="Your recent results" />
          </Grid>
          {a.attendance_pct != null && (
            <Txt size="sm" muted num>
              {attendanceLine(a.attendance_pct, a.attendance_target)}
            </Txt>
          )}
          <TopFactors items={a.top_features} />
          {a.missing?.length > 0 && (
            <Txt size="sm" muted>
              Adding {a.missing.map((m) => MISSING_SECTIONS[m] || m).join(', ')} will make this status more accurate.
            </Txt>
          )}
        </>
      ) : (
        <EmptyState title="No records yet" action={<Button variant="secondary" onPress={() => router.navigate('/academic?form=attendance')}>Add your first record</Button>}>
          Attendance, internal marks and semester results give the clearest picture.
        </EmptyState>
      )}
      <TextLink onPress={() => router.navigate('/academic')}>Open Grades and attendance</TextLink>
    </Card>
  );
}

function CareerCard({ c, change }) {
  const router = useRouter();
  return (
    <Card title="Job skills" action={c.role ? <Badge status={c.status} /> : null} subtitle={c.role ? `Job goal: ${c.role.name}` : 'No job goal yet'}>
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
          <Txt size="sm" muted>
            Job readiness: how ready you are for this job today.
          </Txt>
          <Meter value={c.readiness_score} tone={statusOf(c.status).tone} label="Job readiness" />
          {change != null && (
            <Txt size="sm" muted num>
              {signed(change)} points this week
            </Txt>
          )}
        </View>
      ) : (
        <EmptyState title="Pick a job goal" action={<Button variant="secondary" onPress={() => router.navigate('/career')}>Pick a job goal</Button>}>
          Pick a job goal to see the skills it needs.
        </EmptyState>
      )}
      <TextLink onPress={() => router.navigate('/career')}>Open Job skills</TextLink>
    </Card>
  );
}

function WeekCard({ w }) {
  return (
    <Card title="This week" subtitle={`From ${date(w.week_start, { day: 'numeric', month: 'short' })}`}>
      <Grid>
        <Stat label="Records added" value={num(w.records_added)} />
        <Stat label="Steps done" value={num(w.actions_done)} />
        <Stat label="Skill quizzes" value={num(w.assessments_completed.length)} />
        <Stat label="Study score" value={signed(w.academic_composite.change)} />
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
          description="Your grades, attendance and job skills side by side, with what to do next."
          actions={
            <>
              <Button onPress={() => router.navigate('/assessments')}>Take a skill quiz</Button>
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
      <Card title="Do these next" subtitle="The step that helps most comes first">
        <ActionList actions={actions} />
      </Card>
      <WeekCard w={weekly} />
      {career.role && <LyraCard section="career_readiness" />}

      {otherAlerts.length > 0 && (
        <View style={styles.alerts}>
          <Txt medium accessibilityRole="header">
            Things to check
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

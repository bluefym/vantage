import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { date, humanise, num, relative } from '@shared/format';
import { TrendChart } from '@/components/charts';
import { Screen } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Sheet } from '@/components/Sheet';
import { StatusBadge } from '@/components/status';
import { AlertBox, Button, Card, EmptyState, ErrorNote, Loading, Meter, PageIntro, Rows, TextLink, Txt } from '@/components/ui';
import { useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';
import { RetakeSheet } from './RetakeSheet';

const shortDate = (d) => date(d, { day: 'numeric', month: 'short' });

function SkillCard({ s, starting, onStart, onResume, onHistory }) {
  const met = s.has_completed && s.last_score >= s.target_proficiency;
  return (
    <Card>
      <View style={styles.top}>
        <View style={styles.name}>
          <Txt medium>{s.name}</Txt>
          <Txt size="xs" muted num>
            {s.source === 'student_added' ? 'Extra skill' : 'Required'} · target {humanise(s.target_level)} ({s.target_proficiency})
          </Txt>
        </View>
        {s.has_completed ? <StatusBadge status={met ? 'on-track' : 'watch'} label={met ? 'Target met' : 'Below target'} /> : <StatusBadge label="Not taken" />}
      </View>
      {s.has_completed ? (
        <View style={styles.score}>
          <View style={styles.between}>
            <Txt size="xs" muted>
              Last score
            </Txt>
            <Txt size="xs" num>
              {num(s.last_score)}
            </Txt>
          </View>
          <Meter value={s.last_score} tone={met ? 'ok' : 'watch'} label={`${s.name} last score`} />
          <Txt size="xs" muted num>
            {relative(s.last_finished_at)} · {s.attempts} {s.attempts === 1 ? 'attempt' : 'attempts'}
          </Txt>
        </View>
      ) : (
        <Txt size="sm" muted>
          {s.bank_size ? 'Adaptive, 5 to 10 questions.' : 'Questions for this skill are being prepared.'}
        </Txt>
      )}
      {s.pending && (
        <Txt size="xs" muted>
          Saved for later on {date(s.pending.created_at)}.
        </Txt>
      )}
      <View style={styles.actions}>
        {s.in_progress_attempt_id ? (
          <Button onPress={onResume} accessibilityLabel={`Resume ${s.name}`}>
            Resume
          </Button>
        ) : (
          <Button onPress={onStart} loading={starting} disabled={!s.bank_size} accessibilityLabel={`${s.has_completed ? 'Retake' : 'Start'} ${s.name}`}>
            {s.has_completed ? 'Retake' : 'Start'}
          </Button>
        )}
        {s.attempts > 0 && (
          <Button variant="ghost" onPress={onHistory} accessibilityLabel={`${s.name} history`}>
            History
          </Button>
        )}
      </View>
    </Card>
  );
}

const RESULT = { abandoned: ['neutral', 'Left early, not scored'], in_progress: ['watch', 'In progress'] };

function History({ skill, open, onClose, onOpen }) {
  const h = useApi(`/assessments/skills/${skill?.skill_id}/attempts`, { skip: !open, placeholderData: undefined });
  const rows = h.data?.attempts;
  const chart = (rows || []).filter((r) => r.status === 'completed').reverse();
  return (
    <Sheet open={open} onClose={onClose} title={`${skill?.name} attempt history`}>
      {!rows ? (
        h.error && !h.loading ? (
          <ErrorNote error={h.error} onRetry={h.reload} />
        ) : (
          <Loading />
        )
      ) : (
        <>
          {chart.length > 1 && (
            <TrendChart
              data={chart}
              xKey="finished_at"
              labelFormat={shortDate}
              series={[{ key: 'score', name: 'Score' }]}
              domain={[0, 100]}
              height={180}
              ariaLabel="Score history"
              summary={`Scores went from ${num(chart[0].score)} to ${num(chart[chart.length - 1].score)} over ${chart.length} completed attempts.`}
            />
          )}
          <Rows
            items={rows}
            render={(r) => {
              const day = date(r.finished_at || r.started_at);
              const [status, label] = RESULT[r.status] || ['watch', humanise(r.status)];
              const verb = r.status === 'in_progress' ? 'Resume' : 'Review';
              return (
                <View style={styles.between}>
                  <View style={styles.name}>
                    {r.status === 'completed' ? (
                      <Txt medium num>
                        {num(r.score)}
                      </Txt>
                    ) : (
                      <StatusBadge status={status} label={label} />
                    )}
                    <Txt size="xs" muted num>
                      {day} · {r.question_count} questions
                    </Txt>
                  </View>
                  <TextLink accessibilityLabel={`${verb} attempt from ${day}`} onPress={() => onOpen(r.id)}>
                    {verb}
                  </TextLink>
                </View>
              );
            }}
          />
        </>
      )}
    </Sheet>
  );
}

export function AssessmentsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { skill: wanted } = useLocalSearchParams();
  const list = useApi('/assessments/skills', { staleTime: 0 });
  // Each sheet keeps its skill while it slides away.
  const [retake, setRetake] = useState({ open: false, skill: null });
  const [history, setHistory] = useState({ open: false, skill: null });
  const skills = list.data?.skills;

  const openSession = (id) => {
    setHistory((h) => ({ ...h, open: false }));
    router.push(`/assessments/session/${id}`);
  };
  const begin = useApiMutation((s) => api.post(`/assessments/skills/${s.skill_id}/start`, {}), {
    onSuccess: (r) => openSession(r.attempt.id),
    onError: (err, s) => {
      if (err.body?.requires_decision) setRetake({ open: true, skill: { ...s, last_score: err.body.last_score, last_finished_at: err.body.last_finished_at } });
      else toast(err.message, { tone: 'risk' });
    },
  });
  const start = (s) => {
    if (s.in_progress_attempt_id) openSession(s.in_progress_attempt_id);
    else if (s.has_completed) setRetake({ open: true, skill: s });
    else if (!begin.isPending) begin.mutate(s);
  };

  // ?skill=ID from a next step opens that skill directly, once the list is up to date.
  useEffect(() => {
    if (!wanted || !skills || list.loading) return;
    navigation.setParams({ skill: undefined });
    const s = skills.find((x) => String(x.skill_id) === wanted);
    if (s) start(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, skills, list.loading]);

  if (!skills) return <Screen>{list.error && !list.loading ? <ErrorNote error={list.error} onRetry={list.reload} /> : <Loading label="Loading assessments" />}</Screen>;

  const required = skills.filter((s) => s.source === 'role_required');
  const extra = skills.filter((s) => s.source === 'student_added');
  const card = (s) => (
    <SkillCard
      key={s.skill_id}
      s={s}
      starting={begin.isPending && begin.variables?.skill_id === s.skill_id}
      onStart={() => start(s)}
      onResume={() => openSession(s.in_progress_attempt_id)}
      onHistory={() => setHistory({ open: true, skill: s })}
    />
  );
  const chooseSkills = (label) => (
    <Button variant="secondary" onPress={() => router.navigate('/career')}>
      {label}
    </Button>
  );

  return (
    <>
      <Screen onRefresh={list.reload}>
        <PageIntro description="Short adaptive sessions that adjust to your answers and stop once your level is clear. Retakes add to your history and never overwrite it." />
        {list.data.needs_role && (
          <AlertBox title="Choose a target role" action={chooseSkills('Choose role')}>
            Your role decides which skills to assess.
          </AlertBox>
        )}
        <LyraCard section="assessments" />
        {required.length > 0 && (
          <View style={styles.group}>
            <Txt medium accessibilityRole="header">
              Required for your role
            </Txt>
            {required.map(card)}
          </View>
        )}
        <View style={styles.group}>
          <Txt medium accessibilityRole="header">
            Extra skills
          </Txt>
          {extra.length ? (
            extra.map(card)
          ) : (
            <EmptyState title="No extra skills" action={chooseSkills('Add extra skills')}>
              Add skills from the catalogue on the Career page to assess them here.
            </EmptyState>
          )}
        </View>
      </Screen>
      <RetakeSheet skill={retake.skill} open={retake.open} onClose={() => setRetake((r) => ({ ...r, open: false }))} onStarted={openSession} />
      <History skill={history.skill} open={history.open} onClose={() => setHistory((h) => ({ ...h, open: false }))} onOpen={openSession} />
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 140, gap: 2 },
  score: { gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 12 },
});

import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { DIFFICULTY, STOP_REASON } from '@shared/assessments';
import { num } from '@shared/format';
import { TrendChart } from '@/components/charts';
import { Input } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { Screen } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Sheet } from '@/components/Sheet';
import { AlertBox, Button, Card, ErrorNote, Loading, Meter, Title, Txt } from '@/components/ui';
import { CAREER_SECTIONS, useApi, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';
import { AssessmentReview } from './AssessmentReview';
import { PracticePanel } from './CourseOptions';

const LEAVE_HINT = 'Press and hold to leave. Your answers are saved, and a session you leave is never scored.';

function QuestionHead({ q, answered }) {
  return (
    <View style={styles.stack}>
      <Txt size="xs" muted num>
        Question {q.sequence_no} · {DIFFICULTY[q.difficulty]}
        {answered ? ' · answered' : ''}
      </Txt>
      <Txt size="lg" medium accessibilityRole="header">
        {q.question}
      </Txt>
    </View>
  );
}

// Give it `key={q.id}` so each question starts empty.
function Question({ q, onSubmit, busy }) {
  const { colors } = useTheme();
  const [choice, setChoice] = useState(null);
  const [text, setText] = useState('');
  const mcq = q.type === 'mcq';
  const ready = mcq ? choice !== null : text.trim().split(/\s+/).filter(Boolean).length >= 2;
  return (
    <Card>
      <QuestionHead q={q} />
      {mcq ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Options" style={styles.stack}>
          {q.options.map((o) => {
            const on = choice === o.id;
            return (
              <Pressable
                key={o.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: busy }}
                disabled={busy}
                onPress={() => setChoice(o.id)}
                style={[styles.option, { borderColor: on ? colors.foreground : colors.border }]}
              >
                <View style={[styles.radio, { borderColor: on ? colors.primary : colors.mutedForeground }]}>{on && <View style={[styles.dot, { backgroundColor: colors.primary }]} />}</View>
                <Txt size="sm" style={styles.flex}>
                  {o.text}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Input label="Your answer (short answer)" value={text} onChangeText={setText} maxLength={2000} multiline editable={!busy} hint="One or two sentences in your own words." />
      )}
      <Button onPress={() => onSubmit(mcq ? choice : text)} disabled={!ready} loading={busy}>
        Submit answer
      </Button>
    </Card>
  );
}

function Feedback({ fb, question }) {
  const answer = question.options?.find((o) => String(o.id) === String(fb.expected?.option_id))?.text;
  return (
    <AlertBox tone={fb.correct ? 'ok' : 'watch'} title={fb.correct ? 'Correct' : fb.score_fraction > 0 ? 'Partly there' : 'Not quite'}>
      {answer && !fb.correct && <Txt size="sm">The answer is: {answer}</Txt>}
      {fb.expected?.key_points && (
        <Txt size="sm">
          Key points: {fb.expected.key_points.join(', ')}
          {fb.matched?.length ? `. You covered ${fb.matched.join(', ')}.` : '.'}
        </Txt>
      )}
      {fb.explanation && (
        <Txt size="sm" muted>
          {fb.explanation}
        </Txt>
      )}
    </AlertBox>
  );
}

function Result({ attempt, onReview, reviewing }) {
  const router = useRouter();
  const estimates = attempt.estimates || [];
  return (
    <Card>
      <View style={styles.between}>
        <Txt size="metric" medium num>
          {num(attempt.score)}
        </Txt>
        <Txt size="sm" muted style={styles.flex}>
          of 100 · your new estimate
        </Txt>
      </View>
      <Txt size="sm" muted num>
        {STOP_REASON[attempt.stop_reason] || 'Session complete.'} {attempt.question_count} questions answered. Your skill gap and readiness are updating.
      </Txt>
      {estimates.length > 1 && (
        <TrendChart
          data={estimates.map((estimate, i) => ({ q: i + 1, estimate }))}
          xKey="q"
          labelFormat={(n) => `Q${n}`}
          series={[{ key: 'estimate', name: 'Estimate' }]}
          domain={[0, 100]}
          height={160}
          ariaLabel="How the estimate moved with each answer"
          summary={`The estimate settled at ${num(attempt.score)} after ${estimates.length} answers.`}
        />
      )}
      <Button onPress={onReview} loading={reviewing}>
        Review answers
      </Button>
      <Button variant="secondary" onPress={() => router.navigate('/career')}>
        See skill gaps
      </Button>
      <Button variant="ghost" onPress={() => router.dismissTo('/assessments')}>
        All assessments
      </Button>
    </Card>
  );
}

// The app's back button does not leave a session by accident: it offers the hold control instead.
function LeaveGuard({ active, onLeave, busy }) {
  const [open, setOpen] = useState(false);
  usePreventRemove(active, () => setOpen(true));
  return (
    <Sheet open={open && active} onClose={() => setOpen(false)} title="Leave this assessment?" description="Your answers are saved, and a session you leave is never scored.">
      <Button onPress={() => setOpen(false)}>Keep going</Button>
      <HoldConfirm tone="neutral" doneLabel="Saved" hint={LEAVE_HINT} onHold={onLeave} busy={busy}>
        Hold to leave
      </HoldConfirm>
    </Sheet>
  );
}

function Session({ attemptId }) {
  const router = useRouter();
  const changed = useDataChanged();
  const scroll = useRef(null);
  // Never from the cache: an old copy could show a question that is already answered.
  const loaded = useApi(`/assessments/attempts/${attemptId}`, { staleTime: 0, gcTime: 0, placeholderData: undefined });
  const [override, setOverride] = useState(null);
  const [feedback, setFeedback] = useState(null); // { fb, question, next }
  const [answered, setAnswered] = useState([]); // this visit's answers, so Previous can show them again
  const [viewIndex, setViewIndex] = useState(null);
  const [busy, setBusy] = useState(null);
  const [left, setLeft] = useState(false);

  const state = override || loaded.data;
  const inProgress = state?.attempt.status === 'in_progress';

  // Each new question, answer or result starts at the top.
  const position = `${state?.question?.id}|${Boolean(feedback)}|${viewIndex}|${Boolean(state?.answers)}`;
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [position]);

  // Leaves only after the guard above has been switched off.
  useEffect(() => {
    if (left) router.dismissTo('/assessments');
  }, [left, router]);

  const run = async (name, fn) => {
    setBusy(name);
    try {
      await fn();
    } catch (err) {
      toast(err.message, { tone: 'risk' });
      // The server has moved on, for example when an earlier reply was lost. Show where it is now.
      if (err.status === 409) await reload().catch(() => {});
    } finally {
      setBusy(null);
    }
  };
  const reload = async () => {
    const fresh = await api.get(`/assessments/attempts/${attemptId}`);
    setFeedback(null);
    setOverride(fresh);
  };
  const scoreChanged = () => changed(['/assessments', '/career', '/dashboard', '/progress', '/recommendations', '/project-recommendations'], CAREER_SECTIONS);

  if (!state) return <Screen>{loaded.error && !loaded.loading ? <ErrorNote error={loaded.error} onRetry={loaded.reload} /> : <Loading label="Loading assessment" />}</Screen>;
  if (state.answers) {
    return (
      <Screen scrollRef={scroll}>
        <AssessmentReview attempt={state.attempt} answers={state.answers} />
      </Screen>
    );
  }

  const { attempt, question } = state;
  const submit = (response) =>
    run('submit', async () => {
      const next = await api.post(`/assessments/attempts/${attempt.id}/answers`, { question_id: question.id, response });
      setOverride(state); // holds this question in place while other data refreshes
      setFeedback({ fb: next.feedback, question, next });
      setAnswered((xs) => [...xs, { question, fb: next.feedback }]);
      if (next.finished) scoreChanged();
    });
  const proceed = () => {
    setOverride({ attempt: feedback.next.attempt, question: feedback.next.question });
    setFeedback(null);
  };
  const finishEarly = () =>
    run('finish', async () => {
      setOverride(await api.post(`/assessments/attempts/${attempt.id}/finish`));
      scoreChanged();
    });
  const leave = () =>
    run('leave', async () => {
      await api.post(`/assessments/attempts/${attempt.id}/abandon`);
      changed(['/assessments/skills', '/progress']);
      toast('Session saved. It will not affect your scores.');
      setLeft(true);
    });

  const finished = Boolean(feedback?.next.finished);
  const guarded = inProgress && !finished && !left;
  const count = feedback ? feedback.next.attempt.question_count : attempt.question_count;
  const viewing = viewIndex === null ? null : answered[viewIndex];
  // While feedback shows, the newest answer is already on screen.
  const earlier = feedback ? answered.length - 1 : answered.length;

  return (
    <Screen scrollRef={scroll}>
      <Title>{attempt.skill_name}</Title>
      {inProgress && (
        <View style={styles.stack}>
          <View style={styles.between}>
            <Txt size="xs" muted num accessibilityLiveRegion="polite">
              {count} answered
            </Txt>
            <Txt size="xs" muted num>
              {attempt.min_questions} to {attempt.max_questions} questions
            </Txt>
          </View>
          <Meter value={count} max={attempt.max_questions} label="Session progress" />
        </View>
      )}

      {viewing ? (
        <Card>
          <QuestionHead q={viewing.question} answered />
          <Feedback fb={viewing.fb} question={viewing.question} />
        </Card>
      ) : feedback ? (
        <Card>
          <QuestionHead q={feedback.question} answered />
          <Feedback fb={feedback.fb} question={feedback.question} />
          <Button onPress={proceed}>{finished ? 'See result' : 'Next question'}</Button>
        </Card>
      ) : null}
      {/* Stays mounted behind an earlier answer, so a half-written reply is kept. */}
      {inProgress && question && !feedback && (
        <View style={viewing && styles.hidden}>
          <Question key={question.id} q={question} onSubmit={submit} busy={busy === 'submit'} />
        </View>
      )}
      {attempt.status === 'completed' && (
        <>
          <Result attempt={attempt} onReview={() => run('review', reload)} reviewing={busy === 'review'} />
          <PracticePanel key={attempt.id} attemptId={attempt.id} skillId={attempt.skill_id} />
          <LyraCard section="assessments" />
        </>
      )}

      {inProgress && !finished && (
        <>
          {answered.length > 0 && (
            <View style={styles.between}>
              <Button variant="secondary" onPress={() => setViewIndex((viewIndex ?? earlier) - 1)} disabled={(viewIndex ?? earlier) <= 0}>
                Previous
              </Button>
              <Txt size="xs" muted style={styles.where}>
                {viewing ? 'Viewing an earlier answer' : 'Current question'}
              </Txt>
              <Button variant="secondary" onPress={() => setViewIndex(viewIndex + 1 >= earlier ? null : viewIndex + 1)} disabled={!viewing}>
                Next
              </Button>
            </View>
          )}
          <View style={styles.actions}>
            {attempt.question_count >= attempt.min_questions && !feedback && (
              <Button variant="secondary" onPress={finishEarly} loading={busy === 'finish'} disabled={Boolean(busy)}>
                Finish now
              </Button>
            )}
            <HoldConfirm tone="neutral" doneLabel="Saved" hint={LEAVE_HINT} onHold={leave} busy={Boolean(busy)}>
              Leave
            </HoldConfirm>
          </View>
        </>
      )}
      <LeaveGuard active={guarded} onLeave={leave} busy={Boolean(busy)} />
    </Screen>
  );
}

export function SessionScreen() {
  const { attemptId } = useLocalSearchParams();
  return <Session key={attemptId} attemptId={attemptId} />;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  where: { flex: 1, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 12 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  hidden: { display: 'none' },
});

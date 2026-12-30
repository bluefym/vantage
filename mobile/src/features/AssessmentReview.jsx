import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { DIFFICULTY } from '@shared/assessments';
import { date, num } from '@shared/format';
import { StatusBadge } from '@/components/status';
import { Button, Card, Loading, PageIntro, Title, Txt } from '@/components/ui';
import { useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';

// Lyra explains a wrong answer after scoring. The score never changes.
function Explain({ attemptId, answerId }) {
  const { colors, radius } = useTheme();
  const explain = useApiMutation(() => api.post(`/assessments/attempts/${attemptId}/answers/${answerId}/explain`));
  if (explain.isPending) return <Loading label="Lyra is writing an explanation" />;
  if (explain.data) {
    return (
      <View accessibilityLiveRegion="polite" style={[styles.lyra, { borderRadius: radius.control, borderColor: colors.border, backgroundColor: colors.accent }]}>
        <Txt size="sm" muted>
          Lyra{explain.data.generated_offline ? ' · generated offline' : ''}
        </Txt>
        <Txt size="sm">{explain.data.text}</Txt>
      </View>
    );
  }
  return (
    <View style={styles.stack}>
      {explain.error && (
        <Txt size="sm" muted accessibilityLiveRegion="polite">
          {explain.error.message}
        </Txt>
      )}
      <Button variant="secondary" onPress={() => explain.mutate()}>
        Ask Lyra to explain
      </Button>
    </View>
  );
}

function Options({ a }) {
  const { colors, radius } = useTheme();
  return (
    <View style={styles.stack}>
      {a.options.map((o) => {
        const answer = String(o.id) === String(a.expected.option_id);
        const chosen = String(o.id) === String(a.response);
        return (
          <View key={o.id} accessible style={[styles.option, { borderRadius: radius.control, borderColor: answer ? colors.statusOnTrack : chosen ? colors.statusWatch : colors.border }]}>
            <Txt size="sm">{o.text}</Txt>
            {(answer || chosen) && (
              <View style={styles.mark}>
                {answer && <Check size={14} color={colors.statusOnTrack} />}
                <Txt size="xs" medium>
                  {answer && chosen ? 'Correct answer, your choice' : answer ? 'Correct answer' : 'Your choice'}
                </Txt>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// Every question of a finished session, with the answer and its explanation.
export function AssessmentReview({ attempt, answers }) {
  const router = useRouter();
  return (
    <>
      <View style={styles.stack}>
        <Title>{attempt.skill_name} review</Title>
        <PageIntro
          description={`${date(attempt.finished_at)} · ${attempt.question_count} questions${attempt.status === 'completed' ? ` · score ${num(attempt.score)}` : ' · left early, not scored'}`}
          actions={
            <Button variant="secondary" onPress={() => router.dismissTo('/assessments')}>
              All skill quizzes
            </Button>
          }
        />
      </View>
      {answers.map((a) => (
        <Card key={a.id}>
          <View style={styles.top}>
            <Txt size="sm" muted num>
              Question {a.sequence_no} · {DIFFICULTY[a.difficulty]}
            </Txt>
            <StatusBadge status={a.correct ? 'on-track' : 'watch'} label={a.correct ? 'Correct' : a.score_fraction > 0 ? 'Partly correct' : 'Not correct'} />
          </View>
          <Txt medium>{a.question}</Txt>
          {a.type === 'mcq' ? (
            <Options a={a} />
          ) : (
            <View style={styles.stack}>
              <Txt size="sm" muted>
                Your answer
              </Txt>
              <Txt size="sm">{a.response || '–'}</Txt>
              <Txt size="sm" muted>
                Key points: {a.expected.key_points.join(', ')}
              </Txt>
            </View>
          )}
          {a.explanation && (
            <Txt size="sm" muted>
              {a.explanation}
            </Txt>
          )}
          {!a.correct && <Explain attemptId={attempt.id} answerId={a.id} />}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  option: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lyra: { borderWidth: 1, padding: 12, gap: 4 },
});

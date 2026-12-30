import { StyleSheet } from 'react-native';
import { num } from '@shared/format';
import { Sheet } from '@/components/Sheet';
import { Button, Txt } from '@/components/ui';
import { useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';

// Shown on retakes only: start now, or save it to My next steps for later.
export function RetakeSheet({ skill, open, onClose, onStarted }) {
  const decide = useApiMutation((decision) => api.post(`/assessments/skills/${skill.skill_id}/decision`, { decision }), {
    invalidate: ['/assessments/skills', '/progress'],
    onSuccess: (r, decision) => {
      onClose();
      if (decision === 'now') onStarted(r.attempt.id);
      else toast('Added to My next steps. Start it whenever you are ready.', { tone: 'ok' });
    },
    onError: (err) => toast(err.message, { tone: 'risk' }),
  });
  if (!skill) return null;
  const option = (decision, label, variant) => (
    <Button variant={variant} onPress={() => decide.mutate(decision)} loading={decide.isPending && decide.variables === decision} disabled={decide.isPending} style={styles.flex}>
      {label}
    </Button>
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Retake ${skill.name}?`}
      footer={
        <>
          {option('now', 'Start now')}
          {option('later', 'Do it later', 'secondary')}
        </>
      }
    >
      <Txt size="sm" muted num>
        You scored{' '}
        <Txt size="sm" medium num>
          {num(skill.last_score)}%
        </Txt>{' '}
        last time. Start now, or do it later? Your score updates when you finish.
      </Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });

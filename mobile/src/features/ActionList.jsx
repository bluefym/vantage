import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Button, EmptyState, Rows, Txt } from '@/components/ui';
import { hrefOf } from '@/lib/navigation';
import { useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';

const REFRESH = ['/dashboard', '/actions', '/progress'];

// Prioritised next steps. Marking one done can be undone from the toast.
export function ActionList({ actions, emptyText = 'Nothing waiting. Add records or take an assessment to get fresh next steps.' }) {
  const { colors } = useTheme();
  const router = useRouter();
  const failed = (err) => toast(err.message, { tone: 'risk' });
  const undo = useApiMutation((a) => api.post(`/actions/${a.id}/undo`), { invalidate: REFRESH, onError: failed });
  const done = useApiMutation((a) => api.post(`/actions/${a.id}/done`), {
    invalidate: REFRESH,
    onSuccess: (_d, a) => toast('Marked as done.', { tone: 'ok', action: { label: 'Undo', onClick: () => undo.mutate(a) } }),
    onError: failed,
  });
  if (!actions?.length) return <EmptyState title="You are up to date">{emptyText}</EmptyState>;

  return (
    <Rows
      items={actions}
      render={(a, i) => (
        <View style={styles.row}>
          <View importantForAccessibility="no-hide-descendants" style={[styles.number, { borderColor: colors.border }]}>
            <Txt size="xs" muted num>
              {i + 1}
            </Txt>
          </View>
          <Pressable disabled={!a.link_path} accessibilityRole={a.link_path ? 'link' : undefined} onPress={() => router.navigate(hrefOf(a.link_path))} style={({ pressed }) => [styles.text, { opacity: pressed ? 0.6 : 1 }]}>
            <Txt size="sm" medium>
              {a.title}
            </Txt>
            {a.detail && (
              <Txt size="sm" muted>
                {a.detail}
              </Txt>
            )}
          </Pressable>
          {a.status === 'open' && (
            <Button variant="secondary" icon={Check} loading={done.isPending && done.variables?.id === a.id} onPress={() => done.mutate(a)} accessibilityLabel={`Mark "${a.title}" as done`} style={styles.done}>
              Done
            </Button>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  number: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minHeight: 48, gap: 2 },
  done: { paddingHorizontal: 12 },
});

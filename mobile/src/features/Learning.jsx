import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { date } from '@shared/format';
import { Button, Card, EmptyState, ExternalLink, QueryState, Rows, Txt } from '@/components/ui';
import { useApi } from '@/lib/queries';
import { Done, useRecommendationActions } from './CourseOptions';

// What the student marked as enrolled or completed.
// onBrowse: what the empty state's button does; it opens Courses unless the caller is that page.
export function LearningCard({ onBrowse }) {
  const router = useRouter();
  const list = useApi('/recommendations/learning');
  const { onEvent, busyId, dialog, offerToAdd } = useRecommendationActions();
  const items = list.data?.learning;
  return (
    <Card title="Learning" subtitle="Courses and certifications you marked as enrolled or completed.">
      {!items ? (
        <QueryState query={list} label="Loading learning" />
      ) : items.length ? (
        <Rows
          items={items}
          render={(x) => (
            <View style={styles.row}>
              <View>
                <Txt size="sm" medium>
                  {x.title}
                </Txt>
                <Txt size="xs" muted>
                  {x.skill_name} · {x.completed_at ? `completed ${date(x.completed_at)}` : `enrolled ${date(x.enrolled_at)}`}
                </Txt>
                <Txt size="xs" muted>
                  {x.provider}
                  {x.is_active ? '' : ' · no longer listed'}
                </Txt>
              </View>
              {x.is_active && (
                <ExternalLink url={x.url} about={x.title} onOpen={() => onEvent(x, 'viewed')}>
                  View details
                </ExternalLink>
              )}
              {x.status === 'enrolled' ? (
                <Button variant="secondary" loading={busyId === x.id} accessibilityLabel={`Mark completed: ${x.title}`} onPress={() => onEvent(x, 'completed')} style={styles.start}>
                  Mark completed
                </Button>
              ) : x.in_certifications ? (
                <Done>In your certifications</Done>
              ) : (
                <Button variant="secondary" accessibilityLabel={`Add ${x.title} to certifications`} onPress={() => offerToAdd(x)} style={styles.start}>
                  Add to certifications
                </Button>
              )}
            </View>
          )}
        />
      ) : (
        <EmptyState
          title="Nothing here yet"
          action={
            <Button variant="secondary" onPress={onBrowse || (() => router.navigate('/courses'))}>
              Browse courses
            </Button>
          }
        >
          When you mark an option as enrolled on the Courses page, it appears here.
        </EmptyState>
      )}
      {dialog}
    </Card>
  );
}

const styles = StyleSheet.create({ row: { gap: 6 }, start: { alignSelf: 'flex-start' } });

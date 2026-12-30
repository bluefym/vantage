import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { date, humanise, num, statusLine, statusOf } from '@shared/format';
import { MILESTONE_LABELS } from '@shared/labels';
import { Tabs } from '@/components/form';
import { Screen } from '@/components/layout';
import { Badge, StatusBadge } from '@/components/status';
import { TopFactors } from '@/components/TopFactors';
import { AlertBox, Button, Card, EmptyState, Meter, PageIntro, QueryState, Rows, Txt } from '@/components/ui';
import { useApi, useApiMutation, useDataChanged } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';
import { useSectionScroll } from '@/lib/useSectionScroll';
import { ActionList } from './ActionList';
import { LearningCard } from './Learning';
import { RetakeSheet } from './RetakeSheet';

const STEPS = [
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Done' },
];

function Signals({ academic, career }) {
  return (
    <>
      <Card title="Grades and attendance" action={<Badge status={academic.status} />}>
        {academic.status && <Txt size="sm">{statusLine(academic.status, academic.top_features)}</Txt>}
        <Txt size="sm" muted>
          Trend: {statusOf(academic.trend).label}
        </Txt>
        <TopFactors items={academic.top_features} />
      </Card>
      <Card title="Job skills" action={career.needs_role ? null : <Badge status={career.status} />}>
        {career.needs_role ? (
          <Txt size="sm" muted>
            Pick a job goal to track your job readiness.
          </Txt>
        ) : (
          <View>
            <Txt size="sm" num>
              Job readiness: {num(career.readiness_score)} of 100. {career.required - career.gaps_open} of {career.required} needed skills are at target.
            </Txt>
            <Txt size="sm" muted>
              Trend: {statusOf(career.trend).label}
            </Txt>
          </View>
        )}
      </Card>
    </>
  );
}

function Pending({ items, onStart }) {
  const remove = useApiMutation((x) => api.del(`/assessments/pending/${x.id}`), { invalidate: ['/progress', '/assessments/skills'], onError: (err) => toast(err.message, { tone: 'risk' }) });
  return (
    <Card title="Saved skill quizzes" subtitle="Quizzes you chose to do later.">
      {items.length ? (
        <Rows
          items={items}
          render={(x) => (
            <View style={styles.row}>
              <View>
                <Txt size="sm" medium>
                  {x.name}
                </Txt>
                <Txt size="sm" muted num>
                  Saved {date(x.created_at)}
                  {x.last_score != null && ` · last score ${num(x.last_score)}`}
                </Txt>
              </View>
              <View style={styles.actions}>
                <Button accessibilityLabel={`Start ${x.name} now`} onPress={() => onStart(x)}>
                  Start now
                </Button>
                <Button variant="ghost" accessibilityLabel={`Remove ${x.name}`} loading={remove.isPending && remove.variables?.id === x.id} onPress={() => remove.mutate(x)}>
                  Remove
                </Button>
              </View>
            </View>
          )}
        />
      ) : (
        <EmptyState title="Nothing saved for later">When you choose “Do it later” on a quiz, it waits here.</EmptyState>
      )}
    </Card>
  );
}

function Milestone({ m }) {
  const done = m.status === 'done' || m.status === 'completed';
  const share = m.target_value ? Math.min(100, ((m.current_value ?? 0) / m.target_value) * 100) : done ? 100 : 0;
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Txt size="sm" medium style={styles.name}>
          {m.title}
        </Txt>
        <StatusBadge status={done ? 'on-track' : 'neutral'} label={done ? 'Reached' : MILESTONE_LABELS[m.kind] || humanise(m.kind)} />
      </View>
      {m.target_value != null && (
        <>
          <View style={styles.top}>
            <Txt size="sm" muted num>
              {num(m.current_value)}
            </Txt>
            <Txt size="sm" muted num>
              Target {num(m.target_value)}
            </Txt>
          </View>
          <Meter value={share} tone={done ? 'ok' : 'neutral'} label={m.title} />
        </>
      )}
      {done && m.completed_at && (
        <Txt size="sm" muted>
          Reached {date(m.completed_at)}
        </Txt>
      )}
    </View>
  );
}

function NextSteps() {
  const acts = useApi('/actions');
  const [tab, setTab] = useState('open');
  const actions = (acts.data?.actions || []).filter((a) => a.status === tab);
  return (
    <Card title="Do these next">
      <Tabs label="Do these next" value={tab} onChange={setTab} tabs={STEPS} />
      {acts.data ? <ActionList actions={actions} emptyText={tab === 'done' ? 'Steps you finish appear here.' : undefined} /> : <QueryState query={acts} label="Loading next steps" />}
    </Card>
  );
}

export function ProgressScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { section } = useLocalSearchParams();
  const changed = useDataChanged();
  const p = useApi('/progress');
  // The sheet keeps its skill while it slides away.
  const [retake, setRetake] = useState({ open: false, skill: null });
  const sectionDone = useCallback(() => navigation.setParams({ section: undefined }), [navigation]);
  const { placeOf, scrollProps } = useSectionScroll(section, sectionDone);

  if (!p.data) {
    return (
      <Screen>
        <QueryState query={p} label="Loading your next steps" />
      </Screen>
    );
  }
  const { milestones, pending_assessments: pending, signals } = p.data;
  const refresh = () => {
    changed(['/actions', '/recommendations/learning']);
    return p.reload();
  };
  return (
    <>
      <Screen onRefresh={refresh} {...scrollProps}>
        <PageIntro description="What to do next, the quizzes you saved for later, and your milestones." />
        <Signals academic={signals.academic} career={signals.career} />
        {signals.alerts.map((a) => (
          <AlertBox key={a.id} tone={a.status_tone} title={a.title} action={<Badge status={a.status_tone} label={a.status_label} />}>
            {a.message}
          </AlertBox>
        ))}
        <View onLayout={placeOf('pending')}>
          <Pending items={pending} onStart={(x) => setRetake({ open: true, skill: x })} />
        </View>
        <View onLayout={placeOf('learning')}>
          <LearningCard />
        </View>
        <Card title="Milestones">{milestones.length ? <Rows items={milestones} render={(m) => <Milestone m={m} />} /> : <EmptyState title="No milestones yet">Milestones appear as you pick a job goal, add records and take skill quizzes.</EmptyState>}</Card>
        <NextSteps />
      </Screen>
      <RetakeSheet skill={retake.skill} open={retake.open} onClose={() => setRetake((r) => ({ ...r, open: false }))} onStarted={(id) => router.push(`/assessments/session/${id}`)} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

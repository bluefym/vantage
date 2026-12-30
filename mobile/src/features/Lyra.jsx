import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { date } from '@shared/format';
import { SECTION_LABELS } from '@shared/labels';
import { LYRA_SECTIONS, weeksOf } from '@shared/lyra';
import { Select, Tabs } from '@/components/form';
import { HoldConfirm } from '@/components/HoldConfirm';
import { KeyboardFill } from '@/components/layout';
import { LyraCard } from '@/components/LyraCard';
import { Card, EmptyState, PageIntro, QueryState, Rows, Txt } from '@/components/ui';
import { useApi, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { toast } from '@/lib/toast';
import { LyraChat } from './LyraChat';
import { LyraSettings } from './LyraSettings';

const TABS = [
  { value: 'chat', label: 'Chat' },
  { value: 'cards', label: 'Suggestions' },
  { value: 'summaries', label: 'Weekly summaries' },
  { value: 'settings', label: 'Settings' },
];
const SECTION_OPTIONS = [{ value: '', label: 'All sections' }, ...LYRA_SECTIONS.map((value) => ({ value, label: SECTION_LABELS[value] }))];

function Week({ week, items }) {
  return (
    <View style={styles.week}>
      <Txt size="sm" muted accessibilityRole="header">
        Week of {date(week)}
      </Txt>
      {items.map((x) => (
        <View key={x.id}>
          <Txt size="sm" muted>
            {SECTION_LABELS[x.section]}
            {x.generated_offline ? ' · generated offline' : ''}
          </Txt>
          <Txt size="sm">{x.summary_text}</Txt>
        </View>
      ))}
      {!items.length && (
        <Txt size="sm" muted>
          No changes
        </Txt>
      )}
    </View>
  );
}

function Summaries() {
  const [section, setSection] = useState('');
  const s = useApi(`/lyra/summaries${section ? `?section=${section}` : ''}`);
  const clear = useApiMutation(() => api.post('/lyra/clear', { target: 'summaries' }), { invalidate: ['/lyra/summaries'], onError: (err) => toast(err.message, { tone: 'risk' }) });
  const weeks = weeksOf(s.data?.summaries || []);
  return (
    <Card title="Weekly summaries" subtitle="A short note for each section, every week. Newest first.">
      <Select label="Section" value={section} onChange={setSection} options={SECTION_OPTIONS} />
      {weeks.length > 0 && (
        <HoldConfirm doneLabel="Cleared" busy={clear.isPending} hint="Press and hold to clear past summaries. New ones start from next week." onHold={() => clear.mutate()} style={styles.start}>
          Clear history
        </HoldConfirm>
      )}
      {!s.data ? <QueryState query={s} label="Loading summaries" /> : weeks.length ? <Rows key={section} items={weeks} keyOf={(w) => w.week} step={6} render={(w) => <Week {...w} />} /> : <EmptyState title="No summaries yet">Summaries are written at the end of each week you have data.</EmptyState>}
    </Card>
  );
}

function Settings() {
  const s = useApi('/settings');
  return s.data ? (
    <Card title="Lyra settings">
      <LyraSettings settings={s.data} />
    </Card>
  ) : (
    <QueryState query={s} />
  );
}

export function LyraScreen() {
  const [tab, setTab] = useState('chat');
  return (
    <KeyboardFill>
      <View style={styles.pinned}>
        <Tabs scroll label="Lyra" value={tab} onChange={setTab} tabs={TABS} />
      </View>
      {tab === 'chat' ? (
        <LyraChat />
      ) : (
        <ScrollView key={tab} style={styles.flex} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <PageIntro description="Lyra reads your numbers with you. It starts with what is going well, then the next step." />
          {tab === 'cards' && LYRA_SECTIONS.map((s) => <LyraCard key={s} section={s} title={SECTION_LABELS[s]} />)}
          {tab === 'summaries' && <Summaries />}
          {tab === 'settings' && <Settings />}
        </ScrollView>
      )}
    </KeyboardFill>
  );
}

const width = { width: '100%', maxWidth: 640, alignSelf: 'center' };
const styles = StyleSheet.create({
  flex: { flex: 1 },
  pinned: { ...width, paddingHorizontal: 16, paddingTop: 12 },
  page: { ...width, padding: 16, paddingBottom: 32, gap: 20 },
  start: { alignSelf: 'flex-start' },
  week: { gap: 8 },
});

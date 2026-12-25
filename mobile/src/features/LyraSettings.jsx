import { StyleSheet, View } from 'react-native';
import { useSaveState } from '@shared/useSaveState';
import { RadioGroup, Switch } from '@/components/form';
import { SaveStatus, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { ACADEMIC_SECTIONS, CAREER_SECTIONS, useApiMutation } from '@/lib/queries';
import { api } from '@/lib/session';

const LENGTHS = [
  { value: 'short', label: 'Short' },
  { value: 'detailed', label: 'Detailed' },
];

// Lyra display settings, saved through the API. Shown on the Lyra tab and in Settings.
export function LyraSettings({ settings }) {
  const { reloadMe } = useAuth();
  const save = useSaveState();
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), {
    invalidate: ['/settings'],
    // A new response length rewrites every card.
    lyra: (body) => (body.lyra_response_length ? [...ACADEMIC_SECTIONS, ...CAREER_SECTIONS] : []),
  });
  const patch = (body) =>
    save
      .run(async () => {
        await mutation.mutateAsync(body);
        await reloadMe();
      })
      .catch(() => {});
  return (
    <View style={styles.stack}>
      <View>
        <Txt size="sm" medium>
          Response length
        </Txt>
        <RadioGroup label="Response length" value={settings.lyra.response_length} onChange={(v) => v !== settings.lyra.response_length && patch({ lyra_response_length: v })} options={LENGTHS} disabled={save.saving} />
        <Txt size="xs" muted>
          Applies to suggestion cards, chat and weekly summaries.
        </Txt>
      </View>
      <Switch label="Show suggestion cards expanded" hint="Cards can still be collapsed one at a time." checked={settings.lyra.cards_expanded} disabled={save.saving} onChange={(v) => patch({ lyra_cards_expanded: v })} />
      <SaveStatus state={save.state} error={save.error} />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: 16 } });

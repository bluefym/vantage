import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, CircleDashed, CloudOff, Sparkles } from 'lucide-react-native';
import { format } from 'date-fns';
import { LABELS } from '@shared/labels';
import { lyraStateOf } from '@shared/lyra';
import { useAuth } from '@/lib/auth';
import { hrefOf } from '@/lib/navigation';
import { useLyraSuggestion } from '@/lib/queries';
import { useTheme } from '@/lib/theme';
import { Card, IconButton, Skeleton, TextLink, Txt } from './ui';

function State({ state, card }) {
  const { colors } = useTheme();
  if (state === 'ready') {
    return card.generated_at ? (
      <Txt size="xs" muted num>
        Updated at {format(new Date(card.generated_at), 'HH:mm')}
      </Txt>
    ) : null;
  }
  const [Icon, label] = { loading: [null, 'Updating'], offline: [CloudOff, 'Generated offline'], 'missing-data': [CircleDashed, 'Data missing'] }[state];
  return (
    <View accessibilityLiveRegion="polite" style={styles.row}>
      {Icon ? <Icon size={14} color={colors.mutedForeground} /> : <ActivityIndicator size={14} color={colors.mutedForeground} />}
      <Txt size="xs" muted>
        {label}
      </Txt>
    </View>
  );
}

// One section's suggestion. While it updates, the previous text stays on screen.
export function LyraCard({ section, title = LABELS.lyraCard }) {
  const router = useRouter();
  const { me } = useAuth();
  const { colors } = useTheme();
  const q = useLyraSuggestion(section);
  // Tabs stay open behind each other, so the saved preference applies until this card is toggled.
  const [toggled, setToggled] = useState(null);
  const expanded = toggled ?? me?.student?.lyra_cards_expanded ?? true;
  const card = q.data?.suggestion;
  const state = lyraStateOf(q);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Sparkles size={16} color={colors.mutedForeground} />
        <View style={styles.title}>
          <Txt size="sm" medium accessibilityRole="header">
            {title}
          </Txt>
          {card && <State state={state} card={card} />}
        </View>
        <IconButton icon={expanded ? ChevronUp : ChevronDown} label={expanded ? `Collapse ${title}` : `Expand ${title}`} accessibilityState={{ expanded }} onPress={() => setToggled(!expanded)} />
      </View>
      {expanded && (
        <View style={styles.body}>
          {card?.text ? (
            <>
              <Txt size="sm" muted={state === 'loading'}>
                {card.text}
              </Txt>
              {card.next_step?.path && <TextLink onPress={() => router.navigate(hrefOf(card.next_step.path))}>{card.next_step.label}</TextLink>}
            </>
          ) : q.error ? (
            <Txt size="sm" muted>
              Suggestions are unavailable right now. Your data is safe; try again shortly.
            </Txt>
          ) : (
            <View accessible accessibilityLabel="Reading your latest numbers" style={styles.waiting}>
              <Skeleton height={14} />
              <Skeleton height={14} width="92%" />
              <Skeleton height={14} width="66%" />
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 0, paddingVertical: 8, paddingRight: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { paddingRight: 8, paddingTop: 4, paddingBottom: 8 },
  waiting: { gap: 8 },
});

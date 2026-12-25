import { StyleSheet, View } from 'react-native';
import { featureLabel, num } from '@shared/format';
import { useTheme } from '@/lib/theme';
import { Txt } from './ui';

// What moved a prediction most.
export function TopFactors({ items, limit = 3 }) {
  const { colors } = useTheme();
  const list = (items || []).filter((f) => f.feature !== 'points').slice(0, limit);
  if (!list.length) return null;
  return (
    <View style={styles.stack}>
      <Txt size="xs" muted>
        Main factors
      </Txt>
      <View style={styles.row}>
        {list.map((f) => (
          <View key={f.feature} style={[styles.pill, { borderColor: colors.border }]}>
            <Txt size="xs" num>
              {featureLabel(f.feature)}
              {typeof f.value === 'number' && (
                <Txt size="xs" muted>
                  {' '}
                  {num(f.value, 1)}
                </Txt>
              )}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
});

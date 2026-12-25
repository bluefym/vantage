// The basic pieces every screen uses. Colours come from the theme; weights are 400 and 500 only.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/lib/theme';

const SIZES = { xs: 12, sm: 14, base: 16, lg: 18, title: 24 };

export function Txt({ size = 'base', medium = false, muted = false, color, num = false, style, ...props }) {
  const { colors } = useTheme();
  const fontSize = SIZES[size];
  return (
    <Text
      {...props}
      style={[
        {
          color: color || (muted ? colors.mutedForeground : colors.foreground),
          fontFamily: medium ? 'Inter_500Medium' : 'Inter_400Regular',
          fontSize,
          lineHeight: Math.round(fontSize * (size === 'title' ? 1.2 : 1.5)),
        },
        num && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}

export const Title = (props) => <Txt size="title" medium accessibilityRole="header" {...props} />;

export function Card({ style, ...props }) {
  const { colors } = useTheme();
  return <View {...props} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]} />;
}

// primary: solid black or white. secondary: the solid glass fallback. link: text only.
export function Button({ children, onPress, variant = 'primary', loading = false, disabled = false, style, ...props }) {
  const { colors } = useTheme();
  const off = disabled || loading;
  const look = {
    primary: { backgroundColor: colors.primary, borderColor: colors.primary },
    secondary: { backgroundColor: colors.glassSolid, borderColor: colors.border },
    link: { backgroundColor: 'transparent', borderColor: 'transparent' },
  }[variant];
  const text = variant === 'primary' ? colors.primaryForeground : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      {...props}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, look, { opacity: off ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      {loading && <ActivityIndicator size="small" color={text} />}
      <Txt size="sm" medium color={text} style={styles.center}>
        {children}
      </Txt>
    </Pressable>
  );
}

const TONES = { risk: 'statusRisk', watch: 'statusWatch', ok: 'statusOnTrack' };

export function AlertBox({ tone = 'risk', title }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.alert, { borderColor: colors[TONES[tone]], backgroundColor: colors.card }]}>
      <Txt size="sm">{title}</Txt>
    </View>
  );
}

export function Loading({ label = 'Loading' }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.loading}>
      <ActivityIndicator color={colors.foreground} />
      <Txt size="sm" muted>
        {label}
      </Txt>
    </View>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <View style={styles.stack}>
      <AlertBox title={error.message} />
      {onRetry && (
        <Button variant="secondary" onPress={onRetry}>
          Try again
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 16 },
  button: { minHeight: 48, borderWidth: 1, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  center: { textAlign: 'center', flexShrink: 1 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  loading: { padding: 32, alignItems: 'center', gap: 12 },
  stack: { gap: 12 },
});

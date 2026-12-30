// The basic pieces every screen uses. Colours, fonts, text sizes and corners come from the theme.
// Anything marked as a header uses the theme's heading font.
import { Children, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, ExternalLink as ExternalIcon, Eye, GitCompareArrows, Info } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { toast } from '@/lib/toast';

export function Txt({ size = 'base', medium = false, muted = false, color, num = false, style, ...props }) {
  const { colors, type, font, leading } = useTheme();
  const fontSize = type[size];
  const heading = props.accessibilityRole === 'header';
  return (
    <Text
      {...props}
      style={[
        {
          color: color || (muted ? colors.mutedForeground : colors.foreground),
          fontFamily: heading ? font.heading : medium ? font.medium : font.body,
          fontSize,
          lineHeight: Math.round(fontSize * (heading || fontSize >= 24 ? 1.2 : leading)),
        },
        num && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}

export const Title = (props) => <Txt size="title" medium accessibilityRole="header" {...props} />;

export function PageIntro({ description, actions }) {
  return (
    <View style={styles.stack}>
      {description && (
        <Txt size="sm" muted>
          {description}
        </Txt>
      )}
      {actions && <View style={styles.actions}>{actions}</View>}
    </View>
  );
}

// ---- Buttons --------------------------------------------------------------------------------
// primary: the theme's one solid fill. secondary: solid with a border. ghost and link: text only.
export function Button({ children, onPress, variant = 'primary', icon: Icon, loading = false, disabled = false, style, ...props }) {
  const { colors, radius } = useTheme();
  const off = disabled || loading;
  const plain = { backgroundColor: 'transparent', borderColor: 'transparent' };
  const look =
    {
      primary: { backgroundColor: colors.primary, borderColor: colors.primaryBorder },
      secondary: { backgroundColor: colors.card, borderColor: colors.border },
    }[variant] || plain;
  const text = variant === 'primary' ? colors.primaryForeground : variant === 'link' ? colors.link : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      {...props}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, look, { borderRadius: radius.control }, { opacity: off ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      {loading ? <ActivityIndicator size="small" color={text} /> : Icon && <Icon size={16} color={text} />}
      <Txt size="sm" medium color={text} style={styles.center}>
        {children}
      </Txt>
    </Pressable>
  );
}

// Icon only. The label is what TalkBack reads.
export function IconButton({ icon: Icon, label, onPress, style, ...props }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...props} style={({ pressed }) => [styles.iconButton, { borderRadius: radius.control }, pressed && { backgroundColor: colors.accent }, style]}>
      <Icon size={18} color={colors.foreground} />
    </Pressable>
  );
}

// A quiet link to another page, aligned with the text around it.
export function TextLink({ children, onPress, ...props }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} {...props} style={({ pressed }) => [styles.textLink, { opacity: pressed ? 0.6 : 1 }]}>
      <Txt size="sm" medium color={colors.link} style={styles.shrink}>
        {children}
      </Txt>
      <ArrowRight size={14} color={colors.link} />
    </Pressable>
  );
}

// Opens a page in the phone's browser. The address is used exactly as the API sends it.
export function ExternalLink({ children, url, about, onOpen }) {
  const { colors } = useTheme();
  const open = () => {
    onOpen?.();
    Linking.openURL(url).catch(() => toast('This link could not be opened.', { tone: 'risk' }));
  };
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${children} for ${about}, opens in your browser`} onPress={open} style={({ pressed }) => [styles.textLink, { opacity: pressed ? 0.6 : 1 }]}>
      <Txt size="sm" medium color={colors.link} style={[styles.shrink, styles.underline]}>
        {children}
      </Txt>
      <ExternalIcon size={14} color={colors.link} />
    </Pressable>
  );
}

// ---- Layout ---------------------------------------------------------------------------------

// Solid card. A header action sits under the title, as it does on the web at phone width.
export function Card({ title, subtitle, action, children, style, ...props }) {
  const { colors, radius, pad, shadow } = useTheme();
  return (
    <View {...props} style={[styles.card, shadow, { padding: pad, borderRadius: radius.card, backgroundColor: colors.card, borderColor: colors.border }, style]}>
      {(title || subtitle || action) && (
        <View style={styles.cardHeader}>
          {title && (
            <Txt medium accessibilityRole="header">
              {title}
            </Txt>
          )}
          {subtitle && (
            <Txt size="sm" muted>
              {subtitle}
            </Txt>
          )}
          {action && <View style={styles.actions}>{action}</View>}
        </View>
      )}
      {children}
    </View>
  );
}

// Two columns of figures.
export function Grid({ children }) {
  return (
    <View style={styles.grid}>
      {Children.toArray(children).map((c) => (
        <View key={c.key} style={styles.cell}>
          {c}
        </View>
      ))}
    </View>
  );
}

// A list with a thin line between its rows. Long ones open 20 rows at a time, so phones stay smooth.
export function Rows({ items, render, keyOf = (item) => item.id, step = 20 }) {
  const { colors } = useTheme();
  const [limit, setLimit] = useState(step);
  return (
    <View>
      {items.slice(0, limit).map((item, i) => (
        <View key={keyOf(item, i)} style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
          {render(item, i)}
        </View>
      ))}
      {items.length > limit && (
        <Button variant="secondary" onPress={() => setLimit(limit + step)}>
          Show more ({items.length - limit} left)
        </Button>
      )}
    </View>
  );
}

export function Stat({ label, value, hint, children }) {
  return (
    <View style={styles.stat}>
      <Txt size="sm" muted>
        {label}
      </Txt>
      <Txt size="title" medium num>
        {value}
      </Txt>
      {hint && (
        <Txt size="sm" muted num>
          {hint}
        </Txt>
      )}
      {children}
    </View>
  );
}

// ---- States ---------------------------------------------------------------------------------

// Title, body and at most one action.
export function EmptyState({ title, children, action }) {
  const { colors, radius } = useTheme();
  return (
    <View style={[styles.empty, { borderRadius: radius.box, borderColor: colors.border }]}>
      <Txt medium style={styles.center}>
        {title}
      </Txt>
      {children && (
        <Txt size="sm" muted style={styles.center}>
          {children}
        </Txt>
      )}
      {action && <View style={styles.emptyAction}>{action}</View>}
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

// What to show until a query has data: the error with a retry, or a loading line.
export function QueryState({ query, label }) {
  return query.error && !query.loading ? <ErrorNote error={query.error} onRetry={query.reload} /> : <Loading label={label} />;
}

// Holds the space of content that is loading. It stays still, so nothing animates while waiting.
export function Skeleton({ height = 16, width = '100%', style }) {
  const { colors } = useTheme();
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ height, width, borderRadius: 4, backgroundColor: colors.accent }, style]} />;
}

const ALERT = {
  risk: { icon: AlertTriangle, color: 'statusRisk' },
  watch: { icon: Eye, color: 'statusWatch' },
  ok: { icon: CheckCircle2, color: 'statusOnTrack' },
  divergence: { icon: GitCompareArrows, color: 'statusDivergence' },
  neutral: { icon: Info, color: 'mutedForeground' },
};

// Alerts are solid; status colour appears only on the left border and the icon.
export function AlertBox({ tone = 'neutral', title, children, action }) {
  const { colors, radius } = useTheme();
  const { icon: Icon, color } = ALERT[tone] || ALERT.neutral;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.alert, { borderRadius: radius.box, backgroundColor: colors.card, borderColor: colors.border, borderLeftColor: tone === 'neutral' ? colors.border : colors[color] }]}>
      <View style={styles.alertIcon}>
        <Icon size={16} color={colors[color]} />
      </View>
      <View style={styles.alertBody}>
        {title && (
          <Txt size="sm" medium>
            {title}
          </Txt>
        )}
        {typeof children === 'string' ? (
          <Txt size="sm" muted>
            {children}
          </Txt>
        ) : (
          children
        )}
        {action && <View style={styles.actions}>{action}</View>}
      </View>
    </View>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <AlertBox
      tone="risk"
      title={error.message || String(error)}
      action={
        onRetry && (
          <Button variant="secondary" onPress={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}

// Inline result next to a section's save button (state comes from shared/useSaveState.js).
export function SaveStatus({ state, error }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.saved}>
      {state === 'saved' && (
        <>
          <Check size={16} color={colors.mutedForeground} />
          <Txt size="sm" muted>
            Saved
          </Txt>
        </>
      )}
      {state === 'error' && (
        <Txt size="sm" color={colors.destructive}>
          {error?.message || 'Could not save. Try again.'}
        </Txt>
      )}
    </View>
  );
}

// A thin bar for a value out of max. Neutral by default; tone only where the value carries status.
export function Meter({ value, max = 100, tone = 'neutral', label }) {
  const { colors } = useTheme();
  const pct = Math.round(Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100)));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: pct }} style={[styles.meter, { backgroundColor: colors.border }]}>
      {pct > 0 && <View style={{ width: `${pct}%`, height: '100%', borderRadius: 3, backgroundColor: tone === 'neutral' ? colors.foreground : colors[ALERT[tone].color] }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, gap: 16 },
  cardHeader: { gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  button: { minHeight: 48, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  center: { textAlign: 'center', flexShrink: 1 },
  stat: { gap: 2, flexShrink: 1 },
  empty: { borderWidth: 1, borderStyle: 'dashed', paddingHorizontal: 20, paddingVertical: 32, gap: 4, alignItems: 'center' },
  emptyAction: { marginTop: 12 },
  alert: { borderWidth: 1, borderLeftWidth: 4, padding: 12, flexDirection: 'row', gap: 10 },
  alertIcon: { paddingTop: 3 },
  alertBody: { flex: 1, gap: 4 },
  loading: { padding: 32, alignItems: 'center', gap: 12 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meter: { height: 6, borderRadius: 3, overflow: 'hidden' },
  stack: { gap: 4 },
  underline: { textDecorationLine: 'underline' },
  shrink: { flexShrink: 1 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  textLink: { minHeight: 48, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  cell: { flexBasis: '40%', flexGrow: 1 },
  listRow: { paddingVertical: 12 },
});

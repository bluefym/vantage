import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { Card, Title, Txt } from './ui';

export function Logo() {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel="Vantage" style={styles.row}>
      <Svg width={22} height={22} viewBox="0 0 32 32">
        <Rect width={32} height={32} rx={6} fill={colors.primary} />
        <Path d="M8 9l8 15 8-15" fill="none" stroke={colors.primaryForeground} strokeWidth={3} strokeLinejoin="round" />
      </Svg>
      <Txt medium>Vantage</Txt>
    </View>
  );
}

export function ThemeToggle({ persist = true }) {
  const { theme, colors, setTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Switch to ${next} theme`} onPress={() => setTheme(next, { persist })} style={styles.icon}>
      <Icon size={20} color={colors.foreground} />
    </Pressable>
  );
}

// A scrolling page. Pages with server data pass `onRefresh` for pull to refresh. `top` and `bottom` leave room for the status and gesture bars when no header or tab bar does.
export function Screen({ children, top = false, bottom = false, scrollRef, onRefresh, ...props }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
        {...props}
        ref={scrollRef}
        refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.foreground]} progressBackgroundColor={colors.card} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.page, { paddingTop: 16 + (top ? insets.top : 0), paddingBottom: 32 + (bottom ? insets.bottom : 0) }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function TopBar({ persistTheme }) {
  return (
    <View style={styles.topBar}>
      <Logo />
      <ThemeToggle persist={persistTheme} />
    </View>
  );
}

export function AuthFrame({ title, subtitle, children, footer }) {
  return (
    <Screen top bottom>
      <TopBar persistTheme={false} />
      <View style={styles.heading}>
        <Title>{title}</Title>
        {subtitle && (
          <Txt size="sm" muted>
            {subtitle}
          </Txt>
        )}
      </View>
      <Card>{children}</Card>
      {footer}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingHorizontal: 16, gap: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  heading: { gap: 4 },
});

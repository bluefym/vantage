import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CareerGate } from '@/components/CareerGate';
import { ThemeToggle } from '@/components/layout';
import { Txt } from '@/components/ui';
import { TABS, headerOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export const unstable_settings = { anchor: 'dashboard' };

// Page names are longer than one line, so the bar has room for two under the icon. The bar keeps its
// height, so the phone's own larger text applies up to a point.
const BAR = 72;

export default function TabsLayout() {
  const theme = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  return (
    <CareerGate>
      <Tabs
        screenOptions={{
          ...headerOptions(theme),
          headerRight: () => <ThemeToggle />,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: { height: BAR + insets.bottom, backgroundColor: colors.background, borderTopColor: colors.border },
          tabBarItemStyle: styles.item,
          tabBarLabelPosition: 'below-icon',
          tabBarActiveTintColor: colors.selectedForeground,
          tabBarInactiveTintColor: colors.mutedForeground,
        }}
      >
        {TABS.map(({ name, label, title, icon: Icon, stack }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              headerShown: !stack,
              tabBarAccessibilityLabel: label,
              tabBarLabel: ({ color }) => (
                <Txt size="xs" medium color={color} numberOfLines={2} maxFontSizeMultiplier={1.15} style={styles.label}>
                  {label}
                </Txt>
              ),
              tabBarIcon: ({ color }) => <Icon size={22} color={color} />,
            }}
          />
        ))}
      </Tabs>
    </CareerGate>
  );
}

const styles = StyleSheet.create({
  item: { paddingTop: 4, paddingHorizontal: 0 },
  label: { fontSize: 12, lineHeight: 15, textAlign: 'center' },
});

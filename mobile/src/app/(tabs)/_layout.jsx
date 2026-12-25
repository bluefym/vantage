import { Tabs } from 'expo-router';
import { CareerGate } from '@/components/CareerGate';
import { ThemeToggle } from '@/components/layout';
import { TABS, headerOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export const unstable_settings = { anchor: 'dashboard' };

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <CareerGate>
      <Tabs
        screenOptions={{
          ...headerOptions(colors),
          headerRight: () => <ThemeToggle />,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: { backgroundColor: colors.glassSolid, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.foreground,
          tabBarInactiveTintColor: colors.mutedForeground,
          tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 11 },
        }}
      >
        {TABS.map(({ name, label, title, icon: Icon }) => (
          <Tabs.Screen key={name} name={name} options={{ title, tabBarLabel: label, headerShown: name !== '(more)', tabBarIcon: ({ color }) => <Icon size={22} color={color} /> }} />
        ))}
      </Tabs>
    </CareerGate>
  );
}

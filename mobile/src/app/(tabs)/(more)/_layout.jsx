import { Stack } from 'expo-router';
import { ThemeToggle } from '@/components/layout';
import { MORE, headerOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

// Opening one of these pages from elsewhere still leaves More behind it for the back button.
export const unstable_settings = { anchor: 'more' };

export default function MoreLayout() {
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Stack screenOptions={{ ...headerOptions(theme), headerRight: () => <ThemeToggle />, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="more" options={{ title: 'More' }} />
      {MORE.map(({ name, title }) => (
        <Stack.Screen key={name} name={name} options={{ title }} />
      ))}
      <Stack.Screen name="assessments/session/[attemptId]" options={{ title: 'Skill quiz' }} />
      <Stack.Screen name="gallery" options={{ title: 'Component gallery' }} />
    </Stack>
  );
}

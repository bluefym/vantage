import { Stack } from 'expo-router';
import { ThemeToggle } from '@/components/layout';
import { headerOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export const unstable_settings = { anchor: 'index' };

export default function AcademicLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ ...headerOptions(colors), headerRight: () => <ThemeToggle />, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" options={{ title: 'Academic Health' }} />
      <Stack.Screen name="import" options={{ title: 'Import records' }} />
    </Stack>
  );
}

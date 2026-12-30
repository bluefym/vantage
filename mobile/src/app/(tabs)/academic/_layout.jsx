import { Stack } from 'expo-router';
import { ThemeToggle } from '@/components/layout';
import { headerOptions } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export const unstable_settings = { anchor: 'index' };

export default function AcademicLayout() {
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Stack screenOptions={{ ...headerOptions(theme), headerRight: () => <ThemeToggle />, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" options={{ title: 'Grades and attendance' }} />
      <Stack.Screen name="import" options={{ title: 'Import records' }} />
    </Stack>
  );
}

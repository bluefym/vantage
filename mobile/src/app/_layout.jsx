import { useEffect } from 'react';
import { View } from 'react-native';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_500Medium } from '@expo-google-fonts/source-sans-3/500Medium';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4/600SemiBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/Toaster';
import { Offline } from '@/features/Offline';
import { AuthProvider, useAuth } from '@/lib/auth';
import { landing } from '@/lib/guards';
import { queryClient } from '@/lib/queries';
import { ThemeProvider, useTheme } from '@/lib/theme';

// The font files each theme names in shared/tokens.js. Only these weights go into the app.
const FONTS = { Inter_400Regular, Inter_500Medium, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, SourceSans3_400Regular, SourceSans3_500Medium, SourceSerif4_600SemiBold };

SplashScreen.preventAutoHideAsync();

// Guards send students to a route of this layout by name, which swaps the page without a blank frame.
const ROUTES = { '/sign-in': 'sign-in', '/onboarding/career': 'onboarding/career', '/dashboard': '(tabs)' };

function Pages() {
  const { theme, colors } = useTheme();
  const { status, me } = useAuth();
  const [fontsReady, fontError] = useFonts(FONTS);
  const ready = (fontsReady || fontError) && status !== 'loading';
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  const signedIn = status === 'signed_in';
  const home = ROUTES[landing(status, me)];
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {status === 'offline' ? (
        <Offline />
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={!signedIn} redirectTo={home}>
            <Stack.Screen name="sign-in" />
            <Stack.Screen name="sign-up" />
            <Stack.Screen name="reset-password" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && Boolean(me?.student?.needs_career)} redirectTo={home}>
            <Stack.Screen name="onboarding/career" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn} redirectTo={home}>
            <Stack.Screen name="(tabs)" />
          </Stack.Protected>
          <Stack.Screen name="index" />
        </Stack>
      )}
      <Toaster />
    </View>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Pages />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

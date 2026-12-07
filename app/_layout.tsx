import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, SplashScreen, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useDatabaseSetup } from '@/db/useDatabaseSetup';
import { NotificationSync } from '@/notifications/NotificationSync';
import { DatabaseError } from '@/ui/components/DatabaseError';
import { Snackbar } from '@/ui/components/Snackbar';
import { FirstLaunch } from '@/ui/onboarding/FirstLaunch';
import { fontAssets, useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { isDark, colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const databaseStatus = useDatabaseSetup();
  const isReady = (fontsLoaded || fontError !== null) && databaseStatus !== 'loading';

  useEffect(() => {
    if (isReady) SplashScreen.hideAsync();
  }, [isReady]);

  if (!isReady) return null;
  if (databaseStatus === 'error') return <DatabaseError />;

  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <FirstLaunch>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="transaction/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="transaction/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="envelope/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="envelope/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="account/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="account/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="income-rules" options={{ presentation: 'modal' }} />
          <Stack.Screen name="planned/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="planned/[id]" options={{ presentation: 'modal' }} />
        </Stack>
        <NotificationSync />
      </FirstLaunch>
      <Snackbar />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

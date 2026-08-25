import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { purgeAuditOlderThan, purgeOlderThan } from '@/db';
import { initCrypto, primeRandomPool } from '@/lib/crypto';
import { SettingsProvider, useSettings } from '@/lib/settings';
import { SubscriptionProvider } from '@/subscription';
import { LockGate } from '@/ui/LockGate';
import { AppText } from '@/ui/primitives';
import { spacing, useColors, useIsDark } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigator() {
  const c = useColors();
  const isDark = useIsDark();
  const { settings, ready } = useSettings();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (!ready) return;
    // Retention runs at launch so old shifts age out without anyone having to
    // remember. Audit entries keep their own, longer window.
    try {
      if (settings.retentionDays > 0) purgeOlderThan(settings.retentionDays);
      purgeAuditOlderThan(180);
    } catch {
      /* a failed purge must never block the app */
    }
    SplashScreen.hideAsync().catch(() => {});
  }, [ready, settings.retentionDays]);

  useEffect(() => {
    if (!ready) return;
    const onboarding = segments[0] === 'onboarding';
    if (!settings.onboarded && !onboarding) router.replace('/onboarding');
  }, [ready, settings.onboarded, segments, router]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTitleStyle: { color: c.text, fontSize: 17, fontWeight: '700' },
          headerTintColor: c.primary,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'My shift' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="compose" options={{ presentation: 'modal', title: 'New note' }} />
        <Stack.Screen name="patient/[id]" options={{ title: 'Patient' }} />
        <Stack.Screen name="patient/edit" options={{ presentation: 'modal', title: 'Patient' }} />
        <Stack.Screen name="note/[id]" options={{ title: 'Note' }} />
        <Stack.Screen name="vitals" options={{ presentation: 'modal', title: 'Vitals' }} />
        <Stack.Screen name="handoff" options={{ title: 'Handoff report' }} />
        <Stack.Screen name="phrases" options={{ title: 'My phrases' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="audit" options={{ title: 'Access log' }} />
        <Stack.Screen name="privacy" options={{ title: 'Privacy & security' }} />
      </Stack>
    </>
  );
}

/** Nothing renders until the encryption key is in hand. */
function SecurityBoot({ children }: { children: React.ReactNode }) {
  const c = useColors();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    (async () => {
      try {
        await initCrypto();
        primeRandomPool();
        setState('ready');
      } catch {
        setState('failed');
      }
    })();
  }, []);

  if (state === 'ready') return <>{children}</>;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
        gap: spacing.lg,
      }}
    >
      {state === 'loading' ? (
        <ActivityIndicator color={c.primary} size="large" />
      ) : (
        <>
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            Secure storage is unavailable
          </AppText>
          <AppText tone="muted" style={{ textAlign: 'center', lineHeight: 24 }}>
            NurseNotes could not reach the Keychain, so it will not open your notes. Restart the app;
            if this keeps happening, check that your device has a passcode set.
          </AppText>
        </>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SettingsProvider>
          <SecurityBoot>
            <SubscriptionProvider>
              <LockGate>
                <Navigator />
              </LockGate>
            </SubscriptionProvider>
          </SecurityBoot>
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

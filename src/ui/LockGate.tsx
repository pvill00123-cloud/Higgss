import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, View } from 'react-native';
import { audit } from '@/db';
import { useSettings } from '@/lib/settings';
import { spacing, useColors } from '@/theme';
import { Button } from './Button';
import { AppText } from './primitives';

/**
 * HIPAA 164.312(a)(2)(iii) — automatic logoff. Three things happen here:
 *
 *  1. The app locks after it has been in the background past the timeout.
 *  2. It locks after the same period of no touches while open, because a phone
 *     left face-up on a WOW is the realistic exposure, not a stolen device.
 *  3. Content is covered whenever the app is not frontmost, so the iOS app
 *     switcher never holds a screenshot of a patient's chart.
 *
 * The lock cannot be switched off — only its timeout is adjustable.
 */
export function LockGate({ children }: { children: React.ReactNode }) {
  const { settings, ready } = useSettings();
  const [locked, setLocked] = useState(false);
  const [covered, setCovered] = useState(false);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const lastTouch = useRef(Date.now());
  const c = useColors();

  const timeoutMs = Math.max(1, settings.autoLockMinutes) * 60_000;

  const authenticate = useCallback(async () => {
    setChecking(true);
    setFailed(false);
    try {
      const [hasHardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hasHardware || !enrolled) {
        // Nothing to authenticate against. Settings warns the user to add a
        // device passcode; blocking them out of their own notes helps nobody.
        setLocked(false);
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock NurseNotes',
        fallbackLabel: 'Use passcode',
      });
      if (res.success) {
        setLocked(false);
        lastTouch.current = Date.now();
        try {
          audit('unlock', 'app');
        } catch {
          /* the database may not be open yet */
        }
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      setCovered(state !== 'active');
      if (state === 'background' || state === 'inactive') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active' && backgroundedAt.current) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        lastTouch.current = Date.now();
        if (away >= timeoutMs) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [ready, timeoutMs]);

  useEffect(() => {
    if (!ready) return;
    const interval = setInterval(() => {
      if (!locked && Date.now() - lastTouch.current >= timeoutMs) setLocked(true);
    }, 15_000);
    return () => clearInterval(interval);
  }, [ready, locked, timeoutMs]);

  useEffect(() => {
    if (locked) authenticate();
  }, [locked, authenticate]);

  if (locked || (covered && !locked)) {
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
        <Ionicons name="lock-closed" size={48} color={c.primary} />
        <AppText variant="title">NurseNotes is locked</AppText>
        {locked ? (
          <>
            <AppText tone="muted" style={{ textAlign: 'center', lineHeight: 24 }}>
              {failed
                ? 'That did not unlock. Try again to get back to your notes.'
                : 'Unlock with Face ID or your passcode to continue.'}
            </AppText>
            <Button
              label="Unlock"
              icon="finger-print"
              onPress={authenticate}
              loading={checking}
              fullWidth={false}
            />
          </>
        ) : (
          <AppText tone="muted" style={{ textAlign: 'center' }}>
            Patient information is hidden while the app is in the background.
          </AppText>
        )}
      </View>
    );
  }

  return (
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => {
        lastTouch.current = Date.now();
        return false;
      }}
    >
      {children}
    </View>
  );
}

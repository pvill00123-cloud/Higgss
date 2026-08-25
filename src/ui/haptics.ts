import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useSettings } from '@/lib/settings';

/** Small, consistent feedback vocabulary. Silent if the user turned it off. */
export function useHaptics() {
  const { settings } = useSettings();
  const enabled = settings.haptics && Platform.OS !== 'web';

  const run = useCallback(
    (fn: () => Promise<void>) => {
      if (!enabled) return;
      fn().catch(() => {});
    },
    [enabled]
  );

  return {
    tap: useCallback(() => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)), [run]),
    press: useCallback(
      () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
      [run]
    ),
    success: useCallback(
      () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
      [run]
    ),
    warn: useCallback(
      () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
      [run]
    ),
  };
}

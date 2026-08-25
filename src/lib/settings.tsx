import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export interface Settings {
  /** How you sign a note, e.g. "J. Rivera, RN". Stored on-device only. */
  author: string;
  use24h: boolean;
  tempUnit: 'C' | 'F';
  /** Minutes of inactivity before the app locks itself. Locking is not optional. */
  autoLockMinutes: number;
  /** Notes older than this are deleted at launch. 0 keeps them indefinitely. */
  retentionDays: number;
  haptics: boolean;
  onboarded: boolean;
  installedAt: number;
}

const DEFAULTS: Settings = {
  author: '',
  use24h: true,
  tempUnit: 'F',
  autoLockMinutes: 2,
  retentionDays: 30,
  haptics: true,
  onboarded: false,
  installedAt: 0,
};

const KEY = 'nursenotes.settings.v1';

interface Ctx {
  settings: Settings;
  ready: boolean;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const SettingsContext = createContext<Ctx>({
  settings: DEFAULTS,
  ready: false,
  update: () => {},
  reset: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const loaded: Settings = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
        if (!loaded.installedAt) {
          loaded.installedAt = Date.now();
          await AsyncStorage.setItem(KEY, JSON.stringify(loaded));
        }
        if (alive) setSettings(loaded);
      } catch {
        if (alive) setSettings({ ...DEFAULTS, installedAt: Date.now() });
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    const next = { ...DEFAULTS, installedAt: Date.now(), onboarded: true };
    setSettings(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const value = useMemo(() => ({ settings, ready, update, reset }), [settings, ready, update, reset]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}

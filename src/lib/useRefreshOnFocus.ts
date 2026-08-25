import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * The database is synchronous and local, so screens just re-read it whenever
 * they come back into view. No cache, no stale state, no invalidation bugs.
 */
export function useRefreshOnFocus<T>(read: () => T): [T, () => void] {
  const [value, setValue] = useState<T>(read);
  const refresh = useCallback(() => setValue(read()), [read]);
  useFocusEffect(
    useCallback(() => {
      setValue(read());
    }, [read])
  );
  return [value, refresh];
}

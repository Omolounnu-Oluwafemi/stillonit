import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { localDate } from '@/data/clock';
import { getToday, type Today } from '@/data/plans';

/** Today's plan and date. Loads again whenever the screen or the app comes back, so a new day is noticed. */
export function useToday(): { loaded: { date: string; today: Today } | null; reload: () => Promise<void> } {
  const db = useSQLiteContext();
  const [loaded, setLoaded] = useState<{ date: string; today: Today } | null>(null);
  const [error, setError] = useState<unknown>(null);

  const newest = useRef(0); // Only the latest answer counts.

  const reload = useCallback(async () => {
    const turn = ++newest.current;
    const date = localDate();
    try {
      const today = await getToday(db, date);
      if (turn === newest.current) setLoaded({ date, today });
    } catch (e) {
      if (turn === newest.current) setError(e);
    }
  }, [db]);

  useFocusEffect(useCallback(() => {
    reload();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => app.remove();
  }, [reload]));

  if (error) throw error;
  return { loaded, reload };
}

import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { localDate } from '@/data/clock';
import { getToday, type Today } from '@/data/plans';

/** Today's plan and date. Loads again whenever the screen or the app comes back, so a new day is noticed. */
export function useToday(): { date: string; today: Today } | null {
  const db = useSQLiteContext();
  const [loaded, setLoaded] = useState<{ date: string; today: Today } | null>(null);
  const [error, setError] = useState<unknown>(null);

  useFocusEffect(useCallback(() => {
    let showing = true;
    const load = async () => {
      const date = localDate();
      try {
        const today = await getToday(db, date);
        if (showing) setLoaded({ date, today });
      } catch (e) {
        if (showing) setError(e);
      }
    };
    load();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      showing = false;
      app.remove();
    };
  }, [db]));

  if (error) throw error;
  return loaded;
}

import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { localDate } from '@/data/clock';

/**
 * What `load` gives for today. Loads again whenever the screen or the app comes back, so a new day is noticed.
 * Pass a function that stays the same between renders.
 */
export function useFresh<T>(load: (db: SQLiteDatabase, date: string) => Promise<T>) {
  const db = useSQLiteContext();
  const [loaded, setLoaded] = useState<{ date: string; data: T } | null>(null);
  const [error, setError] = useState<unknown>(null);

  const newest = useRef(0); // Only the latest answer counts.

  const reload = useCallback(async () => {
    const turn = ++newest.current;
    const date = localDate();
    try {
      const data = await load(db, date);
      if (turn === newest.current) setLoaded({ date, data });
    } catch (e) {
      if (turn === newest.current) setError(e);
    }
  }, [db, load]);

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

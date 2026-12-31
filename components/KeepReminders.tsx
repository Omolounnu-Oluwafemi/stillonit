import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { syncReminders } from '@/data/notify';

/** Shows nothing. Tops up the next 14 days of reminders each time the app opens or comes back. */
export function KeepReminders() {
  const db = useSQLiteContext();
  useEffect(() => {
    syncReminders(db);
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncReminders(db);
    });
    return () => app.remove();
  }, [db]);
  return null;
}

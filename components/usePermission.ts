import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { getPermission, type Permission } from '@/data/notify';

/** Whether reminders may be sent. Checked again when the reader comes back from the iPhone's Settings. */
export function usePermission(): { permission: Permission | null; recheck: () => Promise<void> } {
  const [permission, setPermission] = useState<Permission | null>(null);
  const recheck = useCallback(() => getPermission().then(setPermission, console.error), []);
  useFocusEffect(useCallback(() => {
    recheck();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') recheck();
    });
    return () => app.remove();
  }, [recheck]));
  return { permission, recheck };
}

import { getToday, type Today } from '@/data/plans';
import { useFresh } from './useFresh';

/** Today's plan and date. */
export function useToday(): { loaded: { date: string; today: Today } | null; reload: () => Promise<void> } {
  const { loaded, reload } = useFresh(getToday);
  return { loaded: loaded && { date: loaded.date, today: loaded.data }, reload };
}

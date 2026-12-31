import { toDate } from '@/data/clock';

/** HH:MM the way this phone writes times: 20:00 or 8:00 PM. */
export const timeText = (time: string) =>
  toDate('2000-01-01', time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

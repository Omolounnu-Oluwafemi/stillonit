import type { ReminderSettings } from '../domain/reminders';
import { inTurn, type Db } from './db';
import { check, isTime } from './errors';

type ProfileRow = { evening_reminder: number; quiet_start: string; quiet_end: string };

/** The table always has exactly one row, for the person using this phone. */
async function load(db: Db): Promise<ReminderSettings> {
  const row = await db.getFirstAsync<ProfileRow>('SELECT evening_reminder, quiet_start, quiet_end FROM profiles', []);
  if (!row) throw new Error('The profile is missing');
  return { evening: row.evening_reminder === 1, quietStart: row.quiet_start, quietEnd: row.quiet_end };
}

export const getSettings = (db: Db): Promise<ReminderSettings> => inTurn(db, () => load(db));

export function changeSettings(db: Db, change: Partial<ReminderSettings>): Promise<ReminderSettings> {
  return inTurn(db, async () => {
    const next = { ...(await load(db)), ...change };
    check(isTime(next.quietStart) && isTime(next.quietEnd), 'Pick a time for your quiet hours');
    await db.runAsync('UPDATE profiles SET evening_reminder = ?, quiet_start = ?, quiet_end = ?',
      [next.evening ? 1 : 0, next.quietStart, next.quietEnd]);
    return next;
  });
}

import type { ReminderSettings } from '../domain/reminders';
import { inTurn, type Db } from './db';
import { check, isTime } from './errors';

/** `celebrate` shows the big screen for a new rank. */
export type Settings = ReminderSettings & { celebrate: boolean };
type ProfileRow = { celebrate_ranks: number; evening_reminder: number; quiet_start: string; quiet_end: string };

/** The table always has exactly one row, for the person using this phone. */
export async function loadSettings(db: Db): Promise<Settings> {
  const row = await db.getFirstAsync<ProfileRow>('SELECT evening_reminder, quiet_start, quiet_end, celebrate_ranks FROM profiles', []);
  if (!row) throw new Error('The profile is missing');
  return { evening: row.evening_reminder === 1, quietStart: row.quiet_start, quietEnd: row.quiet_end, celebrate: row.celebrate_ranks === 1 };
}

export const getSettings = (db: Db): Promise<Settings> => inTurn(db, () => loadSettings(db));

export function changeSettings(db: Db, change: Partial<Settings>): Promise<Settings> {
  return inTurn(db, async () => {
    const next = { ...(await loadSettings(db)), ...change };
    check(isTime(next.quietStart) && isTime(next.quietEnd), 'Pick a time for your quiet hours');
    await db.runAsync('UPDATE profiles SET evening_reminder = ?, quiet_start = ?, quiet_end = ?, celebrate_ranks = ?',
      [next.evening ? 1 : 0, next.quietStart, next.quietEnd, next.celebrate ? 1 : 0]);
    return next;
  });
}

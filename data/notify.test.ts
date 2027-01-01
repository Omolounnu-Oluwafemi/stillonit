import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Weekdays } from '../domain/plan';
import { localDate, localTimestamp } from './clock';
import type { Db } from './db';
import { syncReminders } from './notify';
import { changePlan, getToday, logPage, startBook, undoSession } from './plans';
import { migrate } from './schema';
import { changeSettings, getSettings } from './settings';
import { openTestDb } from './testDb';

vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));

// A pretend iPhone that remembers what is waiting. The same id replaces, as on the phone.
type Request = { identifier: string; content: { title: string }; trigger: { date: Date } };
const phone = vi.hoisted(() => ({ waiting: new Map<string, unknown>(), granted: true }));
vi.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ granted: phone.granted, canAskAgain: true }),
  getAllScheduledNotificationsAsync: async () => [...phone.waiting.values()],
  cancelScheduledNotificationAsync: async (id: string) => { phone.waiting.delete(id); },
  scheduleNotificationAsync: async (r: Request) => { phone.waiting.set(r.identifier, r); return r.identifier; },
}));

const everyDay: Weekdays = [true, true, true, true, true, true, true];
const waiting = () => [...phone.waiting.values()] as Request[];
const ids = () => waiting().map((r) => r.identifier).sort();
const at = (day: number, hours: number) => vi.setSystemTime(new Date(2027, 0, day, hours));
let db: Db;
let planId: string;

const read = (id: string, toPage: number) =>
  logPage(db, { id, planId, toPage, startedAt: null, endedAt: localTimestamp() }, localDate());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at(1, 12);
  phone.waiting.clear();
  phone.granted = true;
  db = openTestDb();
  await migrate(db);
  planId = await startBook(db, { title: 'Book', firstPage: 1, lastPage: 310 },
    { startDate: '2027-01-01', finishDate: '2027-01-31', weekdays: everyDay, reminderTime: '20:00' }, '2027-01-01');
  await syncReminders(db);
});
afterEach(() => { vi.useRealTimers(); });

describe('waiting reminders', () => {
  it('are set for the reader’s own local time', () => {
    const first = waiting().find((r) => r.identifier === '2027-01-01-daily')!;
    expect(first.trigger.date).toEqual(new Date(2027, 0, 1, 20, 0));
  });

  it('tonight’s stop when the goal is met, and come back after an undo', async () => {
    at(1, 21);
    await read('one', 4);
    await syncReminders(db);
    expect(waiting().find((r) => r.identifier === '2027-01-01-evening')!.content.title).toBe('6 pages left today');
    await read('two', 10);
    await syncReminders(db);
    expect(ids().some((id) => id.startsWith('2027-01-01'))).toBe(false);
    expect(ids()).toContain('2027-01-02-daily');
    await undoSession(db, 'two', localDate());
    await syncReminders(db);
    expect(ids()).toContain('2027-01-01-evening');
  });

  it('are topped up when the app opens on a later day', async () => {
    at(5, 9);
    await syncReminders(db);
    expect(ids()[0]).toBe('2027-01-05-daily');
    expect(ids().at(-1)! > '2027-01-15').toBe(true);
    expect(ids().length).toBeLessThanOrEqual(28);
  });

  it('follow a new time and the evening switch', async () => {
    await changePlan(db, planId, { reminderTime: '08:30' }, localDate());
    await changeSettings(db, { evening: false });
    await syncReminders(db);
    expect(ids().every((id) => id.endsWith('daily'))).toBe(true);
    expect(ids()[0]).toBe('2027-01-02-daily'); // 08:30 has passed today
    expect(waiting()[0].trigger.date.getHours()).toBe(8);
  });

  it('are all gone when the book is finished', async () => {
    await read('all', 310);
    expect((await getToday(db, localDate())).kind).toBe('finished');
    await syncReminders(db);
    expect(ids()).toEqual([]);
  });

  it('are not touched without permission', async () => {
    phone.waiting.clear();
    phone.granted = false;
    await syncReminders(db);
    expect(ids()).toEqual([]);
  });
});

describe('settings', () => {
  it('start with the evening reminder on and quiet hours from 22:00 to 07:00', async () => {
    expect(await getSettings(db)).toEqual({ evening: true, quietStart: '22:00', quietEnd: '07:00', celebrate: true });
  });

  it('are saved, stay after opening again, and refuse a wrong time', async () => {
    await changeSettings(db, { quietStart: '23:00' });
    await migrate(db);
    expect(await getSettings(db)).toEqual({ evening: true, quietStart: '23:00', quietEnd: '07:00', celebrate: true });
    await expect(changeSettings(db, { quietEnd: '25:00' })).rejects.toThrow('Pick a time');
  });
});

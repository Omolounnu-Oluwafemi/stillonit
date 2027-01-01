import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, type Chapter, type Weekdays } from '../domain/plan';
import { addBook } from './books';
import type { Db } from './db';
import { getSessionPoints } from './habit';
import { createPlan, getToday, logPage, saveNote, undoSession, type Reading, type Today } from './plans';
import { getNewRank, getProgress, markRankSeen } from './progress';
import { migrate } from './schema';
import { changeSettings } from './settings';
import { openTestDb } from './testDb';

vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));

const everyDay: Weekdays = [true, true, true, true, true, true, true];
const workdays: Weekdays = [true, true, true, true, true, false, false];
const START = '2027-01-01'; // a Friday
let db: Db;

beforeEach(async () => {
  db = openTestDb();
  await migrate(db);
});

/** 10 pages a day for 30 days, unless told otherwise. */
const start = async (startDate = START, { days = everyDay, pages = 300, finishDate = addDays(startDate, 29), chapters = [] as Chapter[] } = {}) =>
  createPlan(db, {
    bookId: await addBook(db, { title: 'Book', firstPage: 1, lastPage: pages, chapters }),
    startDate, finishDate, weekdays: days, reminderTime: null,
  }, startDate);
const reading = (today: Today): Reading => {
  if (today.kind === 'noBook' || today.kind === 'noPlan') throw new Error('No plan');
  return today;
};
const open = async (date: string) => reading(await getToday(db, date));
const read = async (planId: string, toPage: number, date: string, id = `${planId}-${date}-${toPage}`) =>
  reading(await logPage(db, { id, planId, toPage, startedAt: null, endedAt: `${date}T20:00:00+01:00` }, date));
/** Meet the goal on `n` reading days from `date`, and return the day after the last one. */
async function keep(planId: string, n: number, date: string): Promise<string> {
  for (let kept = 0; kept < n; date = addDays(date, 1)) {
    const { goalLeft } = await open(date);
    if (!goalLeft) continue;
    await read(planId, goalLeft.toPage, date);
    kept++;
  }
  return date;
}
const points = () => db.getAllAsync('SELECT session_id, reason, points, created_at FROM point_events ORDER BY session_id, reason', []);
const rankRows = () => db.getAllAsync('SELECT rank, reached_on AS reachedOn FROM rank_events ORDER BY rowid', []);

describe('ranks', () => {
  it('reach Page Turner after 5 kept days, and show it only once', async () => {
    const plan = await start();
    const fifth = await keep(plan, 4, START);
    expect((await open(fifth)).habit).toMatchObject({ rank: 0, kept: 4, nextStep: '1 more kept day to Page Turner', newRank: null });
    expect(await getNewRank(db, fifth)).toBeNull();

    await keep(plan, 1, fifth);
    expect((await open(fifth)).habit).toMatchObject({ rank: 1, kept: 5, streak: 5, newRank: 1 });
    expect(await rankRows()).toEqual([{ rank: 'Page Turner', reachedOn: fifth }]);
    expect(await getNewRank(db, fifth)).toEqual({ rank: 1, kept: 5, weeks: 1 });
    await markRankSeen(db);
    expect(await getNewRank(db, fifth)).toBeNull();
    expect((await open(addDays(fifth, 1))).habit).toMatchObject({ rank: 1, newRank: null });
    expect(await rankRows()).toHaveLength(1);
  });

  it('never drop, whatever is missed, and carry on to the next book', async () => {
    const first = await start(START, { pages: 50, finishDate: '2027-01-05' });
    await keep(first, 5, START);
    await markRankSeen(db);
    expect((await open('2027-01-06')).kind).toBe('finished');
    const second = await start('2027-01-10');
    const habit = (await open('2027-02-05')).habit; // 26 days without reading
    expect(habit).toMatchObject({ rank: 1, kept: 5, streak: 0, newRank: null });
    await keep(second, 1, '2027-02-05');
    expect((await open('2027-02-05')).habit).toMatchObject({ rank: 1, kept: 6, streak: 1 });
  });

  it('can be earned for real after a page typed by mistake', async () => {
    const plan = await start();
    const fifth = await keep(plan, 4, START);
    await read(plan, 290, fifth, 'oops');
    expect((await open(fifth)).habit.rank).toBe(1);
    await undoSession(db, 'oops', fifth);
    expect((await open(fifth)).habit).toMatchObject({ rank: 0, kept: 4, newRank: null });
    await keep(plan, 1, fifth);
    expect((await open(fifth)).habit).toMatchObject({ rank: 1, newRank: 1 });
  });

  it('stay when a later session of the same day is undone', async () => {
    const plan = await start();
    const fifth = await keep(plan, 5, START).then((d) => addDays(d, -1));
    await read(plan, 290, fifth, 'oops');
    await undoSession(db, 'oops', fifth);
    expect((await open(fifth)).habit.rank).toBe(1);
  });

  it('show no big screen when the reader switched it off', async () => {
    await changeSettings(db, { celebrate: false });
    const after = await keep(await start(), 5, START);
    expect((await open(after)).habit).toMatchObject({ rank: 1, newRank: null });
  });
});

describe('streaks and freezes', () => {
  it('rest days keep the streak, and reading on one earns points but no kept day', async () => {
    const plan = await start(START, { days: workdays });
    await keep(plan, 1, START);
    const before = (await open('2027-01-02')).habit; // Saturday
    expect(before).toMatchObject({ streak: 1, kept: 1 });
    const { habit, plan: { pageReached } } = await read(plan, 20, '2027-01-02', 'ahead');
    expect(habit).toMatchObject({ streak: 1, kept: 1 });
    expect(habit.points - before.points).toBe(await getSessionPoints(db, 'ahead'));
    expect(pageReached).toBe(20);
    await keep(plan, 1, '2027-01-04');
    expect((await open('2027-01-04')).habit).toMatchObject({ streak: 2, kept: 2 });
  });

  it('a freeze saves the streak by itself, and the day is not kept', async () => {
    const plan = await start();
    await keep(plan, 3, START);
    expect((await open('2027-01-05')).habit).toMatchObject({ streak: 3, kept: 3, freezes: 1 });
    expect((await open('2027-01-06')).habit).toMatchObject({ streak: 3, kept: 3, freezes: 0 });
    expect((await open('2027-01-07')).habit).toMatchObject({ streak: 0, kept: 3, freezes: 0 });
    expect((await open('2027-02-01')).habit.freezes).toBe(2);
  });
});

describe('points', () => {
  it('stop at twice the goal, and count once while a session grows', async () => {
    const plan = await start(); // 10 pages a day
    for (const page of [4, 9, 12]) await read(plan, page, START, 'pdf');
    expect(await getSessionPoints(db, 'pdf')).toBe(12 + 10);
    await read(plan, 50, START, 'more');
    expect(await getSessionPoints(db, 'more')).toBe(8);
    expect((await open(START)).habit.points).toBe(30);
    await undoSession(db, 'more', START);
    expect((await open(START)).habit.points).toBe(22);
  });

  it('give 25 for each chapter, and list the chapters as checkpoints', async () => {
    const plan = await start(START, { chapters: [{ title: 'One', startPage: 1 }, { title: 'Two', startPage: 11 }, { title: 'Three', startPage: 101 }] });
    await read(plan, 10, START, 'a');
    await saveNote(db, 'a', 'A thought');
    expect(await getSessionPoints(db, 'a')).toBe(10 + 10 + 25);
    const progress = await getProgress(db, START);
    expect(progress.checkpoints).toEqual([
      { title: 'One', finished: true, date: null },
      { title: 'Two', finished: false, date: '2027-01-10' },
      { title: 'Three', finished: false, date: '2027-01-30' },
    ]);
    expect(progress.notes).toEqual([{ id: 'a', text: 'A thought', page: 10, bookTitle: 'Book' }]);
  });

  it('are the same for reading that was saved before points existed', async () => {
    const plan = await start(START, { days: workdays, chapters: [{ title: 'One', startPage: 1 }, { title: 'Two', startPage: 23 }] });
    await read(plan, 5, START, 'a');
    await read(plan, 70, START, 'b');
    await read(plan, 71, START, 'c');
    await keep(plan, 2, '2027-01-02');
    await read(plan, 120, '2027-01-07', 'd');
    const before = await points();
    expect(before.length).toBeGreaterThan(5);
    await db.execAsync('DROP TABLE point_events; DROP TABLE rank_events; ALTER TABLE profiles DROP COLUMN celebrate_ranks; PRAGMA user_version = 4;');
    await migrate(db);
    expect(await points()).toEqual(before);
    const ids = await db.getAllAsync<{ id: string }>('SELECT id FROM point_events', []);
    for (const { id } of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

it('Progress works before the first book', async () => {
  expect(await getProgress(db, START)).toMatchObject({ habit: { rank: 0, points: 0, streak: 0, freezes: 2 }, checkpoints: [], notes: [] });
});

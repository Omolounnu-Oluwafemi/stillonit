import { beforeEach, describe, expect, it, vi } from 'vitest';
import { previewChange } from '../domain/days';
import { finishAfterMonths, type Weekdays } from '../domain/plan';
import { addBook, saveTextZoom, type NewBook } from './books';
import { localDate, localTime, localTimestamp, toDate } from './clock';
import { inTurn, type Db } from './db';
import {
  changePlan, closePastDays, createPlan, getPlanToChange, getToday, keepDate, logPage, saveNote, startBook, undoSession, type Today,
} from './plans';
import { migrate } from './schema';
import { openTestDb } from './testDb';

vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));

const weekdays: Weekdays = [true, true, true, true, true, false, false];
const everyDay: Weekdays = [true, true, true, true, true, true, true];
const START = '2027-01-01'; // a Friday
const FINISH = '2027-02-28'; // a Sunday
const book240: NewBook = { title: 'Long book', firstPage: 1, lastPage: 240 };
const book100: NewBook = { title: 'Short book', firstPage: 1, lastPage: 100 };

type DayRow = { id: string; date: string; from_page: number; to_page: number; status: string };
let db: Db;
let count = 0;

beforeEach(async () => {
  db = openTestDb();
  await migrate(db);
});

const start = async (book: NewBook, finishDate: string, days: Weekdays, startDate = START) =>
  createPlan(db, { bookId: await addBook(db, book), startDate, finishDate, weekdays: days, reminderTime: '20:00' }, startDate);
const read = (planId: string, toPage: number, today: string, id = `session-${count++}`) =>
  logPage(db, { id, planId, toPage, startedAt: null, endedAt: `${today}T20:00:00+01:00` }, today);
const days = () => db.getAllAsync<DayRow>('SELECT id, date, from_page, to_page, status FROM plan_days ORDER BY date', []);
const withStatus = async (status: string) => (await days()).filter((d) => d.status === status).map((d) => d.date);
const rows = async (table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []))?.n;

/** getToday, when a plan is expected. */
async function open(today: string) {
  return planOf(await getToday(db, today));
}
function planOf(t: Today) {
  if (t.kind === 'noBook' || t.kind === 'noPlan') throw new Error(`No plan: ${t.kind}`);
  return t;
}
/** Meet the goal on the next `n` reading days, and return the last page. */
async function keep(planId: string, n: number) {
  let page = 0;
  for (const d of (await days()).slice(0, n)) {
    page = planOf(await getToday(db, d.date)).goal!.toPage;
    await read(planId, page, d.date);
  }
  return page;
}
/** The days still coming must cover every page left, once and in order. */
async function expectNoGaps(from: number, last: number) {
  let next = from;
  for (const d of (await days()).filter((x) => x.status === 'coming')) {
    expect(d.from_page).toBe(next);
    next = d.to_page + 1;
  }
  expect(next).toBe(last + 1);
}

describe('opening the app after a gap', () => {
  it('after 1 missed day', async () => {
    const plan = await start(book100, '2027-01-10', everyDay); // 10 pages a day
    await keep(plan, 2);
    const today = await open('2027-01-04'); // missed 3 January
    expect(await withStatus('done')).toEqual(['2027-01-01', '2027-01-02']);
    expect(await withStatus('frozen')).toEqual(['2027-01-03']); // a freeze saves the streak
    expect(today).toMatchObject({
      kind: 'goal', missedInARow: 1, pagesLeft: 80, readingDaysLeft: 7, heavy: null,
      goal: { date: '2027-01-04', fromPage: 21, toPage: 31 },
    });
    await expectNoGaps(21, 100);
  });

  it('after 7 missed days', async () => {
    const plan = await start(book240, FINISH, everyDay);
    const page = await keep(plan, 3);
    const today = await open('2027-01-11'); // missed 4 to 10 January
    expect(await withStatus('frozen')).toEqual(['2027-01-04', '2027-01-05']); // the 2 freezes of January
    expect(await withStatus('missed')).toHaveLength(5);
    expect(today).toMatchObject({ kind: 'goal', missedInARow: 7, readingDaysLeft: 49 });
    expect(today.goal?.fromPage).toBe(page + 1);
    expect(today.plan.finishDate).toBe(FINISH);
    await expectNoGaps(page + 1, 240);
  });

  it('matches the example in the PRD: a missed week of weekdays', async () => {
    const plan = await start(book240, finishAfterMonths(START, 2), weekdays);
    expect(await keep(plan, 10)).toBe(59);
    const today = await open('2027-01-22');
    expect(today).toMatchObject({ pagesLeft: 181, readingDaysLeft: 26, missedInARow: 5, goal: { pages: 7 } });
  });

  it('after the finish date, and picks up again from a new date', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await keep(plan, 10);
    const today = await open('2027-03-01');
    expect(today).toMatchObject({ kind: 'outOfDays', finishDatePassed: true, goal: null, next: null, pagesLeft: 181 });
    expect(await withStatus('coming')).toEqual([]);
    expect([...await withStatus('missed'), ...await withStatus('frozen')]).toHaveLength(31);

    const again = planOf(await changePlan(db, plan, { finishDate: '2027-03-31' }, '2027-03-01'));
    expect(again).toMatchObject({ kind: 'goal', goal: { date: '2027-03-01', fromPage: 60 } });
    await expectNoGaps(60, 240);
  });

  it('when only rest days are left before the finish date', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await keep(plan, 40);
    expect(await open('2027-02-27')).toMatchObject({ kind: 'outOfDays', finishDatePassed: false, missedInARow: 1 });
  });

  it('on a rest day', async () => {
    await start(book240, FINISH, weekdays);
    const today = await open('2027-01-02'); // Saturday, after missing Friday
    expect(today).toMatchObject({ kind: 'rest', goal: null, next: { date: '2027-01-04', fromPage: 1 } });
  });

  it('changes nothing the second time', async () => {
    await start(book240, FINISH, weekdays);
    await closePastDays(db, '2027-01-11');
    const first = await days();
    await closePastDays(db, '2027-01-11');
    await getToday(db, '2027-01-11');
    expect(await days()).toEqual(first);
  });

  it('counts a day with too few pages as missed, and keeps the pages', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 4, START);
    expect(await open('2027-01-02')).toMatchObject({ missedInARow: 1, goal: { fromPage: 5 }, pagesLeft: 96 });
  });

  it('closes past days before saving a page, if midnight passed with the app open', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const today = planOf(await read(plan, 3, '2027-01-03'));
    expect(await withStatus('missed')).toEqual(['2027-01-01', '2027-01-02']);
    expect(today).toMatchObject({ kind: 'goal', goal: { fromPage: 1 } });
  });

  it('copes with a phone clock that goes backwards', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await keep(plan, 3);
    await read(plan, 35, '2027-01-02');
    expect(await withStatus('done')).toHaveLength(3);
    await expectNoGaps(36, 100);
  });
});

describe('logging a page', () => {
  it('keeps today’s goal fixed and moves only the days after it', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const partly = planOf(await read(plan, 4, START));
    expect(partly).toMatchObject({ kind: 'goal', goal: { fromPage: 1, toPage: 10 }, goalLeft: { fromPage: 5, pages: 6 }, next: { fromPage: 11 } });
    const met = planOf(await read(plan, 10, START));
    expect(met).toMatchObject({ kind: 'done', goalLeft: null, percentRead: 10 });
    const ahead = planOf(await read(plan, 28, START));
    expect(ahead).toMatchObject({ kind: 'done', goal: { toPage: 10 }, next: { fromPage: 29, pages: 8 } });
    await expectNoGaps(29, 100);
  });

  it('leaves the days alone when the reader is exactly on plan', async () => {
    const plan = await start(book240, FINISH, weekdays);
    const pages = async () => (await days()).map((d) => [d.date, d.from_page, d.to_page]);
    const before = await pages();
    await keep(plan, 10);
    expect(await pages()).toEqual(before);
  });

  it('counts the same session once', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const first = await read(plan, 10, START, 'same');
    expect(await read(plan, 10, START, 'same')).toEqual(first);
    expect(await rows('sessions')).toBe(1);
  });

  it('handles two taps at the same moment', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await Promise.all([read(plan, 10, START, 'tap'), read(plan, 10, START, 'tap'), getToday(db, START)]);
    expect(await rows('sessions')).toBe(1);
  });

  it('explains a page that is out of range and saves nothing', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 10, START);
    for (const page of [10, 101, 12.5, NaN]) await expect(read(plan, page, START)).rejects.toThrow('Enter a page from 11 to 100.');
    expect(await rows('sessions')).toBe(1);
  });

  it('reading ahead on a rest day is not a kept day', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await keep(plan, 1);
    expect(await read(plan, 20, '2027-01-02')).toMatchObject({ kind: 'rest', next: { date: '2027-01-04', fromPage: 21 } });
    expect(await withStatus('done')).toEqual([START]);
  });

  it('saves a note for the session', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 10, START, 'noted');
    await saveNote(db, 'noted', '  Remember this ');
    expect(await db.getFirstAsync('SELECT note FROM sessions', [])).toMatchObject({ note: 'Remember this' });
  });

  it('gives the page bars every day with its status', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await keep(plan, 1);
    const { bars } = await open('2027-01-03');
    expect(bars.map((b) => b.status).slice(0, 4)).toEqual(['done', 'frozen', 'coming', 'coming']);
    expect(bars.reduce((n, b) => n + (b.status === 'frozen' ? 0 : b.pages), 0)).toBe(100);
  });

  it('finishes the book', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    expect(await read(plan, 100, START)).toMatchObject({ kind: 'finished', pagesLeft: 0, percentRead: 100 });
    expect(await withStatus('coming')).toEqual([]);
    expect(await getToday(db, '2027-01-05')).toMatchObject({ kind: 'finished', book: { title: 'Short book' } });
    await expect(read(plan, 100, START)).rejects.toThrow('You already finished this book');
    await start(book240, FINISH, weekdays, '2027-01-05'); // the next book can begin
    expect((await open('2027-01-05')).book.title).toBe('Long book');
  });

  it('uses the reader’s own speed after 3 timed sessions', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const timed = (n: number, toPage: number) => logPage(db, {
      id: `timed-${n}`, planId: plan, toPage, startedAt: `2027-01-01T20:0${n}:00+01:00`, endedAt: `2027-01-01T20:0${n + 1}:00+01:00`,
    }, START);
    expect(planOf(await timed(1, 1)).goal?.minutes).toBe(20);
    await timed(2, 2);
    expect(planOf(await timed(3, 3)).goal?.minutes).toBe(10);
  });
});

describe('undoing a page', () => {
  const plain = async () => (await days()).map((d) => [d.date, d.from_page, d.to_page, d.status]);

  it('puts back a goal that was met', async () => {
    const plan = await start(book240, FINISH, weekdays);
    const before = await plain();
    await read(plan, 6, START, 'oops');
    expect(await withStatus('done')).toEqual([START]);
    await undoSession(db, 'oops', START);
    expect(await plain()).toEqual(before);
    expect(await open(START)).toMatchObject({ kind: 'goal', pagesLeft: 240, plan: { pageReached: 0 } });
    await undoSession(db, 'oops', START); // a second tap changes nothing
    expect(await plain()).toEqual(before);
  });

  it('reopens a book finished by mistake', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 4, START);
    await read(plan, 100, START, 'oops');
    await undoSession(db, 'oops', START);
    expect(await open(START)).toMatchObject({ kind: 'goal', goalLeft: { fromPage: 5, toPage: 10 }, plan: { pageReached: 4 } });
    expect(await db.getFirstAsync('SELECT status FROM books', [])).toMatchObject({ status: 'reading' });
    expect((await days()).at(-1)).toMatchObject({ date: '2027-01-10', to_page: 100 });
    await expectNoGaps(1, 100);
    expect(await read(plan, 10, START)).toMatchObject({ kind: 'done' });
  });

  it('keeps a goal that an earlier session met', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 10, START);
    await read(plan, 90, START, 'oops');
    await undoSession(db, 'oops', START);
    expect(await open(START)).toMatchObject({ kind: 'done', plan: { pageReached: 10 }, next: { fromPage: 11 } });
    await expectNoGaps(11, 100);
  });

  it('refuses once the day, the page or the book has moved on', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 5, START, 'first');
    await read(plan, 10, START, 'second');
    await expect(undoSession(db, 'first', START)).rejects.toThrow('the last page you saved');
    await expect(undoSession(db, 'second', '2027-01-02')).rejects.toThrow('on the day you saved it');
    await read(plan, 100, START, 'end');
    await start(book240, FINISH, weekdays);
    await expect(undoSession(db, 'end', START)).rejects.toThrow('You already started your next book');
    expect(await rows('sessions')).toBe(3);
  });
});

describe('changing the plan', () => {
  it('keeps today’s goal and spreads the rest', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const changed = planOf(await changePlan(db, plan, { finishDate: '2027-01-19' }, START));
    expect(changed).toMatchObject({ goal: { fromPage: 1, toPage: 10 }, next: { fromPage: 11, pages: 5 } });
    expect((await days()).at(-1)).toMatchObject({ date: '2027-01-19', to_page: 100 });
    await expectNoGaps(1, 100);
  });

  it('makes today lighter when the plan was too heavy', async () => {
    const plan = await start(book240, FINISH, weekdays);
    const before = await open('2027-02-08');
    expect(before.heavy).toMatchObject({ goalNow: 16 });
    const after = planOf(await changePlan(db, plan, { finishDate: before.heavy!.lighterFinish }, '2027-02-08'));
    expect(after.heavy).toBeNull();
    expect(after.goal!.pages).toBeLessThanOrEqual(6);
    await expectNoGaps(1, 240);
  });

  it('starts on a rest day that becomes a reading day', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await keep(plan, 1);
    expect(await changePlan(db, plan, { weekdays: everyDay }, '2027-01-02')).toMatchObject({ kind: 'goal', goal: { date: '2027-01-02' } });
  });

  it('refuses a change that leaves no days, and saves nothing', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const before = await days();
    await expect(changePlan(db, plan, { finishDate: START }, START)).rejects.toThrow('Pick a later finish date or more reading days');
    await expect(changePlan(db, plan, { finishDate: '2026-12-31' }, START)).rejects.toThrow('hasn’t passed');
    await expect(changePlan(db, plan, { weekdays: weekdays.map(() => false) as unknown as Weekdays }, START)).rejects.toThrow('at least one');
    expect(await days()).toEqual(before);
    expect((await open(START)).plan.finishDate).toBe('2027-01-10');
  });

  it('keeps the id of a day that only changes its pages', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const before = await days();
    await changePlan(db, plan, { finishDate: '2027-01-19' }, START);
    expect((await days())[4].id).toBe(before[4].id);
  });
});

describe('a heavy plan', () => {
  const book275: NewBook = { title: 'First book', firstPage: 14, lastPage: 288 };
  const MONDAY = '2027-02-08';
  /** The Heavy drawing: on page 85, then nothing until 8 February. */
  const heavyPlan = async () => {
    const plan = await start(book275, FINISH, weekdays);
    await read(plan, 85, '2027-01-14');
    return plan;
  };

  it('asks with the numbers in the drawing', async () => {
    await heavyPlan();
    expect(await open(MONDAY)).toMatchObject({
      heavy: { goalNow: 14, firstGoal: 7, lighterFinish: '2027-03-22' }, goal: { fromPage: 86, toPage: 99 },
    });
  });

  it('Finish later: lighter from today, and it stops asking', async () => {
    const plan = await heavyPlan();
    expect(await changePlan(db, plan, { finishDate: '2027-03-22', answersHeavy: true }, MONDAY))
      .toMatchObject({ heavy: null, goal: { fromPage: 86, pages: 7 }, plan: { finishDate: '2027-03-22' } });
    await expectNoGaps(86, 288);
  });

  it('Read every day: same date, fewer pages', async () => {
    const plan = await heavyPlan();
    expect(await changePlan(db, plan, { weekdays: everyDay, answersHeavy: true }, MONDAY))
      .toMatchObject({ heavy: null, goal: { pages: 10 }, readingDaysLeft: 21, plan: { finishDate: FINISH } });
    await expectNoGaps(86, 288);
  });

  it('Keep my date: changes no pages, and asks again only when it gets heavier', async () => {
    const plan = await heavyPlan();
    const before = (await open(MONDAY)).goal;
    await keepDate(db, plan, MONDAY);
    expect(await open(MONDAY)).toMatchObject({ heavy: null, goal: before });
    await read(plan, 99, MONDAY);
    expect((await open('2027-02-09')).heavy).toBeNull(); // kept up, so nothing to ask
    expect((await open('2027-02-11')).heavy).toMatchObject({ firstGoal: 7 }); // two more missed days
  });

  it('Keep my date: doesn’t say the plan was adjusted, but still welcomes the reader after the next gap', async () => {
    const plan = await heavyPlan();
    await keepDate(db, plan, MONDAY);
    expect(await open(MONDAY)).toMatchObject({ heavy: null, welcomeBack: false, missedInARow: 16 });
    await read(plan, 120, MONDAY); // ahead, so the next gap isn't heavier
    expect(await open('2027-02-11')).toMatchObject({ heavy: null, welcomeBack: true });
  });

  it('compares with a faster plan the reader chose, not the first one', async () => {
    const plan = await start(book275, FINISH, weekdays);
    await changePlan(db, plan, { finishDate: '2027-01-31' }, START); // about 13 pages a day
    await read(plan, 20, START);
    expect((await open('2027-01-07')).heavy).toBeNull(); // 3 missed days: 16 pages is not far from 13
    expect((await open('2027-01-18')).heavy).toMatchObject({ goalNow: 27, firstGoal: 13 });
  });

  it('still compares with the reader’s own plan after a heavy button', async () => {
    const plan = await heavyPlan();
    await changePlan(db, plan, { weekdays: everyDay, answersHeavy: true }, '2027-02-16');
    expect((await open('2027-02-16')).heavy).toMatchObject({ goalNow: 16, firstGoal: 7 });
  });

  it('never asks a reader who met every goal, even with tiny goals', async () => {
    const plan = await start({ title: 'Tiny', firstPage: 1, lastPage: 45, chapters: [1, 9, 20, 31, 41].map((startPage) => ({ title: `${startPage}`, startPage })) }, '2027-01-31', everyDay);
    for (const d of await days()) {
      const today = await open(d.date);
      expect(today.heavy).toBeNull();
      if (today.goal) await read(plan, today.goal.toPage, d.date);
    }
  });
});

describe('the rest of step 2c', () => {
  it('welcomes the reader back after 2 missed days, until they read', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await keep(plan, 3); // to Tuesday 5 January
    expect(await open('2027-01-07')).toMatchObject({ missedInARow: 1, welcomeBack: false });
    expect(await open('2027-01-08')).toMatchObject({ missedInARow: 2, welcomeBack: true, pagesADay: 6 });
    expect(await read(plan, 20, '2027-01-08')).toMatchObject({ welcomeBack: false });
  });

  it('shows what a finished book leaves behind', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 10, START, 'a');
    await read(plan, 12, START, 'b');
    await read(plan, 100, '2027-01-02', 'c');
    await saveNote(db, 'c', 'Second');
    await saveNote(db, 'a', 'First');
    expect((await open('2027-01-03')).finished).toEqual({
      daysRead: 2, notes: [{ id: 'a', text: 'First', page: 10 }, { id: 'c', text: 'Second', page: 100 }],
    });
  });

  it('previews exactly what a change will do', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    const { state } = (await getPlanToChange(db, START))!;
    const change = { finishDate: '2027-01-19', weekdays: everyDay };
    expect(previewChange(state, change, START)).toEqual({ fewest: 5, most: 5, minutes: 10, readingDays: 18, keepsToday: true });
    expect(previewChange(state, { ...change, finishDate: START }, START)).toBeNull();
    expect(await changePlan(db, plan, change, START)).toMatchObject({ readingDaysLeft: 19 });
  });

  it('changes only the reminder without moving any pages', async () => {
    const plan = await start(book240, FINISH, weekdays);
    await read(plan, 9, START);
    const before = await days();
    expect(await changePlan(db, plan, { finishDate: FINISH, weekdays, reminderTime: '07:30' }, START))
      .toMatchObject({ plan: { reminderTime: '07:30' } });
    expect(await days()).toEqual(before);
  });
});

describe('adding a book and a plan', () => {
  it('says what is there before a plan', async () => {
    expect(await getToday(db, START)).toEqual({ kind: 'noBook' });
    await addBook(db, book100);
    expect(await getToday(db, START)).toMatchObject({ kind: 'noPlan', book: { title: 'Short book' } });
  });

  it('saves a book and its plan together, or neither', async () => {
    const plan = { startDate: START, finishDate: '2027-01-10', weekdays: everyDay, reminderTime: null };
    await expect(startBook(db, book100, { ...plan, finishDate: '2026-12-01' }, START)).rejects.toThrow('after the start date');
    expect(await rows('books')).toBe(0);
    await startBook(db, book100, plan, START);
    expect(await open(START)).toMatchObject({ kind: 'goal', book: { title: 'Short book' }, goal: { pages: 10 } });
  });

  it('saves chapters with their last pages', async () => {
    await addBook(db, { ...book100, chapters: [{ title: 'One', startPage: 1 }, { title: 'Two', startPage: 41 }] });
    expect(await db.getAllAsync('SELECT title, start_page, end_page FROM chapters ORDER BY start_page', []))
      .toMatchObject([{ title: 'One', start_page: 1, end_page: 40 }, { title: 'Two', start_page: 41, end_page: 100 }]);
  });

  it('can start later', async () => {
    const bookId = await addBook(db, book100);
    const plan = await createPlan(db, { bookId, startDate: START, finishDate: '2027-01-10', weekdays: everyDay, reminderTime: null }, '2026-12-30');
    expect(await open('2026-12-31')).toMatchObject({ kind: 'notStarted', next: { date: START, fromPage: 1 } });
    expect(await read(plan, 10, '2026-12-31')).toMatchObject({ kind: 'notStarted', next: { date: START, fromPage: 11 } });
  });

  it('refuses details that don’t work', async () => {
    await expect(addBook(db, { ...book100, title: ' ' })).rejects.toThrow('Add a title');
    await expect(addBook(db, { ...book100, firstPage: 50, lastPage: 20 })).rejects.toThrow('The last page must be 50 or more');
    await expect(addBook(db, { ...book100, chapters: [{ title: 'Late', startPage: 101 }] })).rejects.toThrow('Late');
    await expect(start(book100, '2027-02-30', everyDay)).rejects.toThrow('Pick a start date and a finish date');
    await expect(start(book100, '2027-01-03', weekdays, '2027-01-02')).rejects.toThrow('Pick a later finish date');
    await start(book100, '2027-01-10', everyDay);
    await expect(start(book240, FINISH, everyDay)).rejects.toThrow('Finish the book you are reading first');
    expect(await rows('plans')).toBe(1);
  });
});

describe('the database', () => {
  it('can be set up again without losing anything', async () => {
    await start(book100, '2027-01-10', everyDay);
    await migrate(db);
    expect(await rows('plan_days')).toBe(10);
  });
  it('upgrades a phone that already has a plan', async () => {
    await start(book100, '2027-01-10', everyDay);
    await db.execAsync('ALTER TABLE plans DROP COLUMN accepted_daily_goal; DROP TABLE profiles; DROP TABLE point_events; DROP TABLE rank_events; ALTER TABLE books DROP COLUMN text_zoom; PRAGMA user_version = 1;');
    await migrate(db);
    expect(await open(START)).toMatchObject({ kind: 'goal', heavy: null });
  });
  it('saves one session that grows while reading a PDF', async () => {
    const plan = await start(book100, '2027-01-10', everyDay); // 10 pages a day
    for (const page of [1, 2, 3, 3, 2]) await read(plan, page, START, 'pdf');
    expect(await rows('sessions')).toBe(1);
    expect(await open(START)).toMatchObject({ kind: 'goal', goalLeft: { fromPage: 4, toPage: 10, pages: 7 } });
    for (let page = 4; page <= 12; page++) await read(plan, page, START, 'pdf');
    expect(await open(START)).toMatchObject({ kind: 'done', plan: { pageReached: 12 } });
    await expectNoGaps(13, 100);
    await undoSession(db, 'pdf', START);
    expect(await open(START)).toMatchObject({ kind: 'goal', plan: { pageReached: 0 } });
  });
  it('never moves yesterday’s pages to today', async () => {
    const plan = await start(book100, '2027-01-10', everyDay);
    await read(plan, 5, START, 'late');
    await expect(read(plan, 6, '2027-01-02', 'late')).rejects.toThrow('midnight');
    await read(plan, 6, '2027-01-02', 'new');
    expect(await rows('sessions')).toBe(2);
  });
  it('remembers the text size of each book', async () => {
    await start(book100, '2027-01-10', everyDay);
    const { book } = await open(START);
    expect(book.textZoom).toBe(1);
    await saveTextZoom(db, book.id, 1.3);
    expect((await open(START)).book.textZoom).toBe(1.3);
  });
  it('undoes a task that fails, and carries on', async () => {
    await expect(inTurn(db, async () => {
      await db.runAsync('DELETE FROM books', []);
      await db.runAsync('INSERT INTO books (id) VALUES (?)', ['broken']);
    })).rejects.toThrow();
    await addBook(db, book100);
    expect(await rows('books')).toBe(1);
  });
  it('writes dates in local time', () => {
    const now = new Date(2027, 0, 5, 0, 30);
    expect(localDate(now)).toBe('2027-01-05');
    expect(localTimestamp(now)).toMatch(/^2027-01-05T00:30:00[+-]\d\d:\d\d$/);
    expect(Date.parse(localTimestamp(now))).toBe(now.getTime());
    expect(localDate(toDate('2027-03-28'))).toBe('2027-03-28');
    expect(localTime(toDate('2027-03-28', '20:05'))).toBe('20:05');
  });
});

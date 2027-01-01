import { randomUUID } from 'expo-crypto';
import {
  afterSession, changeDays, closePast, describeToday, firstDays, goalAfterChange, goalNow, hasReadingDay, isDate, minutesBetween,
  type PlanState, type SavedDay, type TodaySummary,
} from '../domain/days';
import { dailyGoal, readingSpeed, type Weekdays } from '../domain/plan';
import { insertBook, type NewBook } from './books';
import { inTurn, type Db } from './db';
import { currentHabit, habitNow, loadHabit, savePoints, takeBackRanks, type HabitNow } from './habit';
import { pointsEarned } from '../domain/checkpoints';
import type { Habit } from '../domain/habit';
import { check, InputError, isTime } from './errors';

type BookRow = { id: string; title: string; author: string | null; first_page: number; last_page: number; file_path: string | null; text_zoom: number };
type PlanRow = {
  id: string; book_id: string; start_date: string; finish_date: string; weekdays: string;
  reminder_time: string | null; original_daily_goal: number;
  accepted_daily_goal: number | null; status: 'active' | 'finished';
};
type LoadedPlan = { row: PlanRow; bookRow: BookRow; state: PlanState };

export type BookSummary = { id: string; title: string; author: string | null; firstPage: number; lastPage: number; filePath: string | null; textZoom: number };
export type PlanSummary = {
  id: string; startDate: string; finishDate: string; weekdays: Weekdays; reminderTime: string | null; pageReached: number;
};
export type Today =
  | { kind: 'noBook' }
  /** A book was added, but its plan hasn't been made yet. */
  | { kind: 'noPlan'; book: BookSummary }
  | Reading;
export type Reading = TodaySummary & { book: BookSummary; plan: PlanSummary; finished: FinishedBook | null; habit: HabitNow };

export type FinishedBook = {
  /** Days with at least one session. */
  daysRead: number;
  notes: { id: string; text: string; page: number }[];
};

const NO_DAYS = 'Pick a later finish date or more reading days';

const weekdaysToText = (days: Weekdays) => days.map((on) => (on ? '1' : '0')).join('');
const textToWeekdays = (text: string) => [...text].map((c) => c === '1') as unknown as Weekdays;

const bookSummary = (b: BookRow): BookSummary =>
  ({ id: b.id, title: b.title, author: b.author, firstPage: b.first_page, lastPage: b.last_page, filePath: b.file_path, textZoom: b.text_zoom });

// --- Loading and saving. These run inside a task that is already in turn. ---

async function loadPlan(db: Db, row: PlanRow, today: string): Promise<LoadedPlan> {
  const bookRow = await db.getFirstAsync<BookRow>('SELECT * FROM books WHERE id = ?', [row.book_id]);
  if (!bookRow) throw new Error(`Plan ${row.id} has no book`);
  const chapters = await db.getAllAsync<{ title: string; startPage: number }>(
    'SELECT title, start_page AS startPage FROM chapters WHERE book_id = ? ORDER BY start_page', [row.book_id]);
  const days = await db.getAllAsync<SavedDay>(
    `SELECT date, from_page AS fromPage, to_page AS toPage, status
     FROM plan_days WHERE plan_id = ? ORDER BY date`, [row.id]);
  const read = await db.getFirstAsync<{ page: number | null; today: number | null }>(
    `SELECT MAX(to_page) AS page, MAX(substr(ended_at, 1, 10) = ?) AS today
     FROM sessions WHERE plan_id = ?`, [today, row.id]);
  return {
    row,
    bookRow,
    state: {
      book: { firstPage: bookRow.first_page, lastPage: bookRow.last_page, chapters },
      startDate: row.start_date,
      finishDate: row.finish_date,
      weekdays: textToWeekdays(row.weekdays),
      originalDailyGoal: row.original_daily_goal,
      acceptedDailyGoal: row.accepted_daily_goal,
      pageReached: read?.page ?? bookRow.first_page - 1,
      readToday: read?.today === 1,
      days,
    },
  };
}

const findPlan = (db: Db, planId: string) =>
  db.getFirstAsync<PlanRow>('SELECT * FROM plans WHERE id = ?', [planId]);

const activePlan = (db: Db) =>
  db.getFirstAsync<PlanRow>(`SELECT * FROM plans WHERE status = 'active' ORDER BY rowid DESC LIMIT 1`, []);

/** The book being read, or the last one finished. */
export const latestPlan = async (db: Db) =>
  (await activePlan(db)) ?? db.getFirstAsync<PlanRow>('SELECT * FROM plans ORDER BY rowid DESC LIMIT 1', []);

/** Write only the days that changed. A date keeps its id. */
async function saveDays(db: Db, planId: string, before: SavedDay[], after: SavedDay[]): Promise<void> {
  const old = new Map(before.map((d) => [d.date, d]));
  const kept = new Set(after.map((d) => d.date));
  for (const d of before) {
    if (!kept.has(d.date)) await db.runAsync('DELETE FROM plan_days WHERE plan_id = ? AND date = ?', [planId, d.date]);
  }
  for (const d of after) {
    const o = old.get(d.date);
    if (o && o.fromPage === d.fromPage && o.toPage === d.toPage && o.status === d.status) continue;
    await db.runAsync(
      `INSERT INTO plan_days (id, plan_id, date, from_page, to_page, status) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (plan_id, date) DO UPDATE SET
         from_page = excluded.from_page, to_page = excluded.to_page, status = excluded.status`,
      [randomUUID(), planId, d.date, d.fromPage, d.toPage, d.status],
    );
  }
}

/** Load a plan with its past days closed. */
export async function openPlan(db: Db, row: PlanRow, today: string): Promise<LoadedPlan> {
  const plan = await loadPlan(db, row, today);
  if (row.status !== 'active') return plan;
  const days = closePast(plan.state, today, await loadHabit(db));
  await saveDays(db, row.id, plan.state.days, days);
  return { ...plan, state: { ...plan.state, days } };
}

/** The reader's own minutes a page, or undefined until there are enough timed sessions. */
async function ownSpeed(db: Db): Promise<number | undefined> {
  const rows = await db.getAllAsync<{ startedAt: string; endedAt: string; pages: number }>(
    `SELECT started_at AS startedAt, ended_at AS endedAt, to_page - from_page + 1 AS pages
     FROM sessions WHERE started_at IS NOT NULL ORDER BY julianday(ended_at), rowid`, []);
  return readingSpeed(rows.map((r) => ({ pages: r.pages, minutes: minutesBetween(r.startedAt, r.endedAt) }))) ?? undefined;
}

async function finishedBook(db: Db, planId: string): Promise<FinishedBook> {
  const read = await db.getFirstAsync<{ days: number }>(
    'SELECT COUNT(DISTINCT substr(ended_at, 1, 10)) AS days FROM sessions WHERE plan_id = ?', [planId]);
  const notes = await db.getAllAsync<{ id: string; text: string; page: number }>(
    'SELECT id, note AS text, to_page AS page FROM sessions WHERE plan_id = ? AND note IS NOT NULL ORDER BY to_page', [planId]);
  return { daysRead: read?.days ?? 0, notes };
}

async function summarise(db: Db, { row, bookRow, state }: LoadedPlan, today: string) {
  const summary = describeToday(state, today, await ownSpeed(db));
  return {
    ...summary,
    finished: summary.kind === 'finished' ? await finishedBook(db, row.id) : null,
    habit: await habitNow(db, today),
    book: bookSummary(bookRow),
    plan: {
      id: row.id, startDate: state.startDate, finishDate: state.finishDate, weekdays: state.weekdays,
      reminderTime: row.reminder_time, pageReached: state.pageReached,
    },
  };
}

// --- What the screens call ---

export type NewPlan = {
  bookId: string; startDate: string; finishDate: string; weekdays: Weekdays;
  /** HH:MM, or null for no reminder. */
  reminderTime: string | null;
};

/** Make a plan and all its days. Returns the plan id. */
export const createPlan = (db: Db, input: NewPlan, today: string): Promise<string> =>
  inTurn(db, () => insertPlan(db, input, today));

/** Save a new book and its plan together, so a book is never left without one. Returns the plan id. */
export const startBook = (db: Db, book: NewBook, plan: Omit<NewPlan, 'bookId'>, today: string): Promise<string> =>
  inTurn(db, async () => insertPlan(db, { ...plan, bookId: await insertBook(db, book) }, today));

async function insertPlan(db: Db, input: NewPlan, today: string): Promise<string> {
  const { bookId, startDate, finishDate, weekdays, reminderTime } = input;
  const book = await db.getFirstAsync<BookRow>('SELECT * FROM books WHERE id = ?', [bookId]);
  if (!book) throw new Error(`No book ${bookId}`);
  check(isDate(startDate) && isDate(finishDate), 'Pick a start date and a finish date');
  check(startDate >= today, 'Pick today or a later start date');
  check(finishDate >= startDate, 'The finish date must be after the start date');
  check(weekdays.some(Boolean), 'Pick at least one reading day');
  check(hasReadingDay(startDate, finishDate, weekdays), NO_DAYS);
  check(reminderTime === null || isTime(reminderTime), 'Pick a reminder time');
  check((await activePlan(db)) === null, 'Finish the book you are reading first');

  const id = randomUUID();
  const pages = { firstPage: book.first_page, lastPage: book.last_page, chapters: [] };
  const goal = dailyGoal(pages, book.first_page - 1, startDate, finishDate, weekdays);
  const row: PlanRow = {
    id, book_id: bookId, start_date: startDate, finish_date: finishDate, weekdays: weekdaysToText(weekdays),
    reminder_time: reminderTime, original_daily_goal: goal, accepted_daily_goal: null, status: 'active',
  };
  await db.runAsync(
    `INSERT INTO plans (id, book_id, start_date, finish_date, weekdays, reminder_time, original_daily_goal, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
    [id, bookId, startDate, finishDate, row.weekdays, reminderTime, goal],
  );
  await db.runAsync(`UPDATE books SET status = 'reading' WHERE id = ?`, [bookId]);
  const { state } = await loadPlan(db, row, today);
  await saveDays(db, id, [], firstDays(state));
  return id;
}

/**
 * Mark the days before today as done or missed, and spread the pages left from today.
 * Call it when the app opens. The functions below also do it first, in case midnight passed with the app open.
 */
export function closePastDays(db: Db, today: string): Promise<void> {
  return inTurn(db, async () => {
    const row = await activePlan(db);
    if (row) await openPlan(db, row, today);
  });
}

/** What the reader should see today. */
export function getToday(db: Db, today: string): Promise<Today> {
  return inTurn(db, async (): Promise<Today> => {
    const active = await activePlan(db);
    if (active) return summarise(db, await openPlan(db, active, today), today);
    const book = await db.getFirstAsync<BookRow>(`SELECT * FROM books WHERE status = 'new' ORDER BY rowid DESC LIMIT 1`, []);
    if (book) return { kind: 'noPlan', book: bookSummary(book) };
    const finished = await latestPlan(db);
    if (finished) return summarise(db, await loadPlan(db, finished, today), today);
    return { kind: 'noBook' };
  });
}

export type NewSession = {
  /**
   * Made by the screen with randomUUID, so saving the same session twice counts once.
   * The reader saves the same session again with a later page each time a page is finished.
   */
  id: string;
  planId: string;
  /** The last page the reader finished. */
  toPage: number;
  /** From localTimestamp. Null when the reader only typed a page. */
  startedAt: string | null;
  endedAt: string;
  note?: string | null;
};

/** Save a session, close today if its goal is met, and spread the pages left over the days after today. */
export function logPage(db: Db, session: NewSession, today: string): Promise<Today> {
  const { id, planId, toPage, startedAt, endedAt } = session;
  return inTurn(db, async () => {
    if (endedAt.slice(0, 10) !== today) throw new Error('endedAt must be a local timestamp from today');
    const row = await findPlan(db, planId);
    if (!row) throw new Error(`No plan ${planId}`);
    const plan = await openPlan(db, row, today);
    const saved = await db.getFirstAsync<{ fromPage: number; toPage: number; day: string }>(
      'SELECT from_page AS fromPage, to_page AS toPage, substr(ended_at, 1, 10) AS day FROM sessions WHERE id = ?', [id]);
    if (saved && toPage <= saved.toPage) return summarise(db, plan, today);
    // Otherwise yesterday's pages would move to today.
    if (saved && saved.day !== today) throw new Error('Start a new session after midnight');

    check(row.status === 'active', 'You already finished this book');
    const { book, pageReached } = plan.state;
    const firstNew = pageReached + 1;
    check(
      Number.isInteger(toPage) && toPage >= firstNew && toPage <= book.lastPage,
      firstNew === book.lastPage ? `Enter page ${firstNew}.` : `Enter a page from ${firstNew} to ${book.lastPage}.`,
    );
    if (saved) {
      await db.runAsync('UPDATE sessions SET to_page = ?, ended_at = ? WHERE id = ?', [toPage, endedAt, id]);
    } else {
      await db.runAsync(
        'INSERT INTO sessions (id, plan_id, started_at, ended_at, from_page, to_page, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, planId, startedAt, endedAt, firstNew, toPage, session.note?.trim() || null],
      );
    }
    const first = await db.getFirstAsync<{ page: number }>(
      'SELECT MIN(from_page) AS page FROM sessions WHERE plan_id = ? AND substr(ended_at, 1, 10) = ?', [planId, today]);
    const fromPage = saved?.fromPage ?? firstNew;
    await savePoints(db, id, pointsEarned(plan.state, { fromPage, toPage }, first?.page ?? fromPage, today), endedAt);

    const read: PlanState = { ...plan.state, pageReached: toPage, readToday: true };
    const days = afterSession(read, today);
    await saveDays(db, planId, read.days, days);
    if (toPage === book.lastPage) {
      await db.runAsync(`UPDATE plans SET status = 'finished' WHERE id = ?`, [planId]);
      await db.runAsync(`UPDATE books SET status = 'finished' WHERE id = ?`, [row.book_id]);
    }
    return summarise(db, { ...plan, state: { ...read, days } }, today);
  });
}

/**
 * Take back the last session, for a page typed by mistake. Only on the day it was saved, because the plan
 * has moved on by the next day. Undoing twice changes nothing.
 */
export function undoSession(db: Db, sessionId: string, today: string): Promise<void> {
  return inTurn(db, async () => {
    const session = await db.getFirstAsync<{ planId: string; day: string; isLast: number }>(
      `SELECT plan_id AS planId, substr(ended_at, 1, 10) AS day,
         to_page = (SELECT MAX(to_page) FROM sessions WHERE plan_id = s.plan_id) AS isLast
       FROM sessions s WHERE id = ?`, [sessionId]);
    if (!session) return;
    const row = await findPlan(db, session.planId);
    if (!row) throw new Error(`No plan ${session.planId}`);
    check(session.day === today, 'You can only undo a page on the day you saved it');
    check(session.isLast === 1, 'You can only undo the last page you saved');
    const active = await activePlan(db);
    check(active === null || active.id === row.id, 'You already started your next book');

    await db.runAsync('DELETE FROM sessions WHERE id = ?', [sessionId]);
    if (row.status === 'finished') {
      await db.runAsync(`UPDATE plans SET status = 'active' WHERE id = ?`, [row.id]);
      await db.runAsync(`UPDATE books SET status = 'reading' WHERE id = ?`, [row.book_id]);
    }
    const { state } = await loadPlan(db, row, today);
    await saveDays(db, row.id, state.days, afterSession(state, today));
    await takeBackRanks(db, today);
  });
}

/** The reader's own minutes a page, or undefined until there are enough timed sessions. */
export const getReadingSpeed = (db: Db): Promise<number | undefined> => inTurn(db, () => ownSpeed(db));

/** Save the one thing the reader wants to remember from a session. */
export function saveNote(db: Db, sessionId: string, note: string): Promise<void> {
  return inTurn(db, async () => {
    await db.runAsync('UPDATE sessions SET note = ? WHERE id = ?', [note.trim() || null, sessionId]);
  });
}

/** What the Change screen starts from, or null when no plan is running. */
export function getPlanToChange(
  db: Db, today: string,
): Promise<{ planId: string; state: PlanState; reminderTime: string | null; speed: number | undefined; habit: Habit } | null> {
  return inTurn(db, async () => {
    const row = await activePlan(db);
    if (!row) return null;
    const { state } = await openPlan(db, row, today);
    return { planId: row.id, state, reminderTime: row.reminder_time, speed: await ownSpeed(db), habit: await currentHabit(db, today) };
  });
}

/** "Keep my date": remember the heavy goal the reader agreed to. */
export function keepDate(db: Db, planId: string, today: string): Promise<void> {
  return inTurn(db, async () => {
    const row = await findPlan(db, planId);
    if (!row) throw new Error(`No plan ${planId}`);
    const { state } = await openPlan(db, row, today);
    await db.runAsync('UPDATE plans SET accepted_daily_goal = ? WHERE id = ?', [goalNow(state, today), planId]);
  });
}

/**
 * Change the finish date, the reading days or the reminder time.
 * "Too heavy" then compares with the new plan, because the reader chose it. The buttons on the heavy box pass
 * `answersHeavy`, which keeps the old comparison: they are a repair, not a new plan.
 */
export function changePlan(
  db: Db, planId: string,
  change: { finishDate?: string; weekdays?: Weekdays; reminderTime?: string | null; answersHeavy?: boolean },
  today: string,
): Promise<Today> {
  return inTurn(db, async () => {
    const row = await findPlan(db, planId);
    if (!row) throw new Error(`No plan ${planId}`);
    check(row.status === 'active', 'You already finished this book');
    const plan = await openPlan(db, row, today);
    if (change.reminderTime !== undefined) {
      check(change.reminderTime === null || isTime(change.reminderTime), 'Pick a reminder time');
      plan.row.reminder_time = change.reminderTime;
      await db.runAsync('UPDATE plans SET reminder_time = ? WHERE id = ?', [change.reminderTime, planId]);
    }
    const finishDate = change.finishDate ?? plan.state.finishDate;
    const weekdays = change.weekdays ?? plan.state.weekdays;
    // With the same days there is nothing to spread again.
    if (finishDate === plan.state.finishDate && weekdaysToText(weekdays) === row.weekdays) return summarise(db, plan, today);
    check(isDate(finishDate) && finishDate >= today, 'Pick a finish date that hasn’t passed');
    check(weekdays.some(Boolean), 'Pick at least one reading day');

    const days = changeDays(plan.state, { finishDate, weekdays }, today);
    const after = goalAfterChange(plan.state, { finishDate, weekdays }, today);
    if (!after) throw new InputError(NO_DAYS);
    const originalDailyGoal = change.answersHeavy ? plan.state.originalDailyGoal : after.goal;
    const state: PlanState = { ...plan.state, finishDate, weekdays, days, originalDailyGoal, acceptedDailyGoal: null };
    await db.runAsync(
      'UPDATE plans SET finish_date = ?, weekdays = ?, original_daily_goal = ?, accepted_daily_goal = NULL WHERE id = ?',
      [finishDate, weekdaysToText(weekdays), originalDailyGoal, planId],
    );
    await saveDays(db, planId, plan.state.days, days);
    return summarise(db, { ...plan, state }, today);
  });
}

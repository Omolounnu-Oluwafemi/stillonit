// What happens to a plan's days as time passes. Plain functions: they take the days and return the new days.
import {
  addDays, dailyGoal, isTooHeavy, lighterFinish, makePlan, minutesFor, readingDays,
  type Book, type PlanDay, type Weekdays,
} from './plan';
import { missedOrFrozen, onePerDate, type Habit, type PastDay } from './habit';
import type { DayStatus } from './ranks';

export type SavedDay = PlanDay & { status: 'coming' | DayStatus };

export type PlanState = {
  book: Book;
  startDate: string;
  finishDate: string;
  weekdays: Weekdays;
  /** Pages a day in the plan the reader last chose: when it was made, or when they changed it themselves. */
  originalDailyGoal: number;
  /** Pages a day when the reader last chose to keep a heavy plan, or null. */
  acceptedDailyGoal: number | null;
  /** The last page read, or firstPage - 1 before starting. */
  pageReached: number;
  /** True once a session has been saved today. */
  readToday: boolean;
  /** Oldest first. */
  days: SavedDay[];
};

const NO_HABIT = { days: [], points: 0 };

/** A freeze saves the streak, but the pages still weren't read. */
const wasMissed = (d: SavedDay) => d.status === 'missed' || d.status === 'frozen';

/** The days that are over, for streaks and ranks. */
export const pastDays = (days: SavedDay[]): PastDay[] =>
  days.flatMap(({ date, status }) => (status === 'coming' ? [] : [{ date, status }]));

/** How many pages from `fromPage` to `toPage`, both included. */
export const pagesIn = (day: { fromPage: number; toPage: number }) => day.toPage - day.fromPage + 1;
export const dayOn = (plan: PlanState, date: string) => plan.days.find((d) => d.date === date);

/** Keep the days before `from` and every closed day, then spread the rest of the book from there. */
function respread(plan: PlanState, from: string): SavedDay[] {
  const kept = plan.days.filter((d) => d.status !== 'coming' || d.date < from);
  // Never plan before the start date, or on top of a day that is already there.
  let start = from > plan.startDate ? from : plan.startDate;
  for (const d of kept) if (d.date >= start) start = addDays(d.date, 1);
  // A goal that is still open counts as met, so its pages aren't planned twice.
  const reached = kept.reduce((page, d) => (d.status === 'coming' ? Math.max(page, d.toPage) : page), plan.pageReached);
  const coming = makePlan(plan.book, reached, start, plan.finishDate, plan.weekdays);
  return [...kept, ...coming.map((d): SavedDay => ({ ...d, status: 'coming' }))];
}

/** The days of a brand new plan. */
export const firstDays = (plan: Omit<PlanState, 'days'>) => respread({ ...plan, days: [] }, plan.startDate);

/** True when the days cover the book to its last page. */
export const reachesTheEnd = (plan: PlanState) =>
  plan.pageReached >= plan.book.lastPage || plan.days.some((d) => d.status === 'coming' && d.toPage === plan.book.lastPage);

/**
 * Close the days before today and spread the pages left from today.
 * Nothing changes when no past day is open, so calling it again on the same day keeps today's goal.
 * `habit` is what the reader had before, so a freeze can cover a missed day.
 */
export function closePast(plan: PlanState, today: string, habit: Pick<Habit, 'days' | 'points'> = NO_HABIT): SavedDay[] {
  const isOpen = (d: SavedDay) => d.status === 'coming' && d.date < today;
  if (!plan.days.some(isOpen)) return plan.days;
  let past = habit.days;
  const days = plan.days.map((d): SavedDay => {
    if (!isOpen(d)) return d;
    const before = past.filter((p) => p.date < d.date);
    // Kept with another book on the same day, so there is nothing for a freeze to save.
    const kept = past.some((p) => p.date === d.date && p.status === 'done');
    const status = plan.pageReached >= d.toPage ? 'done' : kept ? 'missed' : missedOrFrozen(before, habit.points, d.date);
    past = onePerDate([...past, { date: d.date, status }]);
    return { ...d, status };
  });
  return respread({ ...plan, days }, today);
}

/**
 * After a session is saved or undone: today is done only if its last page was reached, and the days after today
 * are spread again.
 * A reader who is exactly on plan keeps the same days, so rounding doesn't slowly shift them.
 */
export function afterSession(plan: PlanState, today: string): SavedDay[] {
  const days = plan.days.map((d): SavedDay =>
    d.date === today && (d.status === 'coming' || d.status === 'done')
      ? { ...d, status: plan.pageReached >= d.toPage ? 'done' : 'coming' } : d);
  const open = days.find((d) => d.date === today && d.status === 'coming');
  const next = days.find((d) => d.date > today && d.status === 'coming');
  if (next && next.fromPage === (open?.toPage ?? plan.pageReached) + 1) return days;
  return respread({ ...plan, days }, addDays(today, 1));
}

/** Pages a day from today to the finish date. */
export const goalNow = (plan: PlanState, today: string) =>
  dailyGoal(plan.book, plan.pageReached, today, plan.finishDate, plan.weekdays);

/** Nobody can read less than a page, so tiny plans count as 1 page a day. */
const firstGoal = (plan: PlanState) => Math.max(1, plan.originalDailyGoal);

/**
 * The daily goal has passed 1.5 times the first one, and today's reading hasn't started.
 * Only after a missed day: with short goals, chapter ends alone can push the last days past the limit.
 */
export function isHeavy(plan: PlanState, today: string): boolean {
  if (plan.readToday || dayOn(plan, today)?.status !== 'coming') return false;
  return plan.days.some(wasMissed) && isTooHeavy(goalNow(plan, today), firstGoal(plan));
}

/** After "Keep my date", ask again only when the goal has grown by another page a day. */
const shouldAsk = (plan: PlanState, today: string) =>
  isHeavy(plan, today) && (plan.acceptedDailyGoal === null || goalNow(plan, today) >= plan.acceptedDailyGoal + 1);

/**
 * New finish date or reading days. Today's goal stays as it is, with two exceptions, both before any reading today:
 * the plan was too heavy, so the reader is asking for a lighter day, or today had no goal at all.
 */
export const changeDays = (plan: PlanState, change: PlanChange, today: string): SavedDay[] =>
  respread({ ...plan, ...change }, changeStart(plan, today));

export type PlanChange = { finishDate: string; weekdays: Weekdays };

const changeStart = (plan: PlanState, today: string) =>
  !plan.readToday && (dayOn(plan, today) === undefined || isHeavy(plan, today)) ? today : addDays(today, 1);

/** A daily goal as the app shows it. 0 when there are no days left. */
export const wholePages = (goal: number) => (Number.isFinite(goal) ? Math.max(1, Math.round(goal)) : 0);

export type DaySummary = { date: string; fromPage: number; toPage: number; pages: number; minutes: number };

export type TodaySummary = {
  /**
   * goal: pages to read today. done: today's goal is met. rest: no reading planned today.
   * notStarted: the plan starts later. outOfDays: pages are left but no reading days are.
   */
  kind: 'goal' | 'done' | 'rest' | 'notStarted' | 'outOfDays' | 'finished';
  goal: DaySummary | null;
  /** The part of today's goal that is still to read. The same as `goal` until the first session. */
  goalLeft: DaySummary | null;
  next: DaySummary | null;
  /** Every day of the plan, oldest first, for the page bars. */
  bars: { date: string; pages: number; status: SavedDay['status'] }[];
  /** Every page the plan covers. */
  bookPages: number;
  pagesLeft: number;
  readingDaysLeft: number;
  percentRead: number;
  /** Reading days missed in a row just before today. */
  missedInARow: number;
  finishDatePassed: boolean;
  /** Pages a day from here, as a whole number. */
  pagesADay: number;
  /** The reader is back after 2 or more missed days, and hasn't read yet today. */
  welcomeBack: boolean;
  /** Set when the app should ask about a heavy plan: the goal now, the goal the reader chose, and a date that brings it back. */
  heavy: { goalNow: number; firstGoal: number; lighterFinish: string } | null;
};

/** Everything the Today screen says. Call closePast first. */
export function describeToday(plan: PlanState, today: string, minutesPerPage?: number): TodaySummary {
  const { book, pageReached } = plan;
  const summary = (d: PlanDay): DaySummary => ({
    date: d.date, fromPage: d.fromPage, toPage: d.toPage, pages: pagesIn(d), minutes: minutesFor(pagesIn(d), minutesPerPage),
  });
  const now = dayOn(plan, today);
  const coming = plan.days.filter((d) => d.status === 'coming');
  const next = coming.find((d) => d.date > today);
  const pagesLeft = Math.max(0, book.lastPage - pageReached);

  let missedInARow = 0;
  for (const d of plan.days.filter((p) => p.date < today).reverse()) {
    if (!wasMissed(d)) break;
    missedInARow++;
  }

  const kind =
    pagesLeft === 0 ? 'finished'
    : now?.status === 'coming' ? 'goal'
    : now?.status === 'done' ? 'done'
    : !next ? 'outOfDays'
    : today < plan.startDate ? 'notStarted'
    : 'rest';

  return {
    kind,
    goal: now ? summary(now) : null,
    goalLeft: now?.status === 'coming' ? summary({ ...now, fromPage: Math.max(now.fromPage, pageReached + 1) }) : null,
    next: next ? summary(next) : null,
    bars: plan.days.map((d) => ({ date: d.date, pages: pagesIn(d), status: d.status })),
    bookPages: pagesIn({ fromPage: book.firstPage, toPage: book.lastPage }),
    pagesLeft,
    readingDaysLeft: coming.length,
    percentRead: Math.round(((pageReached - book.firstPage + 1) / (book.lastPage - book.firstPage + 1)) * 100),
    missedInARow,
    finishDatePassed: today > plan.finishDate,
    pagesADay: wholePages(goalNow(plan, today)),
    // Right after "Keep my date" nothing was adjusted, so there is nothing to announce.
    welcomeBack: kind === 'goal' && !plan.readToday && missedInARow >= 2 && goalNow(plan, today) !== plan.acceptedDailyGoal,
    heavy: shouldAsk(plan, today)
      ? {
          goalNow: wholePages(goalNow(plan, today)),
          firstGoal: wholePages(firstGoal(plan)),
          lighterFinish: lighterFinish(book, pageReached, today, plan.weekdays, firstGoal(plan)),
        }
      : null,
  };
}

export type PlanPreview = { fewest: number; most: number; minutes: number; readingDays: number };

const previewOf = (goal: number, count: number, minutesPerPage?: number): PlanPreview => ({
  fewest: Math.max(1, Math.floor(goal)), most: Math.max(1, Math.ceil(goal)), minutes: minutesFor(goal, minutesPerPage), readingDays: count,
});

/** The numbers shown while the reader is still choosing a plan. Null when there are no reading days. */
export function previewPlan(
  book: Book, startDate: string, finishDate: string, weekdays: Weekdays, minutesPerPage?: number,
): PlanPreview | null {
  const count = readingDays(startDate, finishDate, weekdays).length;
  if (count === 0) return null;
  const goal = dailyGoal(book, book.firstPage - 1, startDate, finishDate, weekdays);
  return previewOf(goal, count, minutesPerPage);
}

/** The same numbers for a change to a plan. Null when the change leaves too few reading days. */
export function previewChange(
  plan: PlanState, change: PlanChange, today: string, minutesPerPage?: number,
): (PlanPreview & { keepsToday: boolean }) | null {
  const result = goalAfterChange(plan, change, today);
  return result && {
    ...previewOf(result.goal, result.readingDays, minutesPerPage),
    keepsToday: changeStart(plan, today) > today && dayOn(plan, today)?.status === 'coming',
  };
}

/** Pages a day over the days a change can move. Null when the change leaves too few reading days. */
export function goalAfterChange(
  plan: PlanState, change: PlanChange, today: string,
): { goal: number; readingDays: number } | null {
  const days = changeDays(plan, change, today);
  if (!reachesTheEnd({ ...plan, ...change, days })) return null;
  const coming = days.filter((d) => d.status === 'coming');
  const changed = coming.filter((d) => d.date >= changeStart(plan, today));
  const counted = changed.length > 0 ? changed : coming;
  return { goal: counted.reduce((n, d) => n + pagesIn(d), 0) / counted.length, readingDays: counted.length };
}

/** Minutes between two timestamps. */
export const minutesBetween = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 60_000;

/** True when a real calendar date is written as YYYY-MM-DD. */
export function isDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && addDays(date, 0) === date;
}

/** True when at least one reading day falls between the two dates. */
export const hasReadingDay = (from: string, finish: string, weekdays: Weekdays) =>
  readingDays(from, finish, weekdays).length > 0;

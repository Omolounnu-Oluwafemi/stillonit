// StillOnIt plan rules. Dates are 'YYYY-MM-DD' strings. Today is always passed in.

export type Chapter = { title: string; startPage: number };
export type Book = { firstPage: number; lastPage: number; chapters: Chapter[] };
/** Monday first: [Mon, Tue, Wed, Thu, Fri, Sat, Sun] */
export type Weekdays = readonly [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
/** Read pages `fromPage` to `toPage`, both included. */
export type PlanDay = { date: string; fromPage: number; toPage: number };

const DAY = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

export const addDays = (date: string, n: number) =>
  new Date(time(date) + n * DAY).toISOString().slice(0, 10);

/** How many days `to` is after `from`. */
export const daysBetween = (from: string, to: string) => Math.round((time(to) - time(from)) / DAY);

/** 0 is Monday, 6 is Sunday. */
export const weekday = (date: string) => (new Date(time(date)).getUTCDay() + 6) % 7;

/** Last day of an n-month plan: 1 January + 2 months gives 28 February. */
export function finishAfterMonths(start: string, n: number): string {
  const [y, m, d] = start.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  if (d > lastDay) return new Date(Date.UTC(y, m - 1 + n, lastDay)).toISOString().slice(0, 10);
  return addDays(new Date(Date.UTC(y, m - 1 + n, d)).toISOString().slice(0, 10), -1);
}

/** Every reading day from `from` to `finish`, both included. */
export function readingDays(from: string, finish: string, days: Weekdays): string[] {
  const out: string[] = [];
  for (let d = from; d <= finish; d = addDays(d, 1)) if (days[weekday(d)]) out.push(d);
  return out;
}

export const chapterEnds = (book: Book) =>
  book.chapters.map((_, i) => (book.chapters[i + 1]?.startPage ?? book.lastPage + 1) - 1);

/**
 * Spread the pages left over the reading days left.
 * `pageReached` is the last page read, or firstPage - 1 before starting.
 * A day moves to the closest chapter end within 2 pages. The finish date never moves.
 * Every reading day gets at least 1 page. If there are fewer pages than days, days with no pages are left out.
 * Returns [] when no reading days are left.
 */
export function makePlan(
  book: Book, pageReached: number, from: string, finish: string, days: Weekdays,
): PlanDay[] {
  const dates = readingDays(from, finish, days);
  const left = book.lastPage - pageReached;
  const ends = chapterEnds(book);
  const enough = left >= dates.length;
  const out: PlanDay[] = [];
  let previous = pageReached;
  dates.forEach((date, i) => {
    let target = pageReached + Math.round((left * (i + 1)) / dates.length);
    if (i < dates.length - 1) {
      // Leave at least 1 page for each day after this one.
      const latest = enough ? book.lastPage - (dates.length - 1 - i) : book.lastPage - 1;
      const distance = (e: number) => Math.abs(e - target);
      const [end] = ends
        .filter((e) => distance(e) <= 2 && e > previous && e <= latest)
        .sort((a, b) => distance(a) - distance(b) || a - b);
      if (end !== undefined) target = end;
      else if (enough) target = Math.max(target, previous + 1);
    }
    if (target > previous) {
      out.push({ date, fromPage: previous + 1, toPage: target });
      previous = target;
    }
  });
  return out;
}

/** Average pages a day. Infinity when pages are left but no reading days are. */
export function dailyGoal(
  book: Book, pageReached: number, from: string, finish: string, days: Weekdays,
): number {
  const left = Math.max(0, book.lastPage - pageReached);
  if (left === 0) return 0;
  const n = readingDays(from, finish, days).length;
  return n === 0 ? Infinity : left / n;
}

/** Offer a lighter plan when the goal passes 1.5 times the first one. */
export const isTooHeavy = (goalNow: number, firstGoal: number) => goalNow > 1.5 * firstGoal;

/** The finish date that brings the daily goal back to the first one. */
export function lighterFinish(
  book: Book, pageReached: number, from: string, days: Weekdays, firstGoal: number,
): string {
  if (!days.some(Boolean)) throw new Error('Pick at least one reading day');
  if (!(firstGoal > 0)) throw new Error('The first goal must be above 0');
  const need = Math.max(1, Math.ceil((book.lastPage - pageReached) / firstGoal));
  let date = from;
  for (let n = 0; ; date = addDays(date, 1)) {
    if (days[weekday(date)]) n++;
    if (n >= need) return date;
  }
}

/** Minutes for some pages. 2 minutes a page until the reader's own speed is known. */
export const minutesFor = (pages: number, minutesPerPage = 2) =>
  pages <= 0 ? 0 : Math.max(1, Math.round(pages * minutesPerPage));

/** Median minutes a page over the last 5 sessions, or null until there are 3 sessions to go on. */
export function readingSpeed(sessions: { pages: number; minutes: number }[]): number | null {
  const v = sessions.filter((s) => s.pages > 0 && s.minutes > 0).slice(-5)
    .map((s) => s.minutes / s.pages).sort((a, b) => a - b);
  if (v.length < 3) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// Streaks, freezes and points. All of it is worked out from the days and sessions that were saved.
import { daysBetween } from './plan';
import { nextRankIndex, nextStep, RANKS, recentKept, keptDays, type DayStatus } from './ranks';

/** A reading day that is over, or today once its goal is met. */
export type PastDay = { date: string; status: DayStatus };
/** Everything the reader has earned, across all books. `days` has one line for each date, oldest first. */
export type Habit = { days: PastDay[]; points: number; rank: number };

const FREEZES_A_MONTH = 2;
const POINTS_FOR_FREEZE = 200;
export const GOAL_POINTS = 10;
export const CHAPTER_POINTS = 25;

export type PointEvent = { reason: 'pages' | 'goal' | 'chapter'; points: number };

const BEST: Record<DayStatus, number> = { missed: 0, frozen: 1, done: 2 };

/** One line for each date, even when two books share it. A day that was kept in either book is kept. */
export function onePerDate(days: PastDay[]): PastDay[] {
  const byDate = new Map<string, PastDay>();
  for (const { date, status } of days) {
    const other = byDate.get(date);
    if (!other || BEST[status] > BEST[other.status]) byDate.set(date, { date, status });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Kept reading days in a row. A frozen day doesn't break the row, but doesn't add to it. Rest days aren't in the list. */
export function streak(days: PastDay[]): number {
  let n = 0;
  for (let i = days.length - 1; i >= 0 && days[i].status !== 'missed'; i--) if (days[i].status === 'done') n++;
  return n;
}

/** Each month gives 2, which don't carry over. The ones earned with points last until they are used. */
export function freezesLeft(days: PastDay[], points: number, date: string): number {
  const used = new Map<string, number>();
  for (const d of days) {
    if (d.status === 'frozen') used.set(d.date.slice(0, 7), (used.get(d.date.slice(0, 7)) ?? 0) + 1);
  }
  let earned = Math.floor(points / POINTS_FOR_FREEZE);
  for (const n of used.values()) earned -= Math.max(0, n - FREEZES_A_MONTH);
  return Math.max(0, FREEZES_A_MONTH - (used.get(date.slice(0, 7)) ?? 0)) + Math.max(0, earned);
}

/** What a reading day without a met goal becomes. A freeze is used only when there is a streak to save. */
export const missedOrFrozen = (days: PastDay[], points: number, date: string): 'missed' | 'frozen' =>
  streak(days) > 0 && freezesLeft(days, points, date) > 0 ? 'frozen' : 'missed';

/**
 * Points for one session. Page points stop at twice the day's goal, counting the pages read earlier that day.
 * `chapters` is how many chapters were finished.
 */
export function sessionPoints(
  { pages, pagesBefore, goal, metGoal, chapters }:
  { pages: number; pagesBefore: number; goal: number; metGoal: boolean; chapters: number },
): PointEvent[] {
  const paid = (n: number) => Math.min(n, 2 * goal);
  return [
    { reason: 'pages' as const, points: paid(pagesBefore + pages) - paid(pagesBefore) },
    { reason: 'goal' as const, points: metGoal ? GOAL_POINTS : 0 },
    { reason: 'chapter' as const, points: chapters * CHAPTER_POINTS },
  ].filter((e) => e.points > 0);
}

export const statuses = (days: PastDay[]): DayStatus[] => days.map((d) => d.status);

/** True when meeting the next goal brings a new rank. */
export const isOneDayFromRank = ({ days, rank }: Habit) => nextRankIndex(rank, [...statuses(days), 'done']) > rank;

/** The rank the days support, when a goal met by mistake is taken back. `before` is the rank on the day before. */
export const rankAfterUndo = (before: number, days: PastDay[]) => nextRankIndex(before, statuses(days));

/** How many weeks have a kept day in them, counting weeks from the first one. */
export function weeksKept(days: PastDay[]): number {
  const kept = days.filter((d) => d.status === 'done');
  return new Set(kept.map((d) => Math.floor(daysBetween(kept[0].date, d.date) / 7))).size;
}

export type HabitSummary = {
  rank: number;
  kept: number;
  nextStep: string;
  /** How far along from this rank to the next, from 0 to 1. */
  toNext: number;
  streak: number;
  points: number;
  freezes: number;
  /** Up to 10, oldest first. */
  lastDays: PastDay[];
  recentLine: string;
};

export function describeHabit({ days, points, rank }: Habit, today: string): HabitSummary {
  const all = statuses(days);
  const kept = keptDays(all);
  const next = RANKS[rank + 1];
  const from = RANKS[rank].days;
  const lastDays = days.slice(-10);
  const so = `${recentKept(all)} of ${lastDays.length} kept.`;
  return {
    rank, kept, points, lastDays,
    nextStep: nextStep(rank, all),
    toNext: next ? Math.min(1, Math.max(0, (kept - from) / (next.days - from))) : 1,
    streak: streak(days),
    freezes: freezesLeft(days, points, today),
    recentLine:
      lastDays.length === 0 ? 'Meet your first goal to fill a square.'
      // The first rank only asks for kept days.
      : rank === 0 || !next ? so
      : `${so} You need 7 of 10 to move up.`,
  };
}

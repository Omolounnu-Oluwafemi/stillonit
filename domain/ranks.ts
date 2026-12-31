// StillOnIt ranks. A kept day is a reading day when the goal was met.
export type DayStatus = 'done' | 'missed' | 'frozen';

export const RANKS = [
  { name: 'Starter', days: 0 },
  { name: 'Page Turner', days: 5 },
  { name: 'Regular', days: 15 },
  { name: 'Chapter Keeper', days: 30 },
  { name: 'Bookworm', days: 60 },
  { name: 'Storykeeper', days: 100 },
  { name: 'Librarian', days: 200 },
] as const;

export const keptDays = (days: DayStatus[]) => days.filter((d) => d === 'done').length;
export const recentKept = (days: DayStatus[]) => keptDays(days.slice(-10));

/** Call after a day becomes 'done'. `days` is every past reading day, oldest first, across all books. Never returns a lower rank. */
export function nextRankIndex(current: number, days: DayStatus[]): number {
  let rank = current;
  while (
    rank < RANKS.length - 1 &&
    keptDays(days) >= RANKS[rank + 1].days &&
    (rank === 0 || recentKept(days) >= 7)
  ) rank++;
  return rank;
}

/** The line shown under the rank name. */
export function nextStep(rank: number, days: DayStatus[]): string {
  if (rank >= RANKS.length - 1) return 'You reached the top rank';
  const next = RANKS[rank + 1];
  const left = next.days - keptDays(days);
  // Count the days in a row that would really earn the rank, using the same rule as the promotion.
  const future = [...days];
  let n = 0;
  do { future.push('done'); n++; } while (nextRankIndex(rank, future) === rank);
  if (n === left) return `${left} more kept day${left === 1 ? '' : 's'} to ${next.name}`;
  return `Keep your next ${n} reading day${n === 1 ? '' : 's'} to reach ${next.name}`;
}

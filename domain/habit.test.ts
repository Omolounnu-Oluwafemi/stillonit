import { describe, expect, it } from 'vitest';
import { closePast, firstDays, pastDays, type PlanState } from './days';
import { describeHabit, freezesLeft, isOneDayFromRank, onePerDate, sessionPoints, streak, type PastDay } from './habit';
import { addDays, type Weekdays } from './plan';
import type { DayStatus } from './ranks';

const letters: Record<string, DayStatus> = { d: 'done', m: 'missed', f: 'frozen' };
/** 'ddf' is two kept days and a frozen one, starting on 1 January. */
const past = (text: string, from = '2027-01-01'): PastDay[] =>
  [...text].map((c, i) => ({ date: addDays(from, i), status: letters[c] }));

describe('streak', () => {
  it('counts kept days in a row', () => {
    expect([past(''), past('ddd'), past('dmdd'), past('ddm')].map(streak)).toEqual([0, 3, 2, 0]);
  });
  it('a freeze keeps the streak but is not a kept day', () => {
    expect(streak(past('ddfd'))).toBe(3);
    expect(describeHabit({ days: past('ddfd'), points: 0, rank: 0 }, '2027-01-05')).toMatchObject({ kept: 3, streak: 3 });
  });
  it('rest days keep the streak', () => {
    const weekdays: Weekdays = [true, true, true, true, true, false, false];
    const base = {
      book: { firstPage: 1, lastPage: 100, chapters: [] }, startDate: '2027-01-01', finishDate: '2027-01-29', weekdays,
      originalDailyGoal: 5, acceptedDailyGoal: null, pageReached: 0, readToday: false,
    };
    // Friday and Monday are kept. Saturday and Sunday are rest days.
    const days = firstDays(base).map((d, i) => (i < 2 ? { ...d, status: 'done' as const } : d));
    expect(days[1].date).toBe('2027-01-04');
    expect(streak(pastDays(days))).toBe(2);
  });
  it('two books on one date count once, and a kept one wins', () => {
    const both = onePerDate([...past('dm'), { date: '2027-01-02', status: 'done' }, { date: '2027-01-01', status: 'missed' }]);
    expect(both).toEqual(past('dd'));
  });
});

describe('freezes', () => {
  it('2 each month, without carrying over', () => {
    expect(freezesLeft([], 0, '2027-01-10')).toBe(2);
    expect(freezesLeft(past('df'), 0, '2027-01-10')).toBe(1);
    expect(freezesLeft(past('dff'), 0, '2027-01-10')).toBe(0);
    expect(freezesLeft(past('dff'), 0, '2027-02-01')).toBe(2);
  });
  it('one more for every 200 points, kept until it is used', () => {
    expect(freezesLeft([], 199, '2027-01-10')).toBe(2);
    expect(freezesLeft([], 247, '2027-01-10')).toBe(3);
    expect(freezesLeft(past('dfff'), 400, '2027-01-10')).toBe(1);
    expect(freezesLeft(past('dfff'), 400, '2027-02-10')).toBe(3);
  });
  it('are used by themselves on missed days, until they run out', () => {
    const everyDay: Weekdays = [true, true, true, true, true, true, true];
    const base: PlanState = {
      book: { firstPage: 1, lastPage: 100, chapters: [] }, startDate: '2027-01-04', finishDate: '2027-01-29', weekdays: everyDay,
      originalDailyGoal: 4, acceptedDailyGoal: null, pageReached: 0, readToday: false, days: [],
    };
    const plan = { ...base, days: firstDays(base) };
    const closed = (habit: PastDay[], points = 0) =>
      pastDays(closePast(plan, '2027-01-07', { days: habit, points })).map((d) => d.status);
    expect(closed(past('ddd'))).toEqual(['frozen', 'frozen', 'missed']);
    expect(closed(past('ddd'), 200)).toEqual(['frozen', 'frozen', 'frozen']);
    // Nothing to save, so none are used.
    expect(closed([])).toEqual(['missed', 'missed', 'missed']);
    expect(closed(past('ddm'))).toEqual(['missed', 'missed', 'missed']);
  });
});

describe('points', () => {
  const total = (...args: Parameters<typeof sessionPoints>) => sessionPoints(...args).reduce((n, e) => n + e.points, 0);
  const session = { pages: 7, pagesBefore: 0, goal: 7, metGoal: true, chapters: 0 };
  it('1 a page, 10 for the goal, 25 for a chapter', () => {
    expect(total(session)).toBe(17);
    expect(total({ ...session, chapters: 2 })).toBe(67);
    expect(total({ ...session, pages: 3, metGoal: false })).toBe(3);
  });
  it('page points stop at twice the goal, over the whole day', () => {
    const more = { ...session, metGoal: false };
    expect(total({ ...more, pages: 100 })).toBe(14);
    expect(total({ ...more, pages: 5, pagesBefore: 12 })).toBe(2);
    expect(total({ ...more, pages: 5, pagesBefore: 14 })).toBe(0);
  });
});

describe('what Progress says', () => {
  it('matches the drawing: 10 kept days, half way to Regular', () => {
    expect(describeHabit({ days: past('dddddddddd'), points: 247, rank: 1 }, '2027-01-15')).toMatchObject({
      kept: 10, nextStep: '5 more kept days to Regular', toNext: 0.5, streak: 10, freezes: 3,
      recentLine: '10 of 10 kept. You need 7 of 10 to move up.',
    });
  });
  it('makes sense on the first day and at the top rank', () => {
    expect(describeHabit({ days: [], points: 0, rank: 0 }, '2027-01-01')).toMatchObject({
      nextStep: '5 more kept days to Page Turner', toNext: 0, recentLine: 'Meet your first goal to fill a square.',
    });
    expect(describeHabit({ days: past('d'), points: 0, rank: 6 }, '2027-01-02')).toMatchObject({ toNext: 1, recentLine: '1 of 1 kept.' });
  });
  it('knows when the next goal brings a rank', () => {
    expect(isOneDayFromRank({ days: past('dddd'), points: 0, rank: 0 })).toBe(true);
    expect(isOneDayFromRank({ days: past('ddd'), points: 0, rank: 0 })).toBe(false);
  });
});

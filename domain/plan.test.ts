import { describe, expect, it } from 'vitest';
import {
  dailyGoal, finishAfterMonths, isTooHeavy, lighterFinish, makePlan, minutesFor,
  readingDays, readingSpeed, type Book, type PlanDay, type Weekdays,
} from './plan';

const everyDay: Weekdays = [true, true, true, true, true, true, true];
const weekdays: Weekdays = [true, true, true, true, true, false, false];
const START = '2027-01-01'; // a Friday
const book240: Book = { firstPage: 1, lastPage: 240, chapters: [] };
const firstBook: Book = {
  firstPage: 14, lastPage: 288,
  chapters: [14, 17, 44, 76, 105, 134, 165, 191, 218, 246, 271].map((startPage, i) => ({ title: `Chapter ${i}`, startPage })),
};
const sizes = (plan: PlanDay[]) => plan.map((d) => d.toPage - d.fromPage + 1);

describe('the four plans in the PRD', () => {
  it.each([
    ['1 month, every day', 1, everyDay, 31, 7, 8],
    ['1 month, weekdays', 1, weekdays, 21, 11, 12],
    ['2 months, every day', 2, everyDay, 59, 4, 5],
    ['2 months, weekdays', 2, weekdays, 41, 5, 6],
  ] as const)('%s', (_name, months, days, count, min, max) => {
    const plan = makePlan(book240, 0, START, finishAfterMonths(START, months), days);
    expect(plan).toHaveLength(count);
    expect(Math.min(...sizes(plan))).toBe(min);
    expect(Math.max(...sizes(plan))).toBe(max);
    expect(plan.at(-1)?.toPage).toBe(240);
  });

  it.each([
    ['1 month, every day', 1, everyDay, 15],
    ['1 month, weekdays', 1, weekdays, 23],
    ['2 months, every day', 2, everyDay, 8],
    ['2 months, weekdays', 2, weekdays, 12],
  ] as const)('minutes for %s', (_name, months, days, minutes) => {
    const goal = dailyGoal(book240, 0, START, finishAfterMonths(START, months), days);
    expect(minutesFor(goal)).toBe(minutes);
  });
});

describe('missing days', () => {
  it('spreads a missed week over the days left', () => {
    const finish = finishAfterMonths(START, 2);
    expect(makePlan(book240, 0, START, finish, weekdays)[9].toPage).toBe(59);
    const repaired = makePlan(book240, 59, '2027-01-22', finish, weekdays);
    expect(repaired).toHaveLength(26);
    expect(sizes(repaired)[0]).toBe(7);
    expect(repaired.at(-1)?.toPage).toBe(240);
  });

  it('offers a lighter finish date when the goal gets heavy', () => {
    const first = dailyGoal(book240, 0, START, '2027-02-28', weekdays);
    const now = dailyGoal(book240, 59, '2027-02-08', '2027-02-28', weekdays);
    expect(isTooHeavy(now, first)).toBe(true);
    const finish = lighterFinish(book240, 59, '2027-02-08', weekdays, first);
    expect(dailyGoal(book240, 59, '2027-02-08', finish, weekdays)).toBeLessThanOrEqual(first);
  });

  it('is heavy only above 1.5 times the first goal', () => {
    expect(isTooHeavy(9, 6)).toBe(false);
    expect(isTooHeavy(9.1, 6)).toBe(true);
  });

  it('has no plan once the finish date has passed', () => {
    expect(makePlan(book240, 59, '2027-03-01', '2027-02-28', weekdays)).toEqual([]);
    expect(dailyGoal(book240, 59, '2027-03-01', '2027-02-28', weekdays)).toBe(Infinity);
  });
});

describe('the first real book', () => {
  const plan = makePlan(firstBook, 13, START, '2027-02-28', weekdays);

  it('covers every page once, in order', () => {
    let next = 14;
    for (const d of plan) {
      expect(d.fromPage).toBe(next);
      expect(d.toPage).toBeGreaterThanOrEqual(d.fromPage);
      next = d.toPage + 1;
    }
    expect(next).toBe(289);
  });

  it('starts with 7 pages on Friday', () => {
    expect(plan[0]).toEqual({ date: START, fromPage: 14, toPage: 20 });
  });

  it.each([
    ['1 month', 1, 21, 13, 17],
    ['2 months', 2, 41, 7, 9],
  ] as const)('matches the PRD for %s of weekdays', (_name, months, count, pages, minutes) => {
    const finish = finishAfterMonths(START, months);
    const goal = dailyGoal(firstBook, 13, START, finish, weekdays);
    expect(makePlan(firstBook, 13, START, finish, weekdays)).toHaveLength(count);
    expect(Math.round(goal)).toBe(pages);
    expect(minutesFor(goal, 1.3)).toBe(minutes);
  });
});

describe('chapter ends', () => {
  // 10 pages a day for 10 days, so day 2 would normally stop at page 20
  const withChapterEnd = (end: number): Book => ({
    firstPage: 1, lastPage: 100,
    chapters: [{ title: 'One', startPage: 1 }, { title: 'Two', startPage: end + 1 }],
  });
  const dayTwo = (end: number) => makePlan(withChapterEnd(end), 0, START, '2027-01-10', everyDay)[1].toPage;

  it('stops at a chapter end within 2 pages', () => {
    expect(dayTwo(22)).toBe(22);
    expect(dayTwo(18)).toBe(18);
  });
  it('ignores a chapter end 3 pages away', () => {
    expect(dayTwo(23)).toBe(20);
  });
  it('picks the closest of two chapter ends', () => {
    const book = (ends: number[]): Book => ({
      firstPage: 1, lastPage: 100,
      chapters: [1, ...ends.map((e) => e + 1)].map((startPage) => ({ title: `Page ${startPage}`, startPage })),
    });
    const stop = (ends: number[]) => makePlan(book(ends), 0, START, '2027-01-10', everyDay)[1].toPage;
    expect(stop([18, 20])).toBe(20);
    expect(stop([18, 21])).toBe(21);
    expect(stop([18, 22])).toBe(18); // a tie goes to the lighter day
  });
  it('never leaves a reading day without pages when there are enough', () => {
    const finish = '2027-01-31';
    const dates = readingDays(START, finish, everyDay);
    for (let lastPage = dates.length; lastPage <= 130; lastPage++) {
      for (let chapterLength = 1; chapterLength <= 15; chapterLength++) {
        const chapters = [];
        for (let p = 1; p <= lastPage; p += chapterLength) chapters.push({ title: `Page ${p}`, startPage: p });
        const plan = makePlan({ firstPage: 1, lastPage, chapters }, 0, START, finish, everyDay);
        const book = `${lastPage} pages, chapters of ${chapterLength}`;
        expect(plan.map((d) => d.date), book).toEqual(dates);
        expect(Math.min(...sizes(plan)), book).toBeGreaterThanOrEqual(1);
        expect(plan.at(-1)?.toPage, book).toBe(lastPage);
      }
    }
  });
});

describe('small things', () => {
  it('leaves out days with no pages in a very short book', () => {
    const plan = makePlan({ firstPage: 1, lastPage: 3, chapters: [] }, 0, START, '2027-01-31', everyDay);
    expect(sizes(plan)).toEqual([1, 1, 1]);
  });
  it('handles months of different lengths', () => {
    expect(finishAfterMonths('2027-01-01', 2)).toBe('2027-02-28');
    expect(finishAfterMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(finishAfterMonths('2026-12-30', 2)).toBe('2027-02-28');
  });
  it('skips rest days', () => {
    expect(readingDays(START, '2027-01-04', weekdays)).toEqual(['2027-01-01', '2027-01-04']);
  });
  it('works out minutes and speed', () => {
    expect(minutesFor(7, 1.3)).toBe(9);
    expect(minutesFor(0)).toBe(0);
    expect(readingSpeed([])).toBeNull();
    const session = { pages: 10, minutes: 20 };
    expect(readingSpeed([session, session])).toBeNull();
    expect(readingSpeed([session, session, { pages: 0, minutes: 5 }])).toBeNull();
    expect(readingSpeed([session, session, session])).toBe(2);
    expect(readingSpeed([{ pages: 10, minutes: 10 }, { pages: 10, minutes: 20 }, { pages: 10, minutes: 90 }])).toBe(2);
  });
});

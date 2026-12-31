import { describe, expect, it } from 'vitest';
import { previewPlan } from './days';
import type { Weekdays } from './plan';
import { count, fullDate, longDate, pageRange, range, shortDate } from './words';

const weekdays: Weekdays = [true, true, true, true, true, false, false];
const sunday: Weekdays = [false, false, false, false, false, false, true];

describe('words', () => {
  it('writes dates', () => {
    expect(longDate('2027-01-15')).toBe('Friday 15 January');
    expect(shortDate('2027-02-28')).toBe('Sun 28 Feb');
    expect(fullDate('2027-01-01')).toBe('Fri 1 January 2027');
  });
  it('writes amounts', () => {
    expect([count(1, 'page'), count(7, 'page')]).toEqual(['1 page', '7 pages']);
    expect(pageRange({ fromPage: 86, toPage: 92 })).toBe('Pages 86 to 92');
    expect(pageRange({ fromPage: 86, toPage: 86 })).toBe('Page 86');
    expect([range(6, 7), range(6, 6)]).toEqual(['6–7', '6']);
  });
});

describe('the plan preview', () => {
  it('matches the SetPlan drawing', () => {
    expect(previewPlan({ firstPage: 14, lastPage: 288, chapters: [] }, '2027-01-01', '2027-02-28', weekdays, 1.3))
      .toEqual({ fewest: 6, most: 7, minutes: 9, readingDays: 41 });
  });
  it('never says 0 pages, and has nothing to show without reading days', () => {
    const short = { firstPage: 1, lastPage: 3, chapters: [] };
    expect(previewPlan(short, '2027-01-01', '2027-01-31', weekdays)).toMatchObject({ fewest: 1, most: 1 });
    expect(previewPlan(short, '2027-01-01', '2027-01-02', sunday)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { calendar } from './calendar';

describe('the calendar', () => {
  const months = calendar([
    { date: '2027-01-01', pages: 7, status: 'done' },
    { date: '2027-01-04', pages: 7, status: 'missed' },
    { date: '2027-01-05', pages: 6, status: 'coming' },
    { date: '2027-02-26', pages: 5, status: 'coming' },
  ], '2027-01-01', '2027-02-28', '2027-01-05');

  it('covers whole months, Monday first', () => {
    expect(months.map((m) => [m.month, m.blanks, m.days.length])).toEqual([['2027-01', 4, 31], ['2027-02', 0, 28]]);
  });
  it('says what each day is', () => {
    const [january, february] = months;
    expect(january.days.slice(0, 6).map((d) => d.kind)).toEqual(['kept', 'rest', 'rest', 'missed', 'today', 'rest']);
    expect(february.days[25]).toEqual({ date: '2027-02-26', pages: 5, kind: 'planned' });
  });
  it('crosses a year', () => {
    expect(calendar([], '2026-12-30', '2027-01-02', '2026-12-30').map((m) => m.month)).toEqual(['2026-12', '2027-01']);
  });
});

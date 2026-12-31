import { describe, expect, it } from 'vitest';
import { nextRankIndex, nextStep, type DayStatus } from './ranks';

const days = (n: number, status: DayStatus = 'done'): DayStatus[] => Array(n).fill(status);

describe('ranks', () => {
  it('moves to Page Turner after 5 kept days', () => {
    expect(nextRankIndex(0, days(4))).toBe(0);
    expect(nextRankIndex(0, days(5))).toBe(1);
  });
  it('needs 7 of the last 10 days after that', () => {
    const uneven = [...days(9), ...days(5, 'missed'), ...days(6)];
    expect(nextRankIndex(1, uneven)).toBe(1);
    expect(nextRankIndex(1, days(15))).toBe(2);
  });
  it('never drops', () => {
    expect(nextRankIndex(3, days(20, 'missed'))).toBe(3);
  });
  it('does not count frozen days as kept', () => {
    expect(nextRankIndex(0, [...days(4), 'frozen'])).toBe(0);
  });
  it('says the next step in plain words', () => {
    expect(nextStep(1, days(10))).toBe('5 more kept days to Regular');
    expect(nextStep(1, days(14))).toBe('1 more kept day to Regular');
    expect(nextStep(6, days(200))).toBe('You reached the top rank');
  });
  it('asks for recent days when the total is enough', () => {
    const slipped = [...days(10), ...days(5, 'missed'), ...days(5)];
    expect(nextStep(1, slipped)).toBe('Keep your next 2 reading days to reach Regular');
  });
  it('never promises a rank too early', () => {
    const slipped = [...days(10), ...days(6, 'missed'), ...days(4)]; // 14 kept, 4 of the last 10
    expect(nextStep(1, slipped)).toBe('Keep your next 3 reading days to reach Regular');
    expect(nextRankIndex(1, [...slipped, ...days(2)])).toBe(1);
    expect(nextRankIndex(1, [...slipped, ...days(3)])).toBe(2);
  });
});

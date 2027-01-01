import { describe, expect, it } from 'vitest';
import { closePast, firstDays, type PlanState } from './days';
import { addDays, dailyGoal, weekday, type Weekdays } from './plan';
import { comingReminders, DAYS_AHEAD, eveningTime, isQuiet, type ReminderSettings } from './reminders';

const weekdays: Weekdays = [true, true, true, true, true, false, false];
const everyDay: Weekdays = [true, true, true, true, true, true, true];
const START = '2027-01-01'; // a Friday
const usual: ReminderSettings = { evening: true, quietStart: '22:00', quietEnd: '07:00' };

function plan(lastPage: number, finishDate: string, days: Weekdays, chapters: number[] = []): PlanState {
  const book = { firstPage: 1, lastPage, chapters: chapters.map((startPage) => ({ title: 'x', startPage })) };
  const base = {
    book, startDate: START, finishDate, weekdays: days, acceptedDailyGoal: null, pageReached: 0, readToday: false,
    originalDailyGoal: dailyGoal(book, 0, START, finishDate, days),
  };
  return { ...base, days: firstDays(base) };
}
const long = () => plan(240, '2027-02-28', weekdays);
const list = (p: PlanState, today = START, now = '12:00', settings = usual, time: string | null = '20:00') =>
  comingReminders({ ...p, days: closePast(p, today) }, time, settings, today, now);

describe('when reminders come', () => {
  it('two on reading days, none on rest days, for 14 days', () => {
    const all = list(long());
    const dates = [...new Set(all.map((r) => r.date))];
    expect(dates).toHaveLength(10);
    expect(dates.every((d) => weekday(d) < 5)).toBe(true);
    expect(dates.at(-1)! < addDays(START, DAYS_AHEAD)).toBe(true);
    expect(all.slice(0, 2).map((r) => [r.id, r.time])).toEqual([
      ['2027-01-01-daily', '20:00'], ['2027-01-01-evening', '22:00'],
    ]);
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
  });

  it('never more than two a day, or 64 in all', () => {
    const all = list(plan(900, '2027-06-30', everyDay));
    expect(all.length).toBeLessThanOrEqual(28);
    for (const { date } of all) expect(all.filter((r) => r.date === date).length).toBeLessThanOrEqual(2);
  });

  it('leaves out times that have passed today', () => {
    expect(list(long(), START, '20:00')[0].id).toBe('2027-01-01-evening');
    expect(list(long(), START, '22:00')[0].date).toBe('2027-01-04');
  });

  it('none today once the goal is met, but the next days stay', () => {
    const p = long();
    const met: PlanState = {
      ...p, pageReached: p.days[0].toPage, readToday: true, days: p.days.map((d, i) => (i === 0 ? { ...d, status: 'done' } : d)),
    };
    expect(list(met)[0].date).toBe('2027-01-04');
  });

  it('none before the plan starts, without a time, or in the evening when that is off', () => {
    const later = { ...long(), startDate: '2027-01-08' };
    expect(list({ ...later, days: firstDays(later) })[0].date).toBe('2027-01-08');
    expect(list(long(), START, '12:00', usual, null)).toEqual([]);
    expect(list(long(), START, '12:00', { ...usual, evening: false }).every((r) => r.id.endsWith('daily'))).toBe(true);
  });

  it('none in quiet hours or after midnight', () => {
    expect(list(long(), START, '12:00', usual, '21:00').every((r) => r.time === '21:00')).toBe(true);
    expect(list(long(), START, '12:00', usual, '23:00')).toEqual([]);
    expect(list(long(), START, '12:00', usual, '06:00').every((r) => r.time === '08:00')).toBe(true);
    const none = { ...usual, quietStart: '00:00', quietEnd: '00:00' };
    expect(list(long(), START, '12:00', none, '22:30').every((r) => r.time === '22:30')).toBe(true);
  });

  it('knows quiet hours that do and do not cross midnight', () => {
    expect(['21:59', '22:00', '22:01', '03:00', '06:59', '07:00'].map((t) => isQuiet(t, usual)))
      .toEqual([false, false, true, true, true, false]);
    const nap = { ...usual, quietStart: '13:00', quietEnd: '15:00' };
    expect(['12:00', '14:00', '15:00', '23:00'].map((t) => isQuiet(t, nap))).toEqual([false, true, false, false]);
    expect([eveningTime('20:00'), eveningTime('21:59'), eveningTime('22:00')]).toEqual(['22:00', '23:59', null]);
  });
});

describe('what reminders say', () => {
  it('daily and evening', () => {
    const [daily, evening] = list(plan(70, '2027-01-10', everyDay)); // 7 pages a day
    expect(daily).toMatchObject({ title: 'Still on it? 7 pages today', body: 'About 14 minutes. Start at page 1.' });
    expect(evening).toMatchObject({ title: '7 pages left today', body: 'About 14 minutes. Start at page 1.' });
  });

  it('only the pages left after reading part of the goal', () => {
    const p: PlanState = { ...plan(70, '2027-01-10', everyDay), pageReached: 6, readToday: true };
    expect(list(p)[1]).toMatchObject({ title: '1 page left today', body: 'About 2 minutes. Start at page 7.' });
  });

  it('a later day counts the days before it as missed, exactly as the app will', () => {
    const p = long();
    const all = list(p);
    const monday = closePast(p, '2027-01-04').find((d) => d.date === '2027-01-04')!;
    expect(all.find((r) => r.id === '2027-01-04-daily')!.title)
      .toBe(`Still on it? ${monday.toPage - monday.fromPage + 1} pages today`);
  });

  it('the evening one names the streak, and a later day only if freezes would save it', () => {
    const p = plan(310, '2027-01-31', everyDay); // 10 pages a day
    const habit = { days: [1, 2, 3].map((d) => ({ date: `2026-12-2${d}`, status: 'done' as const })), points: 0, rank: 0 };
    const evenings = comingReminders(p, '20:00', usual, START, '12:00', undefined, habit).filter((r) => r.time === '22:00');
    expect(evenings[0]).toMatchObject({ title: '10 pages left today', body: 'Finish them to keep your 3-day streak.' });
    // Two freezes cover 1 and 2 January. 3 January is missed, so from the 4th there is no streak.
    expect(evenings[2].body).toContain('3-day streak');
    expect(evenings[3].body).toContain('minutes');
  });

  it('one kept day before a new rank', () => {
    const habit = { days: [1, 2, 3, 4].map((d) => ({ date: `2026-12-2${d}`, status: 'done' as const })), points: 0, rank: 0 };
    const [daily] = comingReminders(long(), '20:00', usual, START, '12:00', undefined, habit);
    expect(daily).toMatchObject({ title: 'One more day to Page Turner', body: 'Meet today’s goal to get there.' });
  });

  it('the comeback message comes once, after 2 missed days', () => {
    const back = list(long()).filter((r) => r.title === 'You can still finish this');
    expect(back.map((r) => r.id)).toEqual(['2027-01-05-daily']);
    expect(back[0].body).toBe('Your plan is adjusted. 6 pages today, same finish date.');
  });

  it('the day a chapter ends', () => {
    const [daily, evening] = list(plan(70, '2027-01-10', everyDay, [1, 7, 40]));
    expect(daily).toMatchObject({ title: 'You finish chapter 1 today', body: '6 pages to the checkpoint.' });
    expect(evening.title).toBe('6 pages left today');
  });

  it('a heavy plan gets one reminder a day, with a way out and no big number', () => {
    const all = list(plan(300, '2027-01-10', everyDay)).filter((r) => r.date > '2027-01-05' && r.date <= '2027-01-10');
    expect(all).toHaveLength(5);
    for (const r of all) expect(r).toMatchObject({ body: 'Pick a lighter plan and carry on.', time: '20:00' });
  });

  it('a passed finish date is mentioned once, on a reading day', () => {
    const p = plan(40, '2027-01-08', weekdays); // finishes on a Friday
    const after = (today: string) => list(p, today).filter((r) => r.date > '2027-01-08');
    expect(after(START)).toEqual([{
      id: '2027-01-11-daily', date: '2027-01-11', time: '20:00', title: '40 pages to go', body: 'Pick a new date and carry on.',
    }]);
    expect(after('2027-01-10')).toHaveLength(1);
    expect(after('2027-01-12')).toEqual([]);
  });
});

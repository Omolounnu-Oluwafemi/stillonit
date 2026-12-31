// The month grids on the Plan screen.
import type { SavedDay } from './days';
import { addDays, weekday } from './plan';

export type CalendarDay = {
  date: string;
  /** 0 on a rest day. */
  pages: number;
  kind: 'kept' | 'today' | 'planned' | 'missed' | 'frozen' | 'rest';
};
/** `blanks` is how many empty squares come before the 1st, with Monday first. */
export type Month = { month: string; blanks: number; days: CalendarDay[] };

const KINDS = { done: 'kept', missed: 'missed', frozen: 'frozen' } as const;

/** Every month from the start date to the finish date, or to the last planned day if that is later. */
export function calendar(
  bars: { date: string; pages: number; status: SavedDay['status'] }[], startDate: string, finishDate: string, today: string,
): Month[] {
  const byDate = new Map(bars.map((b) => [b.date, b]));
  const lastBar = bars.at(-1)?.date ?? finishDate;
  const end = (lastBar > finishDate ? lastBar : finishDate).slice(0, 7);
  const months: Month[] = [];
  for (let date = `${startDate.slice(0, 7)}-01`; date.slice(0, 7) <= end; date = addDays(date, 1)) {
    const month = date.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, blanks: weekday(date), days: [] });
    const bar = byDate.get(date);
    months.at(-1)!.days.push({
      date,
      pages: bar?.pages ?? 0,
      kind: !bar ? 'rest' : bar.status !== 'coming' ? KINDS[bar.status] : date === today ? 'today' : 'planned',
    });
  }
  return months;
}

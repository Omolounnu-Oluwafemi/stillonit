// Dates and amounts in the words the screens use.
import { weekday } from './plan';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Monday first, like Weekdays in plan.ts. */
export const SHORT_DAYS = DAYS.map((d) => d.slice(0, 3));

const parts = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month: MONTHS[month - 1], day, name: DAYS[weekday(date)] };
};

/** Friday 15 January */
export function longDate(date: string): string {
  const { name, day, month } = parts(date);
  return `${name} ${day} ${month}`;
}

/** Sun 28 Feb */
export function shortDate(date: string): string {
  const { name, day, month } = parts(date);
  return `${name.slice(0, 3)} ${day} ${month.slice(0, 3)}`;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** three, or 12 */
export const smallNumber = (n: number) => NUMBERS[n] ?? `${n}`;

/** 28 Feb */
export function dayAndMonth(date: string): string {
  const { day, month } = parts(date);
  return `${day} ${month.slice(0, 3)}`;
}

/** Fri 1 January 2027 */
export function fullDate(date: string): string {
  const { name, day, month, year } = parts(date);
  return `${name.slice(0, 3)} ${day} ${month} ${year}`;
}

/** January 2027, from 2027-01 */
export const monthName = (month: string) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

/** 1 page, 2 pages */
export const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;

/** Pages 86 to 92, or Page 86 */
export const pageRange = (d: { fromPage: number; toPage: number }) =>
  d.fromPage === d.toPage ? `Page ${d.fromPage}` : `Pages ${d.fromPage} to ${d.toPage}`;

/** 6–7, or 6 */
export const range = (low: number, high: number) => (low === high ? `${low}` : `${low}–${high}`);

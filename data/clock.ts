// The only place that asks the phone what time it is.
const two = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in the reader's local time. */
export const localDate = (now = new Date()) =>
  `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;

/** Local time with its offset, such as 2027-01-15T20:30:00+01:00, so the reader's own date is never lost. */
export function localTimestamp(now = new Date()): string {
  const offset = -now.getTimezoneOffset();
  const size = Math.abs(offset);
  return `${localDate(now)}T${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`
    + `${offset < 0 ? '-' : '+'}${two(Math.floor(size / 60))}:${two(size % 60)}`;
}

// Which reminders to send, when, and in what words. The phone part is in data/notify.ts.
import { closePast, describeToday, pastDays, type DaySummary, type PlanState, type TodaySummary } from './days';
import { isOneDayFromRank, onePerDate, streak, type Habit } from './habit';
import { addDays, chapterEnds, weekday, type Book } from './plan';
import { RANKS } from './ranks';
import { count } from './words';

/** iPhone keeps at most 64 waiting reminders. Two a day for 14 days is 28. */
export const DAYS_AHEAD = 14;
const EVENING_WAIT = 2 * 60;

/** Times are HH:MM. The same start and end means no quiet hours. */
export type ReminderSettings = { evening: boolean; quietStart: string; quietEnd: string };

/** The id is made from the date, so scheduling the same reminder again replaces it. */
export type Reminder = { id: string; date: string; time: string; title: string; body: string };
type Words = { title: string; body: string };

/** Two hours after the daily reminder, or null when that is already the next day. */
export function eveningTime(time: string): string | null {
  const [hours, minutes] = time.split(':').map(Number);
  const total = hours * 60 + minutes + EVENING_WAIT;
  const two = (n: number) => String(n).padStart(2, '0');
  return total < 24 * 60 ? `${two(Math.floor(total / 60))}:${two(total % 60)}` : null;
}

/** Quiet hours start just after `quietStart`, so 20:00 with quiet from 22:00 still gets its evening reminder. */
export function isQuiet(time: string, { quietStart, quietEnd }: ReminderSettings): boolean {
  if (quietStart === quietEnd) return false;
  return quietStart < quietEnd ? time > quietStart && time < quietEnd : time > quietStart || time < quietEnd;
}

const minutesAndPage = (day: DaySummary) => `About ${count(day.minutes, 'minute')}. Start at page ${day.fromPage}.`;

export const dailyWords = (day: DaySummary): Words =>
  ({ title: `Still on it? ${count(day.pages, 'page')} today`, body: minutesAndPage(day) });

function chapterWords(book: Book, day: DaySummary): Words | null {
  const ends = chapterEnds(book);
  const last = ends.findLastIndex((end) => end >= day.fromPage && end <= day.toPage);
  if (last === -1) return null;
  return {
    title: `You finish chapter ${last + 1} today`,
    body: `${count(ends[last] - day.fromPage + 1, 'page')} to the checkpoint.`,
  };
}

function mainWords(plan: PlanState, summary: TodaySummary, day: DaySummary, habit: Habit): Words {
  if (!plan.readToday && summary.missedInARow === 2) {
    return {
      title: 'You can still finish this',
      body: `Your plan is adjusted. ${count(day.pages, 'page')} today, same finish date.`,
    };
  }
  if (isOneDayFromRank(habit)) {
    return { title: `One more day to ${RANKS[habit.rank + 1].name}`, body: 'Meet today’s goal to get there.' };
  }
  return chapterWords(plan.book, day) ?? dailyWords(day);
}

function eveningWords(day: DaySummary, habit: Habit): Words {
  const days = streak(habit.days);
  return {
    title: `${count(day.pages, 'page')} left today`,
    body: days > 0 ? `Finish ${day.pages === 1 ? 'it' : 'them'} to keep your ${days}-day streak.` : minutesAndPage(day),
  };
}

/** The first reading weekday after the finish date. The reader hears about a passed date once, not every day. */
function dayAfterFinish({ finishDate, weekdays }: PlanState): string {
  let date = addDays(finishDate, 1);
  while (!weekdays[weekday(date)]) date = addDays(date, 1);
  return date;
}

/**
 * The reminders for the next 14 days, assuming the reader doesn't open the app again. Opening it, reading or
 * changing the plan makes a new list. So each day is described as it would be after missing the days before it.
 * Call closePast first. `now` is HH:MM.
 */
export function comingReminders(
  plan: PlanState, time: string | null, settings: ReminderSettings, today: string, now: string, minutesPerPage?: number,
  habit: Habit = { days: [], points: 0, rank: 0 },
): Reminder[] {
  if (time === null) return [];
  const later = settings.evening ? eveningTime(time) : null;
  const out: Reminder[] = [];

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = addDays(today, i);
    const add = (kind: 'daily' | 'evening', at: string, words: Words) => {
      if ((date > today || at > now) && !isQuiet(at, settings)) out.push({ id: `${date}-${kind}`, date, time: at, ...words });
    };
    const then: PlanState = { ...plan, readToday: date === today && plan.readToday, days: closePast(plan, date, habit) };
    const habitThen = { ...habit, days: onePerDate([...habit.days, ...pastDays(then.days)]) };
    const summary = describeToday(then, date, minutesPerPage);
    const day = summary.goalLeft;

    if (summary.kind === 'outOfDays' && date === dayAfterFinish(plan)) {
      add('daily', time, { title: `${count(summary.pagesLeft, 'page')} to go`, body: 'Pick a new date and carry on.' });
    } else if (day && summary.heavy) {
      // A big number would only put the reader off, so offer the way out instead, and only once that day.
      add('daily', time, { title: 'You can still finish this', body: 'Pick a lighter plan and carry on.' });
    } else if (day) {
      add('daily', time, mainWords(then, summary, day, habitThen));
      if (later) add('evening', later, eveningWords(day, habitThen));
    }
  }
  return out;
}

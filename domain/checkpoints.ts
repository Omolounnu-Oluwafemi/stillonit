// Where the chapters end, and what one session earns on the way there.
import { dayOn, goalNow, pagesIn, wholePages, type PlanState } from './days';
import { sessionPoints, type PointEvent } from './habit';
import { chapterEnds } from './plan';

/** `date` is the day the plan reaches the end of the chapter, or null when it is finished or has no day yet. */
export type Checkpoint = { title: string; finished: boolean; date: string | null };

export const checkpoints = (plan: PlanState): Checkpoint[] =>
  chapterEnds(plan.book).map((end, i) => {
    const finished = end <= plan.pageReached;
    const day = plan.days.find((d) => d.status === 'coming' && d.fromPage <= end && end <= d.toPage);
    return { title: plan.book.chapters[i].title, finished, date: finished ? null : day?.date ?? null };
  });

/** The part of a long list worth showing first: the last two finished chapters and the ones after them. */
export function nearCheckpoints(all: Checkpoint[], most = 6): Checkpoint[] {
  const open = all.findIndex((c) => !c.finished);
  const from = Math.min(open === -1 ? all.length : Math.max(0, open - 2), Math.max(0, all.length - most));
  return all.slice(from, from + most);
}

/**
 * What a session earns on a date. `firstPageToday` is where that day's reading began.
 * On a day without a goal, page points are limited by the pages a day the plan needed that morning.
 */
export function pointsEarned(
  plan: PlanState, session: { fromPage: number; toPage: number }, firstPageToday: number, date: string,
): PointEvent[] {
  const day = dayOn(plan, date);
  const needed = goalNow({ ...plan, pageReached: firstPageToday - 1 }, date);
  return sessionPoints({
    pages: pagesIn(session),
    pagesBefore: session.fromPage - firstPageToday,
    goal: day ? pagesIn(day) : wholePages(Number.isFinite(needed) ? needed : plan.originalDailyGoal),
    metGoal: day !== undefined && session.fromPage <= day.toPage && session.toPage >= day.toPage,
    chapters: chapterEnds(plan.book).filter((end) => end >= session.fromPage && end <= session.toPage).length,
  });
}

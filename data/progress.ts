import { checkpoints, type Checkpoint } from '../domain/checkpoints';
import { weeksKept } from '../domain/habit';
import { inTurn, type Db } from './db';
import { currentHabit, habitNow, type HabitNow } from './habit';
import { latestPlan, openPlan } from './plans';

export type Note = { id: string; text: string; page: number; bookTitle: string };
export type Progress = {
  habit: HabitNow;
  /** The chapters of the book being read, or of the last one finished. */
  checkpoints: Checkpoint[];
  /** From every book, newest first. */
  notes: Note[];
};

export function getProgress(db: Db, today: string): Promise<Progress> {
  return inTurn(db, async () => {
    const row = await latestPlan(db);
    // Open the plan first, because that can close days and use freezes.
    const plan = row && (await openPlan(db, row, today));
    const notes = await db.getAllAsync<Note>(
      `SELECT s.id, s.note AS text, s.to_page AS page, b.title AS bookTitle
       FROM sessions s JOIN plans p ON p.id = s.plan_id JOIN books b ON b.id = p.book_id
       WHERE s.note IS NOT NULL ORDER BY julianday(s.ended_at) DESC, s.rowid DESC`, []);
    return { habit: await habitNow(db, today), checkpoints: plan ? checkpoints(plan.state) : [], notes };
  });
}

/** What the big screen for a new rank says, or null when there is nothing new. */
export function getNewRank(db: Db, today: string): Promise<{ rank: number; kept: number; weeks: number } | null> {
  return inTurn(db, async () => {
    const { newRank, kept } = await habitNow(db, today);
    return newRank === null ? null : { rank: newRank, kept, weeks: weeksKept((await currentHabit(db, today)).days) };
  });
}

/** The reader has seen their new rank, so it isn't shown again. */
export const markRankSeen = (db: Db): Promise<void> =>
  inTurn(db, async () => { await db.runAsync('UPDATE rank_events SET celebrated = 1', []); });

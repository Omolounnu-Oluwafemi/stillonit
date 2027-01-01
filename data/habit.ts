// Saved points and ranks. Except for getSessionPoints, these run inside a task that is already in turn.
import { randomUUID } from 'expo-crypto';
import { describeHabit, onePerDate, rankAfterUndo, statuses, type Habit, type HabitSummary, type PastDay, type PointEvent } from '../domain/habit';
import { nextRankIndex, RANKS } from '../domain/ranks';
import { inTurn, type Db } from './db';
import { loadSettings } from './settings';

/** `newRank` is a rank the reader hasn't been told about yet, or null. */
export type HabitNow = HabitSummary & { newRank: number | null };

const rankIndex = (name: string) => RANKS.findIndex((r) => r.name === name);

/** Everything earned so far, across all books. */
export async function loadHabit(db: Db): Promise<Habit> {
  const days = await db.getAllAsync<PastDay>(`SELECT date, status FROM plan_days WHERE status != 'coming'`, []);
  const total = await db.getFirstAsync<{ points: number }>('SELECT COALESCE(SUM(points), 0) AS points FROM point_events', []);
  const ranks = await db.getAllAsync<{ rank: string }>('SELECT rank FROM rank_events', []);
  return { days: onePerDate(days), points: total?.points ?? 0, rank: Math.max(0, ...ranks.map((r) => rankIndex(r.rank))) };
}

/** The same, after saving any new rank the kept days have earned. */
export async function currentHabit(db: Db, today: string): Promise<Habit> {
  const habit = await loadHabit(db);
  const rank = nextRankIndex(habit.rank, statuses(habit.days));
  if (rank === habit.rank) return habit;
  const { celebrate } = await loadSettings(db);
  for (const { name } of RANKS.slice(habit.rank + 1, rank + 1)) {
    await db.runAsync('INSERT INTO rank_events (id, rank, reached_on, celebrated) VALUES (?, ?, ?, ?)',
      [randomUUID(), name, today, celebrate ? 0 : 1]);
  }
  return { ...habit, rank };
}

export async function habitNow(db: Db, today: string): Promise<HabitNow> {
  const habit = await currentHabit(db, today);
  const waiting = await db.getAllAsync<{ rank: string }>('SELECT rank FROM rank_events WHERE celebrated = 0', []);
  return {
    ...describeHabit(habit, today),
    newRank: waiting.length > 0 ? Math.max(...waiting.map((r) => rankIndex(r.rank))) : null,
  };
}

/** Replaces what the session had earned, because a session can grow. */
export async function savePoints(db: Db, sessionId: string, events: PointEvent[], createdAt: string): Promise<void> {
  await db.runAsync('DELETE FROM point_events WHERE session_id = ?', [sessionId]);
  for (const { reason, points } of events) {
    await db.runAsync('INSERT INTO point_events (id, session_id, reason, points, created_at) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), sessionId, reason, points, createdAt]);
  }
}

/** After undoing a page: a rank that only that mistake earned today goes too, so it can be earned for real. */
export async function takeBackRanks(db: Db, today: string): Promise<void> {
  const events = await db.getAllAsync<{ rank: string; reachedOn: string }>('SELECT rank, reached_on AS reachedOn FROM rank_events', []);
  const before = Math.max(0, ...events.filter((e) => e.reachedOn < today).map((e) => rankIndex(e.rank)));
  const rank = rankAfterUndo(before, (await loadHabit(db)).days);
  for (const e of events) {
    if (e.reachedOn === today && rankIndex(e.rank) > rank) await db.runAsync('DELETE FROM rank_events WHERE rank = ?', [e.rank]);
  }
}

/** What one session earned in total. */
export const getSessionPoints = (db: Db, sessionId: string): Promise<number> =>
  inTurn(db, async () => {
    const row = await db.getFirstAsync<{ points: number }>(
      'SELECT COALESCE(SUM(points), 0) AS points FROM point_events WHERE session_id = ?', [sessionId]);
    return row?.points ?? 0;
  });

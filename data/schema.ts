import { inTurn, type Db } from './db';

// Table and field names come from "Data" in docs/PRD.md.
// Dates are YYYY-MM-DD. weekdays is seven 1s and 0s, Monday first. user_id stays empty until accounts exist.
// Never edit a migration that has shipped. Add a new one to the end.
const migrations = [
  `
  CREATE TABLE books (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT,
    title TEXT NOT NULL,
    author TEXT,
    page_count INTEGER NOT NULL,
    first_page INTEGER NOT NULL,
    last_page INTEGER NOT NULL,
    file_path TEXT,
    status TEXT NOT NULL CHECK (status IN ('new', 'reading', 'finished'))
  );
  CREATE TABLE chapters (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    start_page INTEGER NOT NULL,
    end_page INTEGER NOT NULL
  );
  CREATE INDEX chapters_book ON chapters (book_id, start_page);
  CREATE TABLE plans (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    finish_date TEXT NOT NULL,
    weekdays TEXT NOT NULL,
    reminder_time TEXT,
    original_daily_goal REAL NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'finished'))
  );
  CREATE TABLE plan_days (
    id TEXT PRIMARY KEY NOT NULL,
    plan_id TEXT NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    from_page INTEGER NOT NULL,
    to_page INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('coming', 'done', 'missed', 'frozen')),
    UNIQUE (plan_id, date)
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    plan_id TEXT NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
    started_at TEXT,
    ended_at TEXT NOT NULL,
    from_page INTEGER NOT NULL,
    to_page INTEGER NOT NULL,
    note TEXT
  );
  CREATE INDEX sessions_plan ON sessions (plan_id);
  `,
  // Remembers "Keep my date", so the app doesn't ask again every day.
  'ALTER TABLE plans ADD COLUMN accepted_daily_goal REAL;',
  // The reader's own settings. One row, made here. Accounts fill in user_id later.
  `
  CREATE TABLE profiles (
    user_id TEXT,
    evening_reminder INTEGER NOT NULL DEFAULT 1 CHECK (evening_reminder IN (0, 1)),
    quiet_start TEXT NOT NULL DEFAULT '22:00',
    quiet_end TEXT NOT NULL DEFAULT '07:00'
  );
  INSERT INTO profiles DEFAULT VALUES;
  `,
  // How much bigger the reader wants this book's pages. Margins differ between books.
  'ALTER TABLE books ADD COLUMN text_zoom REAL NOT NULL DEFAULT 1;',
  // Points and ranks. `celebrated` is 1 once the reader has seen the big screen for that rank.
  // The sessions already on the phone get their points here, by the same rules as in domain/checkpoints.ts.
  // Ranks need no such step: the app works them out from the kept days.
  `
  CREATE TABLE point_events (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT,
    session_id TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('pages', 'goal', 'chapter')),
    points INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (session_id, reason)
  );
  CREATE TABLE rank_events (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT,
    rank TEXT NOT NULL UNIQUE,
    reached_on TEXT NOT NULL,
    celebrated INTEGER NOT NULL DEFAULT 0 CHECK (celebrated IN (0, 1))
  );
  ALTER TABLE profiles ADD COLUMN celebrate_ranks INTEGER NOT NULL DEFAULT 1 CHECK (celebrate_ranks IN (0, 1));

  INSERT INTO point_events (id, session_id, reason, points, created_at)
  WITH read AS (
    SELECT s.id, s.from_page, s.to_page, s.ended_at, p.book_id, d.status, d.to_page AS goal_page,
      COALESCE(d.to_page - d.from_page + 1, MAX(1, CAST(ROUND(p.original_daily_goal) AS INTEGER))) AS goal,
      s.from_page - MIN(s.from_page) OVER (PARTITION BY s.plan_id, substr(s.ended_at, 1, 10)) AS before
    FROM sessions s JOIN plans p ON p.id = s.plan_id
    LEFT JOIN plan_days d ON d.plan_id = s.plan_id AND d.date = substr(s.ended_at, 1, 10)
  ), earned AS (
    SELECT id, ended_at, 'pages' AS reason,
      MIN(before + to_page - from_page + 1, 2 * goal) - MIN(before, 2 * goal) AS points FROM read
    UNION ALL
    SELECT id, ended_at, 'goal', 10 FROM read WHERE from_page <= goal_page AND to_page >= goal_page
    UNION ALL
    SELECT id, ended_at, 'chapter', 25 * (
      SELECT COUNT(*) FROM chapters c WHERE c.book_id = read.book_id AND c.end_page BETWEEN read.from_page AND read.to_page
    ) FROM read
  )
  SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-a'
      || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
    id, reason, points, ended_at
  FROM earned WHERE points > 0;
  `,
];

/** Bring the database up to date. Safe to call every time the app opens. */
export async function migrate(db: Db): Promise<void> {
  // These two can't be set inside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');
  await inTurn(db, async () => {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    const version = row?.user_version ?? 0;
    for (const sql of migrations.slice(version)) await db.execAsync(sql);
    if (version < migrations.length) await db.execAsync(`PRAGMA user_version = ${migrations.length}`);
  });
}

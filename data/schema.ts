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

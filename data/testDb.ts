/// <reference types="node" />
// A real SQLite database in memory, for tests only. The app uses expo-sqlite.
import { DatabaseSync } from 'node:sqlite';
import type { Db } from './db';

export function openTestDb(): Db {
  const sqlite = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, params) => sqlite.prepare(sql).run(...params),
    getFirstAsync: async <T>(sql: string, params: (string | number | null)[]) =>
      (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, params: (string | number | null)[]) => sqlite.prepare(sql).all(...params) as T[],
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

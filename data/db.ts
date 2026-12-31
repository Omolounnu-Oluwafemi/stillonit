// The few database calls the app uses. expo-sqlite's SQLiteDatabase fits this, and so does the test database.
export type Value = string | number | null;

export type Db = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: Value[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params: Value[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: Value[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

const queues = new WeakMap<Db, Promise<unknown>>();

/**
 * Run a task in a transaction, after any task already waiting. Everything in data/ goes through here,
 * because expo-sqlite would otherwise mix queries from two tasks into one transaction.
 * Never call it from inside another task.
 */
export function inTurn<T>(db: Db, task: () => Promise<T>): Promise<T> {
  const run = async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    return result;
  };
  const turn = (queues.get(db) ?? Promise.resolve()).then(run, run);
  queues.set(db, turn.catch(() => undefined));
  return turn;
}

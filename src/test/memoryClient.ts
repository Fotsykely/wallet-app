// Stands in for `@/db/client` in screen tests: same schema, SQLite in memory.
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import * as schema from '@/db/schema';

export const sqlite = new Database(':memory:');
export const db = drizzle(sqlite, { schema });
export const listeners = new Set<() => void>();

// better-sqlite3 has no change notifications. Every write goes through a transaction, so
// announcing the end of each one is equivalent.
const transaction = db.transaction.bind(db);
db.transaction = ((...args: Parameters<typeof transaction>) => {
  const result = transaction(...args);
  listeners.forEach((listener) => listener());
  return result;
}) as typeof db.transaction;

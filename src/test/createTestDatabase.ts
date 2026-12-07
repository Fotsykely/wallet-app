import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

import * as schema from '@/db/schema';

/** An in-memory SQLite database built from the very migrations the app ships. */
export function createTestDatabase() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  // Relative to the project root, where Jest runs.
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  return { db, sqlite };
}

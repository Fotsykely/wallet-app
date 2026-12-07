import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/** Satisfied by expo-sqlite in the app and by better-sqlite3 in the tests. */
export type AppDatabase = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

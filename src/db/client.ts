import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

// The change listener is what makes live queries refresh the screens.
const sqlite = openDatabaseSync('wallet.db', { enableChangeListener: true });

// SQLite ignores foreign keys unless asked, on every connection.
sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const db = drizzle(sqlite, { schema });

import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { db } from './client';
import type { AppDatabase } from './types';

/**
 * A value computed from the database, refreshed after every change. Unlike Drizzle's live query,
 * it can read several tables. `read` must be a stable (module level) function.
 */
export function useDatabaseValue<T>(read: (database: AppDatabase) => T): T {
  const [value, setValue] = useState(() => read(db));

  useEffect(() => {
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    // One operation changes several rows: read once, after all of them.
    const listener = addDatabaseChangeListener(() => {
      scheduled ??= setTimeout(() => {
        scheduled = undefined;
        setValue(read(db));
      }, 0);
    });
    return () => {
      clearTimeout(scheduled);
      listener.remove();
    };
  }, [read]);

  return value;
}

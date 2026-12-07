import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { db } from './client';
import type { AppDatabase } from './types';

/**
 * A value computed from the database, refreshed after every change. Unlike Drizzle's live query,
 * it can read several tables. `read` must keep its identity until its parameters change
 * (a module level function, or `useCallback`).
 */
export function useDatabaseValue<T>(read: (database: AppDatabase) => T): T {
  const [snapshot, setSnapshot] = useState(() => ({ read, value: read(db) }));

  // A new question (another period, another filter) is answered before anything is shown.
  if (snapshot.read !== read) setSnapshot({ read, value: read(db) });

  useEffect(() => {
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    // One operation changes several rows: read once, after all of them.
    const listener = addDatabaseChangeListener(() => {
      scheduled ??= setTimeout(() => {
        scheduled = undefined;
        setSnapshot({ read, value: read(db) });
      }, 0);
    });
    return () => {
      clearTimeout(scheduled);
      listener.remove();
    };
  }, [read]);

  return snapshot.value;
}

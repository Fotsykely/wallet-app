import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import migrations from './migrations/migrations';
import { seedDatabase } from './seed';

export type DatabaseStatus = 'loading' | 'ready' | 'error';

async function prepareDatabase(): Promise<void> {
  await migrate(db, migrations);
  seedDatabase(db);
}

/** Applies pending migrations and the starter data before any screen reads the database. */
export function useDatabaseSetup(): DatabaseStatus {
  const [status, setStatus] = useState<DatabaseStatus>('loading');

  useEffect(() => {
    prepareDatabase().then(
      () => setStatus('ready'),
      (error: unknown) => {
        console.error('Database setup failed', error);
        setStatus('error');
      },
    );
  }, []);

  return status;
}

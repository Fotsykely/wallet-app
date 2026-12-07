import type { AppDatabase } from '@/db/types';

/** What a use case needs from the outside. Tests provide their own clock and ids. */
export type ServiceContext = {
  db: AppDatabase;
  now: () => number;
  createId: () => string;
};

/**
 * Runs a use case in one SQLite transaction: if a rule refuses it (or anything fails),
 * nothing is written.
 */
export function atomically<T>(
  context: ServiceContext,
  work: (inTransaction: ServiceContext) => T,
): T {
  return context.db.transaction((tx) => work({ ...context, db: tx }));
}

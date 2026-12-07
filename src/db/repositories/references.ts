import { and, asc, eq, isNull } from 'drizzle-orm';

import { accounts, categories, envelopes } from '../schema';
import type { AppDatabase } from '../types';

export const isActiveEnvelope = and(isNull(envelopes.deletedAt), eq(envelopes.archived, false));

/** In the user's order, "À répartir" last. */
export function listActiveEnvelopes(db: AppDatabase) {
  return db
    .select()
    .from(envelopes)
    .where(isActiveEnvelope)
    .orderBy(asc(envelopes.isSystem), asc(envelopes.sortOrder), asc(envelopes.name))
    .all();
}

export function listActiveAccounts(db: AppDatabase) {
  return db
    .select()
    .from(accounts)
    .where(and(isNull(accounts.deletedAt), eq(accounts.archived, false)))
    .orderBy(asc(accounts.createdAt), asc(accounts.name))
    .all();
}

export function listCategories(db: AppDatabase) {
  return db
    .select()
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.name))
    .all();
}

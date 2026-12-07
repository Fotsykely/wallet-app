import { isNull } from 'drizzle-orm';

import { readSettings } from '@/db/repositories/settings';
import { accounts, categories, envelopes } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import { getBalances } from './balances';

export function readDiagnostics(db: AppDatabase) {
  const { total, invariantGap } = getBalances(db);
  return {
    accountCount: db.select().from(accounts).where(isNull(accounts.deletedAt)).all().length,
    envelopeCount: db.select().from(envelopes).where(isNull(envelopes.deletedAt)).all().length,
    categoryCount: db.select().from(categories).where(isNull(categories.deletedAt)).all().length,
    currency: readSettings(db).currency,
    totalBalance: total,
    invariantGap,
  };
}

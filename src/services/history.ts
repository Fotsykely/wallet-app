import {
  listActiveAccounts,
  listActiveEnvelopes,
  listCategories,
} from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import {
  readTotals,
  readTransactions,
  type TransactionFilter,
} from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { groupByDay } from '@/domain/history';
import { periodBounds, resolvePeriod, type PeriodSelection } from '@/domain/periods';

export type HistoryFilters = Omit<TransactionFilter, 'from' | 'to'>;

/** The totals cover every matching transaction; the list is cut to `limit` lines. */
export function getHistory(
  db: AppDatabase,
  selection: PeriodSelection,
  filters: HistoryFilters,
  limit: number,
) {
  const settings = readSettings(db);
  const period = resolvePeriod(selection, settings);
  const filter = { ...filters, ...periodBounds(period) };
  // One extra line tells whether there is more to load.
  const lines = readTransactions(db, filter, limit + 1);

  return {
    currency: settings.currency,
    calendar: settings,
    period,
    ...readTotals(db, filter),
    days: groupByDay(lines.slice(0, limit)),
    hasMore: lines.length > limit,
  };
}

export function getFilterChoices(db: AppDatabase) {
  return {
    envelopes: listActiveEnvelopes(db),
    accounts: listActiveAccounts(db),
    categories: listCategories(db),
  };
}

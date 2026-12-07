import { readPendingPlanned } from '@/db/repositories/planned';
import { readSettings } from '@/db/repositories/settings';
import { readTotals, readTransactions } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { periodBounds, periodContaining, shiftPeriod, type LocalDate } from '@/domain/periods';

import { getBalances } from './balances';
import { getBudgetOverview } from './budget';

/**
 * Balances are always today's. `monthOffset` (0 = current budget month) only picks the month
 * whose income and spending are summed up.
 */
export function getHomeOverview(db: AppDatabase, today: LocalDate, monthOffset: number) {
  const settings = readSettings(db);
  const month = shiftPeriod(periodContaining('month', today, settings), monthOffset, settings);

  const planned = readPendingPlanned(db);
  // Computed once: adding up years of history is the costly part.
  const balances = getBalances(db);

  return {
    ...getBudgetOverview(db, today, balances),
    month,
    ...readTotals(db, periodBounds(month)),
    /** To confirm today (or late), and the one coming after. */
    duePlanned: planned.filter((item) => item.dueDate <= today),
    nextPlanned: planned.find((item) => item.dueDate > today),
    /** Nothing recorded yet: the screen explains how to start. */
    isNewUser: balances.total === 0 && readTransactions(db, {}, 1).length === 0,
  };
}

export type HomeOverview = ReturnType<typeof getHomeOverview>;

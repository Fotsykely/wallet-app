import { readNextPlannedExpense } from '@/db/repositories/planned';
import { listActiveEnvelopes } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { readSpentByEnvelope, readTotals, readTransactions } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { envelopeUsage } from '@/domain/balances';
import { periodBounds, periodContaining, shiftPeriod, type LocalDate } from '@/domain/periods';

import { getBalances } from './balances';

/**
 * Balances are always today's. `monthOffset` (0 = current budget month) only picks the month
 * whose income and spending are summed up.
 */
export function getHomeOverview(db: AppDatabase, today: LocalDate, monthOffset: number) {
  const settings = readSettings(db);
  const currentMonth = periodContaining('month', today, settings);
  const month = shiftPeriod(currentMonth, monthOffset, settings);
  const balances = getBalances(db);
  const spent = readSpentByEnvelope(db, periodBounds(currentMonth));

  return {
    currency: settings.currency,
    alertThresholdPercent: settings.alertThresholdPercent,
    availableToSpend: balances.availableToSpend,
    unallocated: balances.unallocated,
    month,
    ...readTotals(db, periodBounds(month)),
    envelopes: listActiveEnvelopes(db)
      .filter((envelope) => !envelope.isSystem)
      .map(({ id, name, icon, color, isLocked }) => {
        const remaining = balances.envelopes[id];
        const usage = envelopeUsage(spent.get(id) ?? 0, remaining);
        return { id, name, icon, color, isLocked, remaining, usage };
      }),
    nextPlanned: readNextPlannedExpense(db),
    /** Nothing recorded yet: the screen explains how to start. */
    isNewUser: balances.total === 0 && readTransactions(db, {}, 1).length === 0,
  };
}

export type HomeOverview = ReturnType<typeof getHomeOverview>;

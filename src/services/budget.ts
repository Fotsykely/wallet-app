import { listActiveEnvelopes } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { readSpentByEnvelope } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { envelopeUsage } from '@/domain/balances';
import { periodBounds, periodContaining, startOfLocalDay, type LocalDate } from '@/domain/periods';

import { getBalances } from './balances';
import { previewMonthlyFill } from './envelopes';
import { getRolloverProposal } from './rollover';

/** Every envelope of the user, with what is left and what was spent this budget month. */
export function getEnvelopeSummaries(
  db: AppDatabase,
  today: LocalDate,
  balances = getBalances(db),
) {
  const month = periodContaining('month', today, readSettings(db));
  const spent = readSpentByEnvelope(db, periodBounds(month));

  return listActiveEnvelopes(db)
    .filter((envelope) => !envelope.isSystem)
    .map(({ id, name, icon, color, isLocked, monthlyTarget, notifyThreshold }) => {
      const remaining = balances.envelopes[id];
      const spentThisMonth = spent.get(id) ?? 0;
      return {
        id,
        name,
        icon,
        color,
        isLocked,
        monthlyTarget,
        notifyThreshold,
        remaining,
        spent: spentThisMonth,
        usage: envelopeUsage(spentThisMonth, remaining),
      };
    });
}

/** Where every envelope stands today, and what the screens can offer to do about it. */
export function getBudgetOverview(db: AppDatabase, today: LocalDate, balances = getBalances(db)) {
  const settings = readSettings(db);

  return {
    currency: settings.currency,
    alertThresholdPercent: settings.alertThresholdPercent,
    availableToSpend: balances.availableToSpend,
    unallocated: balances.unallocated,
    envelopes: getEnvelopeSummaries(db, today, balances),
    fill: previewMonthlyFill(db, startOfLocalDay(today), balances),
    rollover: getRolloverProposal(db, today, balances),
  };
}

export type BudgetOverview = ReturnType<typeof getBudgetOverview>;
export type EnvelopeSummary = BudgetOverview['envelopes'][number];

/** One envelope and its balance, to edit it. Undefined if it is gone, archived or the app's own. */
export function getEnvelope(db: AppDatabase, id: string) {
  const envelope = listActiveEnvelopes(db).find((candidate) => candidate.id === id);
  if (!envelope || envelope.isSystem) return undefined;
  return { ...envelope, balance: getBalances(db).envelopes[id] };
}

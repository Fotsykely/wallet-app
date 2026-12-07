import { readNetAllocations } from '@/db/repositories/balanceTotals';
import { listActiveEnvelopes } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { readSpentByEnvelope } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import type { Balances } from '@/domain/balances';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { periodBounds, periodContaining, type LocalDate } from '@/domain/periods';
import { rolloverAmount } from '@/domain/rules';

import { getBalances } from './balances';
import { atomically, type ServiceContext } from './context';
import { insertAllocation } from './records';
import { writeSetting } from './settings';

/**
 * At the start of a budget month, the leftovers of envelopes that do not carry over. Null once
 * the month has been dealt with, or when there is nothing to give back.
 */
export function getRolloverProposal(db: AppDatabase, today: LocalDate, known?: Balances) {
  const settings = readSettings(db);
  const monthStart = periodContaining('month', today, settings).start;
  if (settings.lastRolloverMonth === monthStart) return null;

  const candidates = listActiveEnvelopes(db).filter(
    (envelope) => !envelope.isSystem && !envelope.isLocked && !envelope.rollover,
  );
  if (candidates.length === 0) return null;

  const since = {
    from: periodBounds({ kind: 'day', start: monthStart, end: monthStart }).from,
    to: Number.MAX_SAFE_INTEGER,
  };
  const allocated = readNetAllocations(db, since);
  const spent = readSpentByEnvelope(db, since);
  const balances = (known ?? getBalances(db)).envelopes;

  const items = candidates
    .map(({ id, name }) => ({
      id,
      name,
      amount: rolloverAmount(balances[id], allocated.get(id) ?? 0, spent.get(id) ?? 0),
    }))
    .filter((item) => item.amount > 0);

  if (items.length === 0) return null;
  return { monthStart, items, total: items.reduce((sum, item) => sum + item.amount, 0) };
}

/** The answer to the proposal: give the leftovers back, or keep them. Asked once a month. */
export function closeRollover(
  context: ServiceContext,
  today: LocalDate,
  { returnMoney }: { returnMoney: boolean },
): void {
  atomically(context, (tx) => {
    const proposal = getRolloverProposal(tx.db, today);
    if (!proposal) return;
    if (returnMoney) {
      for (const { id, amount } of proposal.items) {
        insertAllocation(tx, {
          fromEnvelopeId: id,
          toEnvelopeId: UNALLOCATED_ENVELOPE_ID,
          amount,
        });
      }
    }
    writeSetting(tx, 'last_rollover_month', proposal.monthStart);
  });
}

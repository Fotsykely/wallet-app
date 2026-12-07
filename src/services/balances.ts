import { readAccountTotals, readEnvelopeTotals } from '@/db/repositories/balanceTotals';
import type { AppDatabase } from '@/db/types';
import { computeBalances, type Balances } from '@/domain/balances';
import type { EnvelopeState } from '@/domain/rules';

import { listActiveEnvelopes } from './records';

export function getBalances(db: AppDatabase): Balances {
  return computeBalances(readAccountTotals(db), readEnvelopeTotals(db));
}

/** Active envelopes with their balance, as the rules need them. */
export function getEnvelopeStates(db: AppDatabase): EnvelopeState[] {
  const balances = getBalances(db).envelopes;
  return listActiveEnvelopes(db).map(({ id, isLocked, isSystem }) => ({
    id,
    isLocked,
    isSystem,
    balance: balances[id],
  }));
}

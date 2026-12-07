import { eq } from 'drizzle-orm';

import { envelopes } from '@/db/schema';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';

import { getBalances } from './balances';
import type { ServiceContext } from './context';
import { insertAllocation } from './records';

/**
 * An archived envelope is hidden, so it must not hold money. Deleting or editing an old expense
 * can give it some back: that goes to "À répartir". Must run inside a transaction.
 */
export function settleArchivedEnvelopes(context: ServiceContext): void {
  const archived = context.db
    .select({ id: envelopes.id })
    .from(envelopes)
    .where(eq(envelopes.archived, true))
    .all();
  if (archived.length === 0) return;

  const balances = getBalances(context.db).envelopes;
  for (const { id } of archived) {
    const balance = balances[id] ?? 0;
    if (balance === 0) continue;
    insertAllocation(context, {
      fromEnvelopeId: balance > 0 ? id : UNALLOCATED_ENVELOPE_ID,
      toEnvelopeId: balance > 0 ? UNALLOCATED_ENVELOPE_ID : id,
      amount: Math.abs(balance),
    });
  }
}

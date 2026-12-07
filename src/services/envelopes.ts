import { and, asc, eq, gt, isNull } from 'drizzle-orm';

import { readNetAllocations } from '@/db/repositories/balanceTotals';
import { readSettings } from '@/db/repositories/settings';
import { auditLog, envelopes } from '@/db/schema';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { periodBounds, periodContaining, toLocalDate } from '@/domain/periods';
import { assertAmount, planMonthlyFill, RuleError, shortfallFor } from '@/domain/rules';

import { getBalances } from './balances';
import { atomically, type ServiceContext } from './context';
import { insertAllocation, requireEnvelope } from './records';

export type MoveMoneyInput = {
  fromEnvelopeId: string;
  toEnvelopeId: string;
  amount: number;
  note?: string;
  /** R3: the user confirmed and authenticated to take money out of a locked envelope. */
  unlockConfirmed?: boolean;
};

/** Moves money between envelopes ("allocating" when it comes from "À répartir"). */
export function moveMoney(context: ServiceContext, input: MoveMoneyInput): void {
  const { unlockConfirmed = false, ...allocation } = input;
  const { fromEnvelopeId, toEnvelopeId, amount } = allocation;

  atomically(context, (tx) => {
    assertAmount(amount);
    if (fromEnvelopeId === toEnvelopeId) throw new RuleError({ code: 'same_envelope' });
    const source = requireEnvelope(tx.db, fromEnvelopeId);
    requireEnvelope(tx.db, toEnvelopeId);
    if (source.isLocked && !unlockConfirmed) {
      throw new RuleError({ code: 'envelope_locked', envelopeId: source.id });
    }

    // Never more than what is there, even in soft mode.
    const balance = getBalances(tx.db).envelopes[source.id];
    const shortfall = shortfallFor(amount, balance);
    if (shortfall > 0) {
      throw new RuleError({
        code: 'insufficient_funds',
        envelopeId: source.id,
        available: Math.max(0, balance),
        shortfall,
        coverSourceIds: [],
      });
    }

    insertAllocation(tx, allocation);

    // The envelope stays locked: the unlock covers this operation only, and leaves a trace.
    if (source.isLocked) {
      const timestamp = tx.now();
      tx.db
        .insert(auditLog)
        .values({
          id: tx.createId(),
          action: 'unlock_envelope',
          entityId: source.id,
          details: JSON.stringify({ amount, toEnvelopeId }),
          occurredAt: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    }
  });
}

/** Distributes "À répartir" according to the monthly targets. Returns what was allocated. */
export function fillFromMonthlyTargets(context: ServiceContext): number {
  return atomically(context, (tx) => {
    const month = periodContaining('month', toLocalDate(tx.now()), readSettings(tx.db));
    const allocated = readNetAllocations(tx.db, periodBounds(month));

    const candidates = tx.db
      .select({ id: envelopes.id, monthlyTarget: envelopes.monthlyTarget })
      .from(envelopes)
      .where(
        and(
          isNull(envelopes.deletedAt),
          eq(envelopes.archived, false),
          eq(envelopes.isSystem, false),
          gt(envelopes.monthlyTarget, 0),
        ),
      )
      .orderBy(asc(envelopes.sortOrder))
      .all()
      .map((envelope) => ({ ...envelope, allocatedThisPeriod: allocated.get(envelope.id) ?? 0 }));

    const shares = planMonthlyFill(getBalances(tx.db).unallocated, candidates);
    for (const share of shares) {
      insertAllocation(tx, {
        fromEnvelopeId: UNALLOCATED_ENVELOPE_ID,
        toEnvelopeId: share.envelopeId,
        amount: share.amount,
      });
    }
    return shares.reduce((total, share) => total + share.amount, 0);
  });
}

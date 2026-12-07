import { and, eq, isNull } from 'drizzle-orm';

import { plannedExpenses } from '@/db/schema';
import type { LocalDate } from '@/domain/periods';
import { assertAmount, RuleError, shortfallFor } from '@/domain/rules';

import { getBalances } from './balances';
import { atomically, type ServiceContext } from './context';
import { requireAccount, requireEnvelope } from './records';
import { writeExpense } from './transactions';

function requirePending({ db }: ServiceContext, id: string) {
  const row = db
    .select()
    .from(plannedExpenses)
    .where(and(eq(plannedExpenses.id, id), isNull(plannedExpenses.deletedAt)))
    .get();
  if (!row) throw new RuleError({ code: 'unknown_record', id });
  if (row.status !== 'pending') throw new RuleError({ code: 'not_pending', id });
  return row;
}

function updatePlanned(
  { db, now }: ServiceContext,
  id: string,
  changes: Partial<typeof plannedExpenses.$inferInsert>,
): void {
  db.update(plannedExpenses)
    .set({ ...changes, updatedAt: now() })
    .where(eq(plannedExpenses.id, id))
    .run();
}

/**
 * R6: reserves the amount at once. A lack of money does not block the plan, it is reported through
 * `shortfall` so that the user is warned straight away.
 */
export function createPlannedExpense(
  context: ServiceContext,
  input: { amount: number; envelopeId: string; dueDate: LocalDate; note?: string },
) {
  return atomically(context, (tx) => {
    assertAmount(input.amount);
    const envelope = requireEnvelope(tx.db, input.envelopeId);
    if (envelope.isLocked) {
      throw new RuleError({ code: 'envelope_locked', envelopeId: envelope.id });
    }
    const shortfall = shortfallFor(input.amount, getBalances(tx.db).envelopes[envelope.id]);

    const id = tx.createId();
    const timestamp = tx.now();
    tx.db
      .insert(plannedExpenses)
      .values({ ...input, id, createdAt: timestamp, updatedAt: timestamp })
      .run();
    return { id, shortfall };
  });
}

/** R7: the reservation becomes a real expense, possibly of a different amount. */
export function confirmPlannedExpense(
  context: ServiceContext,
  id: string,
  input: {
    accountId: string;
    amount?: number;
    occurredAt?: number;
    coverFromEnvelopeId?: string;
  },
) {
  return atomically(context, (tx) => {
    const planned = requirePending(tx, id);
    requireAccount(tx.db, input.accountId);
    // Release the reservation first, so that its money pays for the expense. A refusal below
    // rolls this back.
    updatePlanned(tx, id, { status: 'done', accountId: input.accountId });

    return writeExpense(tx, tx.createId(), {
      ...input,
      amount: input.amount ?? planned.amount,
      envelopeId: planned.envelopeId,
      note: planned.note,
      plannedId: id,
    });
  });
}

export function postponePlannedExpense(
  context: ServiceContext,
  id: string,
  dueDate: LocalDate,
): void {
  atomically(context, (tx) => {
    requirePending(tx, id);
    updatePlanned(tx, id, { dueDate });
  });
}

/** R7: the money goes back to the envelope. */
export function cancelPlannedExpense(context: ServiceContext, id: string): void {
  atomically(context, (tx) => {
    requirePending(tx, id);
    updatePlanned(tx, id, { status: 'cancelled' });
  });
}

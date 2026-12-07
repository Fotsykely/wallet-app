import { and, asc, eq, isNull } from 'drizzle-orm';

import { envelopes, plannedExpenses } from '../schema';
import type { AppDatabase } from '../types';

export function readNextPlannedExpense(db: AppDatabase) {
  return db
    .select({
      id: plannedExpenses.id,
      amount: plannedExpenses.amount,
      dueDate: plannedExpenses.dueDate,
      note: plannedExpenses.note,
      envelopeName: envelopes.name,
    })
    .from(plannedExpenses)
    .innerJoin(envelopes, eq(plannedExpenses.envelopeId, envelopes.id))
    .where(and(isNull(plannedExpenses.deletedAt), eq(plannedExpenses.status, 'pending')))
    .orderBy(asc(plannedExpenses.dueDate))
    .limit(1)
    .get();
}

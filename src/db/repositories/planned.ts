import { and, asc, eq, isNull } from 'drizzle-orm';

import { envelopes, plannedExpenses } from '../schema';
import type { AppDatabase } from '../types';

/** Planned expenses still waiting, the soonest first. */
export function readPendingPlanned(db: AppDatabase) {
  return db
    .select({
      id: plannedExpenses.id,
      amount: plannedExpenses.amount,
      dueDate: plannedExpenses.dueDate,
      note: plannedExpenses.note,
      envelopeId: envelopes.id,
      envelopeName: envelopes.name,
      envelopeIcon: envelopes.icon,
      envelopeColor: envelopes.color,
    })
    .from(plannedExpenses)
    .innerJoin(envelopes, eq(plannedExpenses.envelopeId, envelopes.id))
    .where(and(isNull(plannedExpenses.deletedAt), eq(plannedExpenses.status, 'pending')))
    .orderBy(asc(plannedExpenses.dueDate), asc(plannedExpenses.createdAt))
    .all();
}

export type PlannedLine = ReturnType<typeof readPendingPlanned>[number];

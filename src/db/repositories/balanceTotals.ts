import { and, eq, gte, isNotNull, isNull, lt, sql, type Column } from 'drizzle-orm';

import type { AccountTotals, EnvelopeTotals } from '@/domain/balances';
import type { TransactionType } from '@/domain/types';

import { accounts, allocations, envelopes, plannedExpenses, transactions } from '../schema';
import type { AppDatabase } from '../types';

// SQLite adds the amounts up, so that the cost stays low with tens of thousands of rows.
const total = (column: Column) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number);

type Row = { id: string | null; total: number };

const byId = (rows: Row[]) => new Map(rows.map((row) => [row.id, row.total]));

const byIdAndType = (rows: (Row & { type: TransactionType })[]) => {
  const totals = new Map(rows.map((row) => [`${row.id}:${row.type}`, row.total]));
  return (id: string, type: TransactionType) => totals.get(`${id}:${type}`) ?? 0;
};

export function readAccountTotals(db: AppDatabase): AccountTotals[] {
  const movements = byIdAndType(
    db
      .select({
        id: transactions.accountId,
        type: transactions.type,
        total: total(transactions.amount),
      })
      .from(transactions)
      .where(isNull(transactions.deletedAt))
      .groupBy(transactions.accountId, transactions.type)
      .all(),
  );
  const transfersIn = byId(
    db
      .select({ id: transactions.toAccountId, total: total(transactions.amount) })
      .from(transactions)
      .where(and(isNull(transactions.deletedAt), eq(transactions.type, 'transfer')))
      .groupBy(transactions.toAccountId)
      .all(),
  );

  return db
    .select({ id: accounts.id, initialBalance: accounts.initialBalance })
    .from(accounts)
    .where(isNull(accounts.deletedAt))
    .all()
    .map(({ id, initialBalance }) => ({
      id,
      initialBalance,
      income: movements(id, 'income'),
      expense: movements(id, 'expense'),
      adjustmentIn: movements(id, 'adjustment_in'),
      adjustmentOut: movements(id, 'adjustment_out'),
      transferIn: transfersIn.get(id) ?? 0,
      transferOut: movements(id, 'transfer'),
    }));
}

export function readEnvelopeTotals(db: AppDatabase): EnvelopeTotals[] {
  const movements = byIdAndType(
    db
      .select({
        id: transactions.envelopeId,
        type: transactions.type,
        total: total(transactions.amount),
      })
      .from(transactions)
      .where(and(isNull(transactions.deletedAt), isNotNull(transactions.envelopeId)))
      .groupBy(transactions.envelopeId, transactions.type)
      .all(),
  );
  const allocatedIn = byId(
    db
      .select({ id: allocations.toEnvelopeId, total: total(allocations.amount) })
      .from(allocations)
      .where(isNull(allocations.deletedAt))
      .groupBy(allocations.toEnvelopeId)
      .all(),
  );
  const allocatedOut = byId(
    db
      .select({ id: allocations.fromEnvelopeId, total: total(allocations.amount) })
      .from(allocations)
      .where(isNull(allocations.deletedAt))
      .groupBy(allocations.fromEnvelopeId)
      .all(),
  );
  const reserved = byId(
    db
      .select({ id: plannedExpenses.envelopeId, total: total(plannedExpenses.amount) })
      .from(plannedExpenses)
      .where(and(isNull(plannedExpenses.deletedAt), eq(plannedExpenses.status, 'pending')))
      .groupBy(plannedExpenses.envelopeId)
      .all(),
  );

  return db
    .select({ id: envelopes.id, isSystem: envelopes.isSystem, isLocked: envelopes.isLocked })
    .from(envelopes)
    .where(isNull(envelopes.deletedAt))
    .all()
    .map((envelope) => ({
      ...envelope,
      income: movements(envelope.id, 'income'),
      expense: movements(envelope.id, 'expense'),
      adjustmentIn: movements(envelope.id, 'adjustment_in'),
      adjustmentOut: movements(envelope.id, 'adjustment_out'),
      allocatedIn: allocatedIn.get(envelope.id) ?? 0,
      allocatedOut: allocatedOut.get(envelope.id) ?? 0,
      reserved: reserved.get(envelope.id) ?? 0,
    }));
}

/** Money allocated to each envelope, net of what left it, between two timestamps. */
export function readNetAllocations(
  db: AppDatabase,
  { from, to }: { from: number; to: number },
): Map<string, number> {
  const rows = db
    .select()
    .from(allocations)
    .where(
      and(
        isNull(allocations.deletedAt),
        gte(allocations.occurredAt, from),
        lt(allocations.occurredAt, to),
      ),
    )
    .all();

  const net = new Map<string, number>();
  for (const { fromEnvelopeId, toEnvelopeId, amount } of rows) {
    net.set(toEnvelopeId, (net.get(toEnvelopeId) ?? 0) + amount);
    net.set(fromEnvelopeId, (net.get(fromEnvelopeId) ?? 0) - amount);
  }
  return net;
}

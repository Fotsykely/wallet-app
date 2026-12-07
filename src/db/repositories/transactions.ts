import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';

import type { TransactionType } from '@/domain/types';

import { accounts, allocations, categories, envelopes, transactions } from '../schema';
import type { AppDatabase } from '../types';

import { isActiveEnvelope } from './references';

export type TransactionFilter = {
  /** Included. */
  from?: number;
  /** Excluded. */
  to?: number;
  type?: TransactionType;
  envelopeId?: string;
  accountId?: string;
  categoryId?: string;
  /** Looked for in the notes. */
  search?: string;
};

function matching(filter: TransactionFilter) {
  const { from, to, type, envelopeId, accountId, categoryId, search } = filter;
  // "%" and "_" typed by the user are ordinary characters.
  const pattern = search?.trim().replace(/[\\%_]/g, '\\$&');

  return and(
    isNull(transactions.deletedAt),
    from === undefined ? undefined : gte(transactions.occurredAt, from),
    to === undefined ? undefined : lt(transactions.occurredAt, to),
    type ? eq(transactions.type, type) : undefined,
    envelopeId ? eq(transactions.envelopeId, envelopeId) : undefined,
    accountId
      ? or(eq(transactions.accountId, accountId), eq(transactions.toAccountId, accountId))
      : undefined,
    categoryId ? eq(transactions.categoryId, categoryId) : undefined,
    pattern ? sql`${transactions.note} LIKE ${`%${pattern}%`} ESCAPE '\\'` : undefined,
  );
}

const toAccounts = alias(accounts, 'to_accounts');

/** Newest first, with the names needed to show each line. */
export function readTransactions(db: AppDatabase, filter: TransactionFilter, limit: number) {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
      accountName: accounts.name,
      toAccountName: toAccounts.name,
      envelopeName: envelopes.name,
      envelopeIcon: envelopes.icon,
      envelopeColor: envelopes.color,
      categoryName: categories.name,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(toAccounts, eq(transactions.toAccountId, toAccounts.id))
    .leftJoin(envelopes, eq(transactions.envelopeId, envelopes.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(matching(filter))
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .limit(limit)
    .all();
}

export type TransactionLine = ReturnType<typeof readTransactions>[number];

/** Money earned and spent. Transfers and balance adjustments are neither. */
export function readTotals(db: AppDatabase, filter: TransactionFilter) {
  const rows = db
    .select({
      type: transactions.type,
      total: sql<number>`sum(${transactions.amount})`.mapWith(Number),
    })
    .from(transactions)
    .where(and(matching(filter), inArray(transactions.type, ['income', 'expense'])))
    .groupBy(transactions.type)
    .all();

  const totalOf = (type: TransactionType) => rows.find((row) => row.type === type)?.total ?? 0;
  return { income: totalOf('income'), expense: totalOf('expense') };
}

export function readSpentByEnvelope(db: AppDatabase, bounds: { from: number; to: number }) {
  const rows = db
    .select({
      envelopeId: transactions.envelopeId,
      total: sql<number>`sum(${transactions.amount})`.mapWith(Number),
    })
    .from(transactions)
    .where(matching({ ...bounds, type: 'expense' }))
    .groupBy(transactions.envelopeId)
    .all();
  return new Map(rows.map((row) => [row.envelopeId, row.total]));
}

/** The expenses entered most often (at least twice), from envelopes still open. */
export function readFrequentExpenses(db: AppDatabase, since: number, limit: number) {
  return db
    .select({
      envelopeId: envelopes.id,
      // SQLite takes this from the row holding the max() below: the latest one.
      accountId: transactions.accountId,
      amount: transactions.amount,
      note: transactions.note,
      lastUsedAt: sql<number>`max(${transactions.occurredAt})`,
    })
    .from(transactions)
    .innerJoin(envelopes, eq(transactions.envelopeId, envelopes.id))
    .where(
      and(
        matching({ from: since, type: 'expense' }),
        isActiveEnvelope,
        eq(envelopes.isLocked, false),
      ),
    )
    .groupBy(envelopes.id, transactions.amount, transactions.note)
    .having(sql`count(*) >= 2`)
    .orderBy(desc(sql`count(*)`), desc(sql`max(${transactions.occurredAt})`))
    .limit(limit)
    .all();
}

/** When the latest income was entered, or 0. */
export function readLatestIncomeEntry(db: AppDatabase): number {
  const latest = db
    .select({ at: sql<number>`coalesce(max(${transactions.createdAt}), 0)`.mapWith(Number) })
    .from(transactions)
    .where(matching({ type: 'income' }))
    .get();
  return latest?.at ?? 0;
}

/** What was used by the expense entered last, to pre-fill the next one. */
export function readLastExpense(db: AppDatabase) {
  return db
    .select({ envelopeId: transactions.envelopeId, accountId: transactions.accountId })
    .from(transactions)
    .where(matching({ type: 'expense' }))
    .orderBy(desc(transactions.createdAt))
    .limit(1)
    .get();
}

export function readTransaction(db: AppDatabase, id: string) {
  const row = db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
    .get();
  if (!row) return undefined;

  /** Money brought from another envelope to pay this expense (R2). */
  const covered = db
    .select({ total: sql<number>`coalesce(sum(${allocations.amount}), 0)`.mapWith(Number) })
    .from(allocations)
    .where(
      and(
        eq(allocations.transactionId, id),
        eq(allocations.toEnvelopeId, row.envelopeId ?? ''),
        isNull(allocations.deletedAt),
      ),
    )
    .get();
  return { ...row, coveredAmount: covered?.total ?? 0 };
}

import { and, eq, isNull } from 'drizzle-orm';

import { listActiveEnvelopes } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { allocations, transactions } from '@/db/schema';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import {
  assertAmount,
  findCoverSources,
  RuleError,
  shortfallFor,
  splitIncome,
} from '@/domain/rules';

import { settleArchivedEnvelopes } from './archived';
import { getBalances, getEnvelopeStates } from './balances';
import { atomically, type ServiceContext } from './context';
import { insertAllocation, requireAccount, requireEnvelope, requireTransaction } from './records';

type CommonInput = {
  amount: number;
  note?: string;
  /** Defaults to now. */
  occurredAt?: number;
};

export type ExpenseInput = CommonInput & {
  envelopeId: string;
  accountId: string;
  categoryId?: string | null;
  /** R2: envelope providing the money missing from the chosen one. */
  coverFromEnvelopeId?: string;
  plannedId?: string;
};

export type IncomeInput = CommonInput & { accountId: string; categoryId?: string | null };

export type TransferInput = CommonInput & { fromAccountId: string; toAccountId: string };

type TransactionRow = Omit<
  typeof transactions.$inferInsert,
  'createdAt' | 'updatedAt' | 'deletedAt'
>;

/** Inserts, or rewrites in place when the id already exists (an edit). */
function saveTransaction({ db, now }: ServiceContext, row: TransactionRow): void {
  const timestamp = now();
  db.insert(transactions)
    .values({ ...row, createdAt: timestamp, updatedAt: timestamp })
    .onConflictDoUpdate({
      target: transactions.id,
      set: { ...row, updatedAt: timestamp, deletedAt: null },
    })
    .run();
}

function softDelete({ db, now }: ServiceContext, id: string): void {
  const timestamp = now();
  const deletion = { deletedAt: timestamp, updatedAt: timestamp };
  db.update(transactions).set(deletion).where(eq(transactions.id, id)).run();
  db.update(allocations)
    .set(deletion)
    .where(and(eq(allocations.transactionId, id), isNull(allocations.deletedAt)))
    .run();
}

/**
 * R1 to R3: returns the envelope to take the missing money from, if one is needed, and what the
 * envelope will be overdrawn by (soft mode only). Throws when the expense must be refused.
 */
function authorizeExpense({ db }: ServiceContext, input: ExpenseInput) {
  const envelope = requireEnvelope(db, input.envelopeId);
  if (envelope.isLocked) {
    throw new RuleError({ code: 'envelope_locked', envelopeId: envelope.id });
  }

  const states = getEnvelopeStates(db);
  const balance = states.find((state) => state.id === envelope.id)!.balance;
  const shortfall = shortfallFor(input.amount, balance);
  if (shortfall === 0) return { shortfall, coverFrom: undefined, overdraft: 0 };

  const sources = findCoverSources(states, envelope.id, shortfall);
  const refusal = new RuleError({
    code: 'insufficient_funds',
    envelopeId: envelope.id,
    available: Math.max(0, balance),
    shortfall,
    coverSourceIds: sources,
  });

  const coverFrom = input.coverFromEnvelopeId;
  if (coverFrom) {
    if (requireEnvelope(db, coverFrom).isLocked) {
      throw new RuleError({ code: 'envelope_locked', envelopeId: coverFrom });
    }
    if (!sources.includes(coverFrom)) throw refusal;
    return { shortfall, coverFrom, overdraft: 0 };
  }

  if (!readSettings(db).softMode) throw refusal;
  return { shortfall, coverFrom: undefined, overdraft: shortfall };
}

/** Must run inside a transaction: shared by new, edited and confirmed planned expenses. */
export function writeExpense(context: ServiceContext, id: string, input: ExpenseInput) {
  assertAmount(input.amount);
  requireAccount(context.db, input.accountId);
  const { shortfall, coverFrom, overdraft } = authorizeExpense(context, input);
  const { coverFromEnvelopeId: _, occurredAt = context.now(), ...fields } = input;

  saveTransaction(context, { ...fields, id, type: 'expense', occurredAt });
  if (coverFrom) {
    insertAllocation(context, {
      fromEnvelopeId: coverFrom,
      toEnvelopeId: input.envelopeId,
      amount: shortfall,
      occurredAt,
      transactionId: id,
    });
  }
  return { id, overdraft };
}

function writeIncome(context: ServiceContext, id: string, input: IncomeInput) {
  assertAmount(input.amount);
  requireAccount(context.db, input.accountId);
  const { occurredAt = context.now(), ...fields } = input;

  saveTransaction(context, {
    ...fields,
    id,
    type: 'income',
    envelopeId: UNALLOCATED_ENVELOPE_ID,
    occurredAt,
  });

  // R5. A rule pointing to an envelope that no longer exists is skipped.
  const activeIds = new Set(listActiveEnvelopes(context.db).map((envelope) => envelope.id));
  const rules = readSettings(context.db).incomeRules.filter(
    (rule) => rule.envelopeId !== UNALLOCATED_ENVELOPE_ID && activeIds.has(rule.envelopeId),
  );
  const shares = splitIncome(input.amount, rules);
  for (const share of shares) {
    insertAllocation(context, {
      fromEnvelopeId: UNALLOCATED_ENVELOPE_ID,
      toEnvelopeId: share.envelopeId,
      amount: share.amount,
      occurredAt,
      transactionId: id,
    });
  }

  const distributed = shares.reduce((total, share) => total + share.amount, 0);
  return { id, leftToAllocate: input.amount - distributed };
}

function writeTransfer(context: ServiceContext, id: string, input: TransferInput) {
  const { fromAccountId, toAccountId, occurredAt = context.now(), ...fields } = input;
  assertAmount(input.amount);
  if (fromAccountId === toAccountId) throw new RuleError({ code: 'same_account' });
  requireAccount(context.db, fromAccountId);
  requireAccount(context.db, toAccountId);

  // R8: no envelope is involved.
  saveTransaction(context, {
    ...fields,
    id,
    type: 'transfer',
    accountId: fromAccountId,
    toAccountId,
    envelopeId: null,
    occurredAt,
  });
  return { id };
}

export const addExpense = (context: ServiceContext, input: ExpenseInput) =>
  atomically(context, (tx) => writeExpense(tx, tx.createId(), input));

export const addIncome = (context: ServiceContext, input: IncomeInput) =>
  atomically(context, (tx) => writeIncome(tx, tx.createId(), input));

export const addTransfer = (context: ServiceContext, input: TransferInput) =>
  atomically(context, (tx) => writeTransfer(tx, tx.createId(), input));

/** Records the gap between an account and the money really there. Returns null if there is none. */
export function adjustAccountBalance(
  context: ServiceContext,
  input: { accountId: string; actualBalance: number; note?: string },
) {
  return atomically(context, (tx) => {
    requireAccount(tx.db, input.accountId);
    const gap = input.actualBalance - getBalances(tx.db).accounts[input.accountId];
    if (gap === 0) return null;
    assertAmount(Math.abs(gap));

    const id = tx.createId();
    saveTransaction(tx, {
      id,
      type: gap > 0 ? 'adjustment_in' : 'adjustment_out',
      amount: Math.abs(gap),
      accountId: input.accountId,
      envelopeId: UNALLOCATED_ENVELOPE_ID,
      note: input.note,
      occurredAt: tx.now(),
    });
    return { id };
  });
}

/**
 * The rules are checked again only when money moves differently: editing a note must not fail
 * because the envelope has been spent since.
 */
export function updateExpense(context: ServiceContext, id: string, input: ExpenseInput) {
  return atomically(context, (tx) => {
    const current = requireTransaction(tx.db, id, 'expense');
    const occurredAt = input.occurredAt ?? current.occurredAt;

    if (current.amount === input.amount && current.envelopeId === input.envelopeId) {
      requireAccount(tx.db, input.accountId);
      const { coverFromEnvelopeId: _, ...fields } = input;
      saveTransaction(tx, { ...fields, id, type: 'expense', occurredAt });
      return { id, overdraft: 0 };
    }

    // Take the old expense (and its cover) out of the balances before checking the new one.
    softDelete(tx, id);
    const saved = writeExpense(tx, id, {
      plannedId: current.plannedId ?? undefined,
      ...input,
      occurredAt,
    });
    settleArchivedEnvelopes(tx);
    return saved;
  });
}

export function updateIncome(context: ServiceContext, id: string, input: IncomeInput) {
  return atomically(context, (tx) => {
    const current = requireTransaction(tx.db, id, 'income');
    const occurredAt = input.occurredAt ?? current.occurredAt;

    if (current.amount === input.amount) {
      requireAccount(tx.db, input.accountId);
      saveTransaction(tx, {
        ...input,
        id,
        type: 'income',
        envelopeId: UNALLOCATED_ENVELOPE_ID,
        occurredAt,
      });
      return { id };
    }

    softDelete(tx, id);
    return writeIncome(tx, id, { ...input, occurredAt });
  });
}

export function updateTransfer(context: ServiceContext, id: string, input: TransferInput) {
  return atomically(context, (tx) => {
    const current = requireTransaction(tx.db, id, 'transfer');
    return writeTransfer(tx, id, {
      ...input,
      occurredAt: input.occurredAt ?? current.occurredAt,
    });
  });
}

export function deleteTransaction(context: ServiceContext, id: string): void {
  atomically(context, (tx) => {
    requireTransaction(tx.db, id);
    softDelete(tx, id);
    settleArchivedEnvelopes(tx);
  });
}

/** Undoes a deletion, along with the allocations deleted at the same time. */
export function restoreTransaction(context: ServiceContext, id: string): void {
  atomically(context, (tx) => {
    const { db, now } = tx;
    const row = db.select().from(transactions).where(eq(transactions.id, id)).get();
    if (!row || row.deletedAt === null) throw new RuleError({ code: 'unknown_record', id });

    const restoration = { deletedAt: null, updatedAt: now() };
    db.update(allocations)
      .set(restoration)
      .where(and(eq(allocations.transactionId, id), eq(allocations.deletedAt, row.deletedAt)))
      .run();
    db.update(transactions).set(restoration).where(eq(transactions.id, id)).run();
    settleArchivedEnvelopes(tx);
  });
}

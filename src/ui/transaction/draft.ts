import { amountToInput } from '@/domain/amountInput';
import { parseAmount } from '@/domain/money';
import type { Currency } from '@/domain/types';
import type { ServiceContext } from '@/services/context';
import type { EntryOptions, StoredTransaction } from '@/services/entry';
import {
  addExpense,
  addIncome,
  addTransfer,
  updateExpense,
  updateIncome,
  updateTransfer,
} from '@/services/transactions';

export type DraftType = 'expense' | 'income' | 'transfer';

/** The form being filled in. */
export type Draft = {
  type: DraftType;
  /** As typed on the keypad. */
  amount: string;
  envelopeId: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  note: string;
  /** null = the moment of saving. */
  occurredAt: number | null;
};

export function newDraft(type: DraftType, options: EntryOptions, accountId?: string): Draft {
  const { defaultAccountId, defaultEnvelopeId, accounts } = options;
  const from = accounts.find((account) => account.id === accountId)?.id ?? defaultAccountId;
  return {
    type,
    amount: '',
    envelopeId: defaultEnvelopeId,
    accountId: from,
    toAccountId: accounts.find((account) => account.id !== from)?.id ?? null,
    categoryId: null,
    note: '',
    occurredAt: null,
  };
}

export function draftFrom(
  transaction: StoredTransaction,
  type: DraftType,
  options: EntryOptions,
): Draft {
  return {
    type,
    amount: amountToInput(transaction.amount, options.currency),
    // An income sits in "À répartir": switching envelope only matters for expenses.
    envelopeId: transaction.envelopeId ?? options.defaultEnvelopeId,
    accountId: transaction.accountId,
    toAccountId: transaction.toAccountId,
    categoryId: transaction.categoryId,
    note: transaction.note,
    occurredAt: transaction.occurredAt,
  };
}

export type Saved = { id: string; overdraft?: number; leftToAllocate?: number };

type SaveTarget = {
  /** Set when editing. */
  id?: string;
  /** R2: envelope providing the missing money. */
  coverFromEnvelopeId?: string;
};

/** Sends the draft to the matching use case. Throws `RuleError` when a rule refuses it. */
export function saveDraft(
  context: ServiceContext,
  draft: Draft,
  currency: Currency,
  { id, coverFromEnvelopeId }: SaveTarget,
): Saved {
  const common = {
    amount: parseAmount(draft.amount, currency) ?? 0,
    note: draft.note.trim(),
    occurredAt: draft.occurredAt ?? undefined,
  };
  const { accountId, categoryId } = draft;

  if (draft.type === 'transfer') {
    const input = { ...common, fromAccountId: accountId, toAccountId: draft.toAccountId ?? '' };
    return id ? updateTransfer(context, id, input) : addTransfer(context, input);
  }
  if (draft.type === 'income') {
    const input = { ...common, accountId, categoryId };
    return id ? updateIncome(context, id, input) : addIncome(context, input);
  }
  const input = {
    ...common,
    accountId,
    categoryId,
    envelopeId: draft.envelopeId,
    coverFromEnvelopeId,
  };
  return id ? updateExpense(context, id, input) : addExpense(context, input);
}

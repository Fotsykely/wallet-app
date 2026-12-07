import {
  listActiveAccounts,
  listActiveEnvelopes,
  listCategories,
} from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import {
  readFrequentExpenses,
  readLastExpense,
  readTransaction,
} from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';

import { getBalances } from './balances';

const TEMPLATE_WINDOW_DAYS = 90;
const TEMPLATE_COUNT = 4;

/** Everything the entry screen offers, with the choices pre-filled from the last expense. */
export function getEntryOptions(db: AppDatabase, now: number) {
  const balances = getBalances(db);
  const accounts = listActiveAccounts(db);
  // R3: a locked envelope is never offered for an expense.
  const envelopes = listActiveEnvelopes(db)
    .filter((envelope) => !envelope.isLocked)
    .map((envelope) => ({ ...envelope, balance: balances.envelopes[envelope.id] }));

  const last = readLastExpense(db);
  const lastOr = (id: string | null | undefined, choices: { id: string }[]) =>
    choices.find((choice) => choice.id === id)?.id ?? choices[0].id;

  return {
    currency: readSettings(db).currency,
    accounts,
    envelopes,
    categories: listCategories(db),
    defaultEnvelopeId: lastOr(last?.envelopeId, envelopes),
    defaultAccountId: lastOr(last?.accountId, accounts),
    templates: readFrequentExpenses(
      db,
      now - TEMPLATE_WINDOW_DAYS * 86_400_000,
      TEMPLATE_COUNT,
    ).map((template) => ({ ...template, accountId: lastOr(template.accountId, accounts) })),
  };
}

export type EntryOptions = ReturnType<typeof getEntryOptions>;

/** The transaction to edit, or undefined if it no longer exists. */
export const getTransaction = (db: AppDatabase, id: string) => readTransaction(db, id);

export type StoredTransaction = NonNullable<ReturnType<typeof getTransaction>>;

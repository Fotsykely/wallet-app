import { and, eq, isNull, ne } from 'drizzle-orm';

import { listActiveAccounts } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { accounts } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { cleanName, RuleError } from '@/domain/rules';
import type { AccountType } from '@/domain/types';

import { getBalances } from './balances';
import { atomically, type ServiceContext } from './context';
import { requireAccount } from './records';

const icons: Record<AccountType, string> = {
  cash: 'banknote',
  bank: 'landmark',
  mobile_money: 'smartphone',
  other: 'wallet',
};

export type AccountInput = { name: string; type: AccountType; color: string };

function validate(db: AppDatabase, input: AccountInput, id = '') {
  const taken = db
    .select({ name: accounts.name })
    .from(accounts)
    .where(and(isNull(accounts.deletedAt), eq(accounts.archived, false), ne(accounts.id, id)))
    .all();
  return {
    ...input,
    name: cleanName(
      input.name,
      taken.map((account) => account.name),
    ),
    icon: icons[input.type],
  };
}

/** `initialBalance` is money already there: it joins "À répartir". */
export function createAccount(
  context: ServiceContext,
  input: AccountInput & { initialBalance: number },
): string {
  return atomically(context, ({ db, now, createId }) => {
    const { initialBalance, ...account } = input;
    if (!Number.isSafeInteger(initialBalance) || initialBalance < 0) {
      throw new RuleError({ code: 'invalid_amount' });
    }
    const id = createId();
    const timestamp = now();
    db.insert(accounts)
      .values({
        ...validate(db, account),
        id,
        initialBalance,
        currency: readSettings(db).currency,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    return id;
  });
}

export function updateAccount(context: ServiceContext, id: string, input: AccountInput): void {
  atomically(context, ({ db, now }) => {
    requireAccount(db, id);
    db.update(accounts)
      .set({ ...validate(db, input, id), updatedAt: now() })
      .where(eq(accounts.id, id))
      .run();
  });
}

/** Only an empty account can be put away, and one account must remain. */
export function archiveAccount(context: ServiceContext, id: string): void {
  atomically(context, ({ db, now }) => {
    requireAccount(db, id);
    if (!listActiveAccounts(db).some((account) => account.id !== id)) {
      throw new RuleError({ code: 'last_account' });
    }
    if (getBalances(db).accounts[id] !== 0) throw new RuleError({ code: 'account_not_empty' });
    db.update(accounts).set({ archived: true, updatedAt: now() }).where(eq(accounts.id, id)).run();
  });
}

export function restoreAccount(context: ServiceContext, id: string): void {
  atomically(context, ({ db, now }) => {
    // Its name may have been given to another account since.
    cleanName(
      requireAccount(db, id).name,
      listActiveAccounts(db)
        .filter((account) => account.id !== id)
        .map((account) => account.name),
    );
    db.update(accounts).set({ archived: false, updatedAt: now() }).where(eq(accounts.id, id)).run();
  });
}

/** Accounts with their balance. An archived one reappears if money is found in it again. */
export function getAccounts(db: AppDatabase) {
  const balances = getBalances(db);
  const rows = db.select().from(accounts).where(isNull(accounts.deletedAt)).all();

  return {
    currency: readSettings(db).currency,
    total: balances.total,
    accounts: rows
      .map((account) => ({ ...account, balance: balances.accounts[account.id] }))
      .filter((account) => !account.archived || account.balance !== 0)
      .sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)),
  };
}

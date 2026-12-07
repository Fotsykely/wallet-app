import { eq } from 'drizzle-orm';

import { listActiveAccounts } from '@/db/repositories/references';
import { readSetting } from '@/db/repositories/settings';
import { readTransactions } from '@/db/repositories/transactions';
import { accounts } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { RuleError } from '@/domain/rules';
import type { AccountType, Currency } from '@/domain/types';

import { createAccount } from './accounts';
import { atomically, type ServiceContext } from './context';
import { writeSetting } from './settings';

const DONE_KEY = 'onboarding_done';

/** True on a fresh installation: someone already using the app is not welcomed again. */
export function needsOnboarding(db: AppDatabase): boolean {
  if (readSetting(db, DONE_KEY)) return false;
  return (
    readTransactions(db, {}, 1).length === 0 &&
    listActiveAccounts(db).every((account) => account.initialBalance === 0)
  );
}

export type StartingAccount = { type: AccountType; name: string; initialBalance: number };

/**
 * The currency is chosen here, once. What the user already holds becomes the initial balance of
 * the matching account, created if needed, and therefore waits in "À répartir".
 */
export function completeOnboarding(
  context: ServiceContext,
  input: { currency: Currency; accounts: StartingAccount[] },
): void {
  atomically(context, (tx) => {
    writeSetting(tx, 'currency', input.currency);
    tx.db.update(accounts).set({ currency: input.currency, updatedAt: tx.now() }).run();

    for (const starting of input.accounts) {
      const { initialBalance } = starting;
      if (!Number.isSafeInteger(initialBalance) || initialBalance < 0) {
        throw new RuleError({ code: 'invalid_amount' });
      }
      if (initialBalance === 0) continue;

      const existing = listActiveAccounts(tx.db).find((a) => a.type === starting.type);
      if (existing) {
        tx.db
          .update(accounts)
          .set({ initialBalance, updatedAt: tx.now() })
          .where(eq(accounts.id, existing.id))
          .run();
      } else {
        createAccount(tx, { ...starting, color: starting.type === 'bank' ? 'sky' : 'amber' });
      }
    }
    writeSetting(tx, DONE_KEY, 'true');
  });
}

/** After restoring a backup on a new phone, there is nothing left to ask. */
export function skipOnboarding(context: ServiceContext): void {
  atomically(context, (tx) => writeSetting(tx, DONE_KEY, 'true'));
}

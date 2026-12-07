import { createTestContext, violationOf } from '@/test/createTestContext';

import { getAccounts } from '../accounts';
import { completeOnboarding, needsOnboarding, skipOnboarding } from '../onboarding';
import { addIncome } from '../transactions';

const cash = (initialBalance: number) => ({
  type: 'cash' as const,
  name: 'Espèces',
  initialBalance,
});
const mobile = (initialBalance: number) => ({
  type: 'mobile_money' as const,
  name: 'Mobile money',
  initialBalance,
});

describe('first launch', () => {
  it('is asked on a fresh installation only', () => {
    const { context, db, ids } = createTestContext();
    expect(needsOnboarding(db)).toBe(true);

    addIncome(context, { amount: 100, accountId: ids.cash });

    expect(needsOnboarding(db)).toBe(false);
  });

  it('records the currency and what is already there', () => {
    const { context, db, balances } = createTestContext();

    completeOnboarding(context, { currency: 'EUR', accounts: [cash(1250), mobile(300)] });

    expect(balances()).toMatchObject({ total: 1550, unallocated: 1550, invariantGap: 0 });
    const { currency, accounts } = getAccounts(db);
    expect(currency).toBe('EUR');
    expect(accounts.every((account) => account.currency === 'EUR')).toBe(true);
    expect(accounts).toContainEqual(
      expect.objectContaining({ type: 'mobile_money', balance: 300 }),
    );
    expect(needsOnboarding(db)).toBe(false);
  });

  it('creates no empty account', () => {
    const { context, db } = createTestContext();
    const before = getAccounts(db).accounts.length;

    completeOnboarding(context, { currency: 'MGA', accounts: [cash(0), mobile(0)] });

    expect(getAccounts(db).accounts).toHaveLength(before);
    expect(needsOnboarding(db)).toBe(false);
  });

  it('writes nothing if an amount is wrong', () => {
    const { context, db, balances } = createTestContext();

    expect(
      violationOf(() =>
        completeOnboarding(context, { currency: 'EUR', accounts: [cash(500), mobile(-1)] }),
      ).code,
    ).toBe('invalid_amount');

    expect(balances().total).toBe(0);
    expect(getAccounts(db).currency).toBe('MGA');
    expect(needsOnboarding(db)).toBe(true);
  });

  it('is skipped after a restore', () => {
    const { context, db } = createTestContext();

    skipOnboarding(context);

    expect(needsOnboarding(db)).toBe(false);
  });
});

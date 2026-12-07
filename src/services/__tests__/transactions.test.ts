import { eq } from 'drizzle-orm';

import { allocations, envelopes, transactions } from '@/db/schema';
import { createTestContext, violationOf } from '@/test/createTestContext';

import {
  addExpense,
  addIncome,
  addTransfer,
  adjustAccountBalance,
  deleteTransaction,
  restoreTransaction,
  updateExpense,
  updateIncome,
  updateTransfer,
} from '../transactions';

describe('recording transactions', () => {
  it('US02: an income goes to the account and to "À répartir"', () => {
    const { context, ids, balances } = createTestContext();

    const result = addIncome(context, { amount: 100_000, accountId: ids.cash });

    expect(result.leftToAllocate).toBe(100_000);
    expect(balances()).toMatchObject({ total: 100_000, unallocated: 100_000, invariantGap: 0 });
  });

  it('R5: automatic rules send a share of each income to its envelope', () => {
    const { context, ids, balances, setSetting } = createTestContext();
    setSetting(
      'income_allocation_rules',
      JSON.stringify([
        { envelopeId: ids.savings, percent: 20 },
        { envelopeId: 'removed-envelope', percent: 50 },
        { envelopeId: ids.unallocated, percent: 10 },
      ]),
    );

    const result = addIncome(context, { amount: 1000, accountId: ids.cash });

    expect(result.leftToAllocate).toBe(800);
    expect(balances().envelopes[ids.savings]).toBe(200);
    expect(balances().invariantGap).toBe(0);
  });

  it('US01: an expense lowers both the account and the envelope', () => {
    const { context, ids, balances, fund } = createTestContext();
    fund(ids.groceries, 50_000);

    const result = addExpense(context, {
      amount: 12_000,
      envelopeId: ids.groceries,
      accountId: ids.cash,
      note: 'Marché',
    });

    expect(result.overdraft).toBe(0);
    expect(balances().accounts[ids.cash]).toBe(38_000);
    expect(balances().envelopes[ids.groceries]).toBe(38_000);
    expect(balances().invariantGap).toBe(0);
  });

  it.each([0, -5, 1.5])('R9: refuses the amount %p', (amount) => {
    const { context, ids } = createTestContext();

    expect(
      violationOf(() =>
        addExpense(context, { amount, envelopeId: ids.groceries, accountId: ids.cash }),
      ),
    ).toEqual({ code: 'invalid_amount' });
  });

  it('refuses an unknown account or an archived envelope', () => {
    const { context, db, ids, fund } = createTestContext();
    fund(ids.groceries, 100);

    expect(
      violationOf(() =>
        addExpense(context, { amount: 1, envelopeId: ids.groceries, accountId: 'nope' }),
      ),
    ).toEqual({ code: 'unknown_record', id: 'nope' });

    db.update(envelopes).set({ archived: true }).where(eq(envelopes.id, ids.groceries)).run();
    expect(
      violationOf(() =>
        addExpense(context, { amount: 1, envelopeId: ids.groceries, accountId: ids.cash }),
      ),
    ).toEqual({ code: 'unknown_record', id: ids.groceries });
  });
});

describe('R2: no overspending', () => {
  function setup() {
    const test = createTestContext();
    test.fund(test.ids.groceries, 1000);
    test.fund(test.ids.transport, 5000);
    test.fund(test.ids.savings, 90_000);
    test.fund(test.ids.unallocated, 700);
    const expense = {
      amount: 1500,
      envelopeId: test.ids.groceries,
      accountId: test.ids.cash,
    };
    return { ...test, expense };
  }

  it('blocks the expense, says what is missing and who can cover it', () => {
    const { context, db, ids, expense } = setup();

    expect(violationOf(() => addExpense(context, expense))).toEqual({
      code: 'insufficient_funds',
      envelopeId: ids.groceries,
      available: 1000,
      shortfall: 500,
      coverSourceIds: [ids.transport, ids.unallocated],
    });
    expect(db.select().from(transactions).where(eq(transactions.type, 'expense')).all()).toEqual(
      [],
    );
  });

  it('takes the difference from the chosen envelope', () => {
    const { context, ids, balances, expense } = setup();

    addExpense(context, { ...expense, coverFromEnvelopeId: ids.transport });

    expect(balances().envelopes[ids.groceries]).toBe(0);
    expect(balances().envelopes[ids.transport]).toBe(4500);
    expect(balances().invariantGap).toBe(0);
  });

  it('refuses a cover that is locked or too small, without writing anything', () => {
    const { context, ids, balances, expense } = setup();
    const before = balances();

    expect(
      violationOf(() => addExpense(context, { ...expense, coverFromEnvelopeId: ids.savings })),
    ).toEqual({ code: 'envelope_locked', envelopeId: ids.savings });
    expect(
      violationOf(() => addExpense(context, { ...expense, coverFromEnvelopeId: ids.leisure })),
    ).toMatchObject({ code: 'insufficient_funds' });
    expect(balances()).toEqual(before);
  });

  it('only warns in soft mode', () => {
    const { context, ids, balances, setSetting, expense } = setup();
    setSetting('soft_mode', 'true');

    expect(addExpense(context, expense).overdraft).toBe(500);
    expect(balances().envelopes[ids.groceries]).toBe(-500);
    expect(balances().invariantGap).toBe(0);
  });

  it('R3: never spends from locked savings, even in soft mode', () => {
    const { context, ids, setSetting, expense } = setup();
    setSetting('soft_mode', 'true');

    expect(violationOf(() => addExpense(context, { ...expense, envelopeId: ids.savings }))).toEqual(
      { code: 'envelope_locked', envelopeId: ids.savings },
    );
  });
});

describe('transfers and adjustments', () => {
  it('R8: a transfer changes the accounts and no envelope', () => {
    const { context, ids, balances, fund } = createTestContext();
    fund(ids.groceries, 1000);
    const envelopesBefore = balances().envelopes;

    const { id } = addTransfer(context, {
      amount: 400,
      fromAccountId: ids.cash,
      toAccountId: ids.bank,
    });

    expect(balances().accounts).toEqual({ [ids.cash]: 600, [ids.bank]: 400 });
    expect(balances().envelopes).toEqual(envelopesBefore);

    updateTransfer(context, id, { amount: 100, fromAccountId: ids.cash, toAccountId: ids.bank });
    expect(balances().accounts[ids.bank]).toBe(100);
  });

  it('refuses a transfer to the same account', () => {
    const { context, ids } = createTestContext();

    expect(
      violationOf(() =>
        addTransfer(context, { amount: 1, fromAccountId: ids.cash, toAccountId: ids.cash }),
      ),
    ).toEqual({ code: 'same_account' });
  });

  it('F5: records the difference with the money really there', () => {
    const { context, ids, balances } = createTestContext();

    adjustAccountBalance(context, { accountId: ids.cash, actualBalance: 800 });
    expect(balances()).toMatchObject({ total: 800, unallocated: 800, invariantGap: 0 });

    adjustAccountBalance(context, { accountId: ids.cash, actualBalance: 300 });
    expect(balances()).toMatchObject({ total: 300, unallocated: 300, invariantGap: 0 });

    expect(adjustAccountBalance(context, { accountId: ids.cash, actualBalance: 300 })).toBeNull();
  });
});

describe('US03: editing and deleting', () => {
  function covered() {
    const test = createTestContext();
    test.fund(test.ids.groceries, 1000);
    test.fund(test.ids.transport, 5000);
    const { id } = addExpense(test.context, {
      amount: 1500,
      envelopeId: test.ids.groceries,
      accountId: test.ids.cash,
      coverFromEnvelopeId: test.ids.transport,
    });
    return { ...test, id };
  }

  it('deletes an expense with its cover, and restores both', () => {
    const { context, id, balances } = covered();
    const after = balances();

    deleteTransaction(context, id);
    expect(Object.values(balances().envelopes)).toEqual(expect.arrayContaining([1000, 5000]));
    expect(balances().invariantGap).toBe(0);

    restoreTransaction(context, id);
    expect(balances()).toEqual(after);
  });

  it('refuses to delete twice or to restore what was not deleted', () => {
    const { context, id } = covered();

    expect(violationOf(() => restoreTransaction(context, id))).toMatchObject({
      code: 'unknown_record',
    });
    deleteTransaction(context, id);
    expect(violationOf(() => deleteTransaction(context, id))).toMatchObject({
      code: 'unknown_record',
    });
  });

  it('checks the rules again when the amount changes, and keeps the old one if refused', () => {
    const { context, ids, id, balances } = covered();
    const before = balances();
    const edit = { amount: 99_000, envelopeId: ids.groceries, accountId: ids.cash };

    expect(violationOf(() => updateExpense(context, id, edit))).toMatchObject({
      code: 'insufficient_funds',
      available: 1000,
    });
    expect(balances()).toEqual(before);

    updateExpense(context, id, { ...edit, amount: 600 });
    expect(balances().envelopes[ids.groceries]).toBe(400);
    expect(balances().envelopes[ids.transport]).toBe(5000);
    expect(balances().invariantGap).toBe(0);
  });

  it('accepts a change of note or account on a covered expense', () => {
    const { context, db, ids, id, balances } = covered();
    const envelopesBefore = balances().envelopes;

    updateExpense(context, id, {
      amount: 1500,
      envelopeId: ids.groceries,
      accountId: ids.bank,
      note: 'Corrigé',
    });

    expect(balances().envelopes).toEqual(envelopesBefore);
    expect(balances().accounts[ids.bank]).toBe(-1500);
    expect(db.select().from(transactions).where(eq(transactions.id, id)).get()?.note).toBe(
      'Corrigé',
    );
  });

  it('distributes an edited income again', () => {
    const { context, db, ids, balances, setSetting } = createTestContext();
    setSetting(
      'income_allocation_rules',
      JSON.stringify([{ envelopeId: ids.savings, percent: 10 }]),
    );
    const { id } = addIncome(context, { amount: 1000, accountId: ids.cash });

    updateIncome(context, id, { amount: 3000, accountId: ids.cash });
    expect(balances().envelopes[ids.savings]).toBe(300);

    updateIncome(context, id, { amount: 3000, accountId: ids.bank });
    expect(balances().accounts[ids.bank]).toBe(3000);
    expect(
      db
        .select()
        .from(allocations)
        .all()
        .filter((row) => row.deletedAt === null),
    ).toHaveLength(1);

    deleteTransaction(context, id);
    expect(balances()).toMatchObject({ total: 0, unallocated: 0, invariantGap: 0 });
    expect(balances().envelopes[ids.savings]).toBe(0);
  });
});

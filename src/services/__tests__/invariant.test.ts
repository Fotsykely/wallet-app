import { eq } from 'drizzle-orm';

import { envelopes } from '@/db/schema';
import { RuleError } from '@/domain/rules';
import { createTestContext } from '@/test/createTestContext';

import { fillFromMonthlyTargets, moveMoney } from '../envelopes';
import { cancelPlannedExpense, confirmPlannedExpense, createPlannedExpense } from '../planned';
import {
  addExpense,
  addIncome,
  addTransfer,
  adjustAccountBalance,
  deleteTransaction,
  restoreTransaction,
  updateExpense,
  updateIncome,
} from '../transactions';

/** A small seeded generator, so that a failing run can be replayed. */
function randomFrom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  return {
    amount: () => 1 + Math.floor(next() * 5000),
    pick: <T>(values: T[]): T => values[Math.floor(next() * values.length)],
  };
}

describe('invariant: total = envelopes + reserved', () => {
  it.each([1, 2026, 987654])('holds through 400 random operations (seed %i)', (seed) => {
    const { context, db, ids, balances, setSetting } = createTestContext();
    const random = randomFrom(seed);
    const accountIds = [ids.cash, ids.bank];
    const envelopeIds = [ids.unallocated, ids.groceries, ids.transport, ids.leisure, ids.savings];
    const transactionIds: string[] = [];
    const deletedIds: string[] = [];
    const plannedIds: string[] = [];
    db.update(envelopes).set({ monthlyTarget: 2000 }).where(eq(envelopes.isSystem, false)).run();
    setSetting(
      'income_allocation_rules',
      JSON.stringify([{ envelopeId: ids.savings, percent: 15 }]),
    );

    const spend = () => ({
      amount: random.amount(),
      envelopeId: random.pick(envelopeIds),
      accountId: random.pick(accountIds),
      coverFromEnvelopeId: random.pick([undefined, ...envelopeIds]),
    });

    const operations = [
      () =>
        transactionIds.push(
          addIncome(context, { amount: random.amount(), accountId: random.pick(accountIds) }).id,
        ),
      () => transactionIds.push(addExpense(context, spend()).id),
      () =>
        addTransfer(context, {
          amount: random.amount(),
          fromAccountId: random.pick(accountIds),
          toAccountId: random.pick(accountIds),
        }),
      () =>
        adjustAccountBalance(context, {
          accountId: random.pick(accountIds),
          actualBalance: random.amount(),
        }),
      () =>
        moveMoney(context, {
          fromEnvelopeId: random.pick(envelopeIds),
          toEnvelopeId: random.pick(envelopeIds),
          amount: random.amount(),
          unlockConfirmed: random.pick([true, false]),
        }),
      () => fillFromMonthlyTargets(context),
      () =>
        plannedIds.push(
          createPlannedExpense(context, {
            amount: random.amount(),
            envelopeId: random.pick(envelopeIds),
            dueDate: '2026-12-20',
          }).id,
        ),
      () =>
        confirmPlannedExpense(context, random.pick(plannedIds) ?? 'none', {
          accountId: random.pick(accountIds),
          amount: random.amount(),
        }),
      () => cancelPlannedExpense(context, random.pick(plannedIds) ?? 'none'),
      () => {
        const id = random.pick(transactionIds) ?? 'none';
        deleteTransaction(context, id);
        deletedIds.push(id);
      },
      () => restoreTransaction(context, random.pick(deletedIds) ?? 'none'),
      () => updateExpense(context, random.pick(transactionIds) ?? 'none', spend()),
      () =>
        updateIncome(context, random.pick(transactionIds) ?? 'none', {
          amount: random.amount(),
          accountId: random.pick(accountIds),
        }),
    ];

    let accepted = 0;
    let refused = 0;
    for (let step = 0; step < 400; step++) {
      const before = balances();
      try {
        random.pick(operations)();
        accepted++;
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        // A refused operation must leave no trace.
        expect(balances()).toEqual(before);
        refused++;
      }
      expect(balances().invariantGap).toBe(0);
    }

    // Guards against a test that would pass because nothing ever happens.
    expect(accepted).toBeGreaterThan(100);
    expect(refused).toBeGreaterThan(20);
  });

  it('shows a gap when a row goes missing, for the diagnostic screen', () => {
    const { db, ids, balances, fund } = createTestContext();
    fund(ids.groceries, 500);

    db.update(envelopes).set({ deletedAt: 1 }).where(eq(envelopes.id, ids.groceries)).run();

    expect(balances().invariantGap).toBe(500);
  });
});

import { eq } from 'drizzle-orm';

import { plannedExpenses, transactions } from '@/db/schema';
import { createTestContext, violationOf } from '@/test/createTestContext';

import {
  cancelPlannedExpense,
  confirmPlannedExpense,
  createPlannedExpense,
  getUpcoming,
  postponePlannedExpense,
  restorePlannedExpense,
} from '../planned';

function setup() {
  const test = createTestContext();
  test.fund(test.ids.leisure, 100_000);
  const watch = {
    amount: 60_000,
    envelopeId: test.ids.leisure,
    dueDate: '2026-12-12',
    note: 'Montre',
  };
  const row = (id: string) =>
    test.db.select().from(plannedExpenses).where(eq(plannedExpenses.id, id)).get()!;
  return { ...test, watch, row };
}

describe('planned expenses', () => {
  it('US12/R6: reserves the amount without spending it', () => {
    const { context, ids, balances, watch } = setup();

    const { shortfall } = createPlannedExpense(context, watch);

    expect(shortfall).toBe(0);
    expect(balances()).toMatchObject({ total: 100_000, reserved: 60_000, invariantGap: 0 });
    expect(balances().envelopes[ids.leisure]).toBe(40_000);
  });

  it('R6: reports at once that the envelope is short', () => {
    const { context, watch } = setup();

    expect(createPlannedExpense(context, { ...watch, amount: 130_000 }).shortfall).toBe(30_000);
  });

  it('R3: cannot be planned on locked savings', () => {
    const { context, ids, watch } = setup();

    expect(
      violationOf(() => createPlannedExpense(context, { ...watch, envelopeId: ids.savings })),
    ).toEqual({ code: 'envelope_locked', envelopeId: ids.savings });
  });

  it('US13/R7: confirming turns the reservation into an expense of the real amount', () => {
    const { context, db, ids, balances, watch, row } = setup();
    const { id } = createPlannedExpense(context, watch);

    // The reserved money pays for it, even though the envelope shows only 40 000 free.
    const expense = confirmPlannedExpense(context, id, { accountId: ids.cash, amount: 75_000 });

    expect(row(id).status).toBe('done');
    expect(balances()).toMatchObject({ total: 25_000, reserved: 0, invariantGap: 0 });
    expect(balances().envelopes[ids.leisure]).toBe(25_000);
    expect(
      db.select().from(transactions).where(eq(transactions.id, expense.id)).get(),
    ).toMatchObject({ type: 'expense', amount: 75_000, plannedId: id, note: 'Montre' });
  });

  it('stays pending when R2 refuses the real amount', () => {
    const { context, ids, balances, watch, row } = setup();
    const { id } = createPlannedExpense(context, watch);

    expect(
      violationOf(() =>
        confirmPlannedExpense(context, id, { accountId: ids.cash, amount: 200_000 }),
      ),
    ).toMatchObject({ code: 'insufficient_funds', available: 100_000 });

    expect(row(id).status).toBe('pending');
    expect(balances().reserved).toBe(60_000);
  });

  it('explains an unknown account instead of failing in the database', () => {
    const { context, watch, row } = setup();
    const { id } = createPlannedExpense(context, watch);

    expect(violationOf(() => confirmPlannedExpense(context, id, { accountId: 'nope' }))).toEqual({
      code: 'unknown_record',
      id: 'nope',
    });
    expect(row(id).status).toBe('pending');
  });

  it('R7: cancelling gives the money back, postponing changes the date', () => {
    const { context, ids, balances, watch, row } = setup();
    const { id } = createPlannedExpense(context, watch);

    postponePlannedExpense(context, id, '2026-12-20');
    expect(row(id).dueDate).toBe('2026-12-20');

    cancelPlannedExpense(context, id);
    expect(row(id).status).toBe('cancelled');
    expect(balances().envelopes[ids.leisure]).toBe(100_000);
    expect(balances().invariantGap).toBe(0);
  });

  it('refuses a date already past', () => {
    const { context, watch } = setup();
    const { id } = createPlannedExpense(context, { ...watch, dueDate: '2026-12-07' });

    for (const operation of [
      () => createPlannedExpense(context, { ...watch, dueDate: '2026-12-06' }),
      () => postponePlannedExpense(context, id, '2026-12-01'),
    ]) {
      expect(violationOf(operation)).toEqual({ code: 'past_date' });
    }
  });

  it('reserves again when a cancellation is undone', () => {
    const { context, balances, db, watch, row } = setup();
    const { id } = createPlannedExpense(context, watch);
    cancelPlannedExpense(context, id);

    restorePlannedExpense(context, id);

    expect(row(id).status).toBe('pending');
    expect(balances().reserved).toBe(60_000);
    expect(getUpcoming(db)).toMatchObject({ totalReserved: 60_000, items: [{ note: 'Montre' }] });
    expect(violationOf(() => restorePlannedExpense(context, id)).code).toBe('unknown_record');
  });

  it('refuses to act twice on the same plan', () => {
    const { context, ids, watch } = setup();
    const { id } = createPlannedExpense(context, watch);
    confirmPlannedExpense(context, id, { accountId: ids.cash });

    for (const operation of [
      () => confirmPlannedExpense(context, id, { accountId: ids.cash }),
      () => cancelPlannedExpense(context, id),
      () => postponePlannedExpense(context, id, '2027-01-01'),
    ]) {
      expect(violationOf(operation)).toEqual({ code: 'not_pending', id });
    }
    expect(violationOf(() => cancelPlannedExpense(context, 'nope'))).toEqual({
      code: 'unknown_record',
      id: 'nope',
    });
  });
});

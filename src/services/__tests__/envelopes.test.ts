import { eq } from 'drizzle-orm';

import { accounts, auditLog, envelopes } from '@/db/schema';
import { createTestContext, violationOf } from '@/test/createTestContext';

import { fillFromMonthlyTargets, moveMoney } from '../envelopes';

describe('moving money between envelopes', () => {
  it('US08: never allocates more than "À répartir" holds, even in soft mode', () => {
    const { context, ids, balances, fund, setSetting } = createTestContext();
    fund(ids.unallocated, 1000);
    setSetting('soft_mode', 'true');
    const move = { fromEnvelopeId: ids.unallocated, toEnvelopeId: ids.groceries };

    expect(violationOf(() => moveMoney(context, { ...move, amount: 1001 }))).toMatchObject({
      code: 'insufficient_funds',
      available: 1000,
      shortfall: 1,
    });

    moveMoney(context, { ...move, amount: 1000 });
    expect(balances()).toMatchObject({ unallocated: 0, availableToSpend: 1000, invariantGap: 0 });
    // R8: no account moved.
    expect(balances().accounts[ids.cash]).toBe(1000);
  });

  it('counts the initial balance of an account as money to allocate', () => {
    const { context, db, ids, balances } = createTestContext();
    db.update(accounts).set({ initialBalance: 5000 }).where(eq(accounts.id, ids.bank)).run();

    moveMoney(context, {
      fromEnvelopeId: ids.unallocated,
      toEnvelopeId: ids.groceries,
      amount: 2000,
    });

    expect(balances()).toMatchObject({ total: 5000, unallocated: 3000, invariantGap: 0 });
  });

  it('R3: takes money out of locked savings only once confirmed, and logs it', () => {
    const { context, db, ids, balances, fund } = createTestContext();
    fund(ids.savings, 1000);
    const move = { fromEnvelopeId: ids.savings, toEnvelopeId: ids.leisure, amount: 300 };

    expect(violationOf(() => moveMoney(context, move))).toEqual({
      code: 'envelope_locked',
      envelopeId: ids.savings,
    });
    expect(db.select().from(auditLog).all()).toEqual([]);

    moveMoney(context, { ...move, unlockConfirmed: true });

    expect(balances().envelopes[ids.leisure]).toBe(300);
    expect(db.select().from(auditLog).all()).toMatchObject([
      { action: 'unlock_envelope', entityId: ids.savings },
    ]);
    expect(db.select().from(envelopes).where(eq(envelopes.id, ids.savings)).get()?.isLocked).toBe(
      true,
    );
  });

  it('refuses to move money from an envelope to itself', () => {
    const { context, ids } = createTestContext();

    expect(
      violationOf(() =>
        moveMoney(context, {
          fromEnvelopeId: ids.leisure,
          toEnvelopeId: ids.leisure,
          amount: 1,
        }),
      ),
    ).toEqual({ code: 'same_envelope' });
  });
});

describe('filling from the monthly targets', () => {
  it('tops up each envelope once per budget month', () => {
    const { context, db, ids, balances, fund, setSetting } = createTestContext();
    const target = (id: string, monthlyTarget: number) =>
      db.update(envelopes).set({ monthlyTarget }).where(eq(envelopes.id, id)).run();
    target(ids.groceries, 600);
    target(ids.transport, 300);
    setSetting('month_start_day', '5');
    fund(ids.unallocated, 700);

    expect(fillFromMonthlyTargets(context)).toBe(700);
    expect(balances().envelopes[ids.groceries]).toBe(600);
    expect(balances().envelopes[ids.transport]).toBe(100);

    fund(ids.unallocated, 1000);
    expect(fillFromMonthlyTargets(context)).toBe(200);
    expect(fillFromMonthlyTargets(context)).toBe(0);
    expect(balances().invariantGap).toBe(0);
  });
});

import { createTestContext } from '@/test/createTestContext';

import { getEntryOptions } from '../entry';
import { moveMoney } from '../envelopes';
import { getHistory } from '../history';
import { getHomeOverview } from '../home';
import { createPlannedExpense } from '../planned';
import { updateCalendarSettings } from '../settings';
import { addExpense, addIncome, addTransfer, deleteTransaction } from '../transactions';

const at = (iso: string) => new Date(iso).getTime();
const december = { kind: 'month', anchor: '2026-12-07' } as const;

/** Money received and spent in November and December. */
function setup() {
  const app = createTestContext();
  const { context, ids } = app;
  const cash = ids.cash;

  addIncome(context, { amount: 100_000, accountId: cash, occurredAt: at('2026-11-30T08:00:00Z') });
  for (const envelopeId of [ids.groceries, ids.transport, ids.savings]) {
    moveMoney(context, {
      fromEnvelopeId: ids.unallocated,
      toEnvelopeId: envelopeId,
      amount: 20_000,
    });
  }
  const spend = (amount: number, envelopeId: string, day: string, note = '') =>
    addExpense(context, {
      amount,
      envelopeId,
      accountId: cash,
      note,
      occurredAt: at(`2026-12-${day}T10:00:00Z`),
    }).id;

  return { ...app, spend };
}

describe('home overview', () => {
  it("shows today's balances and the totals of the chosen month", () => {
    const { db, spend, ids } = setup();
    spend(5_000, ids.groceries, '02');

    const current = getHomeOverview(db, '2026-12-07', 0);
    const previous = getHomeOverview(db, '2026-12-07', -1);

    expect(current).toMatchObject({
      availableToSpend: 35_000,
      unallocated: 40_000,
      income: 0,
      expense: 5_000,
      isNewUser: false,
    });
    expect(previous).toMatchObject({ availableToSpend: 35_000, income: 100_000, expense: 0 });
    expect(current.envelopes.find((envelope) => envelope.id === ids.groceries)).toMatchObject({
      remaining: 15_000,
      usage: 0.25,
    });
    expect(current.envelopes.some((envelope) => envelope.id === ids.unallocated)).toBe(false);
  });

  it('announces the next planned expense', () => {
    const { context, db, ids } = setup();
    const plan = { amount: 1_000, envelopeId: ids.groceries };
    createPlannedExpense(context, { ...plan, dueDate: '2026-12-20', note: 'Later' });
    createPlannedExpense(context, { ...plan, dueDate: '2026-12-12', note: 'Watch' });

    expect(getHomeOverview(db, '2026-12-07', 0).nextPlanned).toMatchObject({ note: 'Watch' });
  });

  it('recognizes a first use', () => {
    const { db } = createTestContext();

    expect(getHomeOverview(db, '2026-12-07', 0).isNewUser).toBe(true);
  });
});

describe('history', () => {
  it('lists the period by day, newest first, with its totals', () => {
    const { context, db, spend, ids } = setup();
    spend(1_000, ids.groceries, '02', 'Bread');
    spend(2_000, ids.transport, '05', 'Taxi');
    deleteTransaction(context, spend(9_000, ids.groceries, '03', 'Deleted'));

    const history = getHistory(db, december, {}, 50);

    expect(history).toMatchObject({ income: 0, expense: 3_000, hasMore: false });
    expect(history.days.map((day) => day.date)).toEqual(['2026-12-05', '2026-12-02']);
    expect(history.days[0].items[0]).toMatchObject({
      note: 'Taxi',
      accountName: 'Espèces',
      envelopeName: 'Transport',
    });
  });

  it('US05: totals match the filters', () => {
    const { context, db, spend, ids } = setup();
    spend(1_000, ids.groceries, '02', 'Bread 100%');
    spend(2_000, ids.transport, '05', 'Taxi');
    addTransfer(context, {
      amount: 500,
      fromAccountId: ids.cash,
      toAccountId: ids.bank,
      occurredAt: at('2026-12-06T10:00:00Z'),
    });
    const expenseWith = (filters: Parameters<typeof getHistory>[2]) =>
      getHistory(db, december, filters, 50).expense;
    const linesWith = (filters: Parameters<typeof getHistory>[2]) =>
      getHistory(db, december, filters, 50).days.flatMap((day) => day.items).length;

    expect(expenseWith({ envelopeId: ids.transport })).toBe(2_000);
    expect(expenseWith({ accountId: ids.bank })).toBe(0);
    // A transfer belongs to the history of both accounts.
    expect(linesWith({ accountId: ids.bank })).toBe(1);
    expect(linesWith({ type: 'transfer' })).toBe(1);
    expect(expenseWith({ search: 'bread' })).toBe(1_000);
    // "%" is looked for as typed, not as "anything".
    expect(linesWith({ search: '100%' })).toBe(1);
    expect(linesWith({ search: '%' })).toBe(1);
    expect(linesWith({ categoryId: 'none' })).toBe(0);
  });

  it('cuts a long list without cutting its totals', () => {
    const { db, spend, ids } = setup();
    ['01', '02', '03'].forEach((day) => spend(100, ids.groceries, day));

    const history = getHistory(db, december, {}, 2);

    expect(history.expense).toBe(300);
    expect(history.hasMore).toBe(true);
    expect(history.days.flatMap((day) => day.items)).toHaveLength(2);
  });

  it('follows the day the budget month starts', () => {
    const { context, db } = setup();

    updateCalendarSettings(context, { monthStartDay: 25 });

    expect(getHistory(db, december, {}, 50)).toMatchObject({
      period: { start: '2026-11-25', end: '2026-12-24' },
      income: 100_000,
    });
  });

  it('keeps calendar settings within their range', () => {
    const { context, db } = setup();

    updateCalendarSettings(context, { monthStartDay: 40, weekStartDay: 0 });

    expect(getHistory(db, december, {}, 1).calendar).toMatchObject({
      monthStartDay: 31,
      weekStartDay: 1,
    });
  });
});

describe('entry options', () => {
  it('offers open envelopes only, "À répartir" last', () => {
    const { db, ids } = setup();

    const { envelopes } = getEntryOptions(db, at('2026-12-07T10:00:00Z'));

    expect(envelopes.map((envelope) => envelope.id)).not.toContain(ids.savings);
    expect(envelopes.at(-1)?.id).toBe(ids.unallocated);
    expect(envelopes[0]).toMatchObject({ id: ids.groceries, balance: 20_000 });
  });

  it('pre-fills with what was used last, even for a back-dated expense', () => {
    const { db, spend, ids } = setup();
    spend(100, ids.groceries, '06');
    spend(100, ids.transport, '01');

    expect(getEntryOptions(db, at('2026-12-07T10:00:00Z'))).toMatchObject({
      defaultEnvelopeId: ids.transport,
      defaultAccountId: ids.cash,
    });
  });

  it('suggests the expenses repeated over the last 90 days', () => {
    const { context, db, spend, ids } = setup();
    spend(500, ids.groceries, '01', 'Bread');
    spend(500, ids.groceries, '02', 'Bread');
    spend(3_000, ids.transport, '01', 'Taxi');
    spend(3_000, ids.transport, '03', 'Taxi');
    spend(3_000, ids.transport, '04', 'Taxi');
    spend(700, ids.groceries, '05', 'Only once');
    for (let i = 0; i < 2; i++) {
      addExpense(context, {
        amount: 900,
        envelopeId: ids.groceries,
        accountId: ids.cash,
        occurredAt: at('2026-06-01T10:00:00Z'),
      });
    }

    const { templates } = getEntryOptions(db, at('2026-12-07T10:00:00Z'));

    expect(templates.map(({ note, amount }) => [note, amount])).toEqual([
      ['Taxi', 3_000],
      ['Bread', 500],
    ]);
  });
});

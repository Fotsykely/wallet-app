import { eq } from 'drizzle-orm';

import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { createTestDatabase } from '@/test/createTestDatabase';

import { allocations, envelopes, settings, transactions } from '../schema';
import { seedDatabase } from '../seed';

const TABLES = [
  'accounts',
  'allocations',
  'audit_log',
  'categories',
  'envelopes',
  'planned_expenses',
  'recurring_rules',
  'settings',
  'transactions',
];

function setup() {
  const { db, sqlite } = createTestDatabase();
  seedDatabase(db);
  const accountId = (sqlite.prepare('SELECT id FROM accounts').get() as { id: string }).id;
  return { db, sqlite, accountId };
}

const expense = (accountId: string) => ({
  id: 'transaction-1',
  type: 'expense' as const,
  amount: 5000,
  accountId,
  envelopeId: UNALLOCATED_ENVELOPE_ID,
  occurredAt: Date.now(),
});

describe('database schema', () => {
  it('creates the nine tables, each with the synchronisation columns', () => {
    const { sqlite } = setup();

    const names = sqlite
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name`,
      )
      .all()
      .map((row) => (row as { name: string }).name);
    expect(names).toEqual(TABLES);

    for (const table of TABLES) {
      const columns = sqlite
        .prepare(`SELECT name FROM pragma_table_info('${table}')`)
        .all()
        .map((row) => (row as { name: string }).name);
      expect(columns).toEqual(
        expect.arrayContaining(['id', 'created_at', 'updated_at', 'deleted_at']),
      );
    }
  });

  it('accepts a valid expense', () => {
    const { db, accountId } = setup();

    db.insert(transactions).values(expense(accountId)).run();

    expect(db.select().from(transactions).all()).toHaveLength(1);
  });

  it.each([
    ['an expense without envelope (R1)', { envelopeId: null }],
    ['a fractional amount (R9)', { amount: 12.5 }],
    ['a zero amount', { amount: 0 }],
    ['a negative amount', { amount: -100 }],
    ['an unknown envelope', { envelopeId: 'missing' }],
    ['a transfer without destination', { type: 'transfer' as const, envelopeId: null }],
  ])('rejects %s', (_case, override) => {
    const { db, accountId } = setup();

    expect(() =>
      db
        .insert(transactions)
        .values({ ...expense(accountId), ...override })
        .run(),
    ).toThrow(/constraint failed/i);
  });

  it('rejects a transfer to the same account or touching an envelope (R8)', () => {
    const { db, accountId } = setup();
    const transfer = { ...expense(accountId), type: 'transfer' as const };

    for (const override of [
      { envelopeId: null, toAccountId: accountId },
      { toAccountId: accountId },
    ]) {
      expect(() =>
        db
          .insert(transactions)
          .values({ ...transfer, ...override })
          .run(),
      ).toThrow(/constraint failed/i);
    }
  });

  it('rejects an allocation from an envelope to itself', () => {
    const { db } = setup();

    expect(() =>
      db
        .insert(allocations)
        .values({
          id: 'allocation-1',
          fromEnvelopeId: UNALLOCATED_ENVELOPE_ID,
          toEnvelopeId: UNALLOCATED_ENVELOPE_ID,
          amount: 100,
          occurredAt: Date.now(),
        })
        .run(),
    ).toThrow(/constraint failed/i);
  });

  it('rejects two settings with the same key', () => {
    const { db } = setup();

    expect(() =>
      db.insert(settings).values({ id: 'other', key: 'currency', value: 'EUR' }).run(),
    ).toThrow(/constraint failed/i);
  });

  it('refreshes updated_at on every update', () => {
    const { db } = setup();
    const before = Date.now();

    db.update(envelopes)
      .set({ name: 'Nourriture' })
      .where(eq(envelopes.id, UNALLOCATED_ENVELOPE_ID))
      .run();

    const row = db.select().from(envelopes).where(eq(envelopes.id, UNALLOCATED_ENVELOPE_ID)).get();
    expect(row?.updatedAt).toBeGreaterThanOrEqual(before);
  });
});

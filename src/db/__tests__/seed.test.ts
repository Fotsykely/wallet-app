import { eq } from 'drizzle-orm';

import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { fr } from '@/i18n/fr';
import { createTestDatabase } from '@/test/createTestDatabase';

import { accounts, categories, envelopes, settings } from '../schema';
import { seedDatabase } from '../seed';

describe('seedDatabase', () => {
  it('creates the starter account, envelopes, category and settings', () => {
    const { db } = createTestDatabase();

    seedDatabase(db);

    expect(db.select().from(accounts).all()).toMatchObject([
      { name: fr.seed.cashAccount, type: 'cash', currency: 'MGA', initialBalance: 0 },
    ]);
    expect(
      db
        .select()
        .from(envelopes)
        .orderBy(envelopes.sortOrder)
        .all()
        .map((envelope) => envelope.name),
    ).toEqual(['À répartir', 'Courses', 'Transport', 'Loisirs', 'Factures', 'Épargne']);
    expect(db.select().from(categories).all()).toMatchObject([{ name: fr.seed.feesCategory }]);
    expect(
      Object.fromEntries(
        db
          .select()
          .from(settings)
          .all()
          .map(({ key, value }) => [key, value]),
      ),
    ).toEqual({
      currency: 'MGA',
      week_start_day: '1',
      month_start_day: '1',
      alert_threshold_percent: '80',
      soft_mode: 'false',
    });
  });

  it('has one system envelope and one locked savings envelope', () => {
    const { db } = createTestDatabase();

    seedDatabase(db);

    const rows = db.select().from(envelopes).all();
    expect(rows.filter((row) => row.isSystem).map((row) => row.id)).toEqual([
      UNALLOCATED_ENVELOPE_ID,
    ]);
    expect(rows.filter((row) => row.isLocked).map((row) => row.name)).toEqual([fr.seed.savings]);
  });

  it('marks starter rows as never edited, so that restored data wins over them', () => {
    const { db } = createTestDatabase();

    seedDatabase(db);

    const rows = [
      ...db.select().from(accounts).all(),
      ...db.select().from(envelopes).all(),
      ...db.select().from(categories).all(),
      ...db.select().from(settings).all(),
    ];
    expect(rows.every((row) => row.updatedAt === 0)).toBe(true);
  });

  it('runs only once: user changes and deletions survive the next launch', () => {
    const { db } = createTestDatabase();
    seedDatabase(db);
    db.update(envelopes)
      .set({ deletedAt: Date.now(), name: 'Renamed' })
      .where(eq(envelopes.name, fr.seed.bills))
      .run();

    seedDatabase(db);

    const rows = db.select().from(envelopes).all();
    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.name === 'Renamed')?.deletedAt).not.toBeNull();
  });
});

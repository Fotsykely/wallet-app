import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from '../migrations/migrations';

describe('upgrading an installed app', () => {
  it('applies the new migrations without losing data', async () => {
    const sqlite = new Database(':memory:');
    // The app's own migrator, on the app's own bundled migrations.
    const db = drizzle(sqlite) as unknown as Parameters<typeof migrate>[0];

    const firstVersion = { ...migrations.journal, entries: migrations.journal.entries.slice(0, 1) };
    await migrate(db, { ...migrations, journal: firstVersion });
    sqlite.exec(`
      INSERT INTO envelopes (id, created_at, updated_at, name, icon, color)
        VALUES ('a', 1, 1, 'A', 'inbox', 'sky'), ('b', 1, 1, 'B', 'inbox', 'sky');
      INSERT INTO allocations
        (id, created_at, updated_at, from_envelope_id, to_envelope_id, amount, occurred_at)
        VALUES ('allocation', 1, 1, 'a', 'b', 500, 1);
    `);

    await migrate(db, migrations);

    expect(sqlite.prepare('SELECT amount, transaction_id FROM allocations').all()).toEqual([
      { amount: 500, transaction_id: null },
    ]);
  });
});

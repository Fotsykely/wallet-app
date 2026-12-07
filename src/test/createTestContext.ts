import { eq } from 'drizzle-orm';

import { accounts, envelopes, settings } from '@/db/schema';
import { seedDatabase } from '@/db/seed';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { RuleError, type RuleViolation } from '@/domain/rules';
import { fr } from '@/i18n/fr';
import { getBalances } from '@/services/balances';
import type { ServiceContext } from '@/services/context';
import { moveMoney } from '@/services/envelopes';
import { addIncome } from '@/services/transactions';

import { createTestDatabase } from './createTestDatabase';

/** A seeded database with a predictable clock and ids, plus a second account. */
export function createTestContext(startAt = Date.parse('2026-12-07T09:00:00Z')) {
  const { db, sqlite } = createTestDatabase();
  seedDatabase(db);

  let time = startAt;
  let lastId = 0;
  // Each reading moves the clock by a millisecond, as successive writes would.
  const context: ServiceContext = {
    db,
    now: () => time++,
    createId: () => `id-${++lastId}`,
  };

  db.insert(accounts)
    .values({
      id: 'bank',
      name: 'Banque',
      type: 'bank',
      currency: 'MGA',
      icon: 'landmark',
      color: 'sky',
      updatedAt: startAt,
    })
    .run();

  const idOf = (name: string) =>
    db.select().from(envelopes).where(eq(envelopes.name, name)).get()!.id;

  const ids = {
    cash: db.select().from(accounts).where(eq(accounts.type, 'cash')).get()!.id,
    bank: 'bank',
    unallocated: UNALLOCATED_ENVELOPE_ID,
    groceries: idOf(fr.seed.groceries),
    transport: idOf(fr.seed.transport),
    leisure: idOf(fr.seed.leisure),
    savings: idOf(fr.seed.savings),
  };

  return {
    context,
    db,
    sqlite,
    ids,
    balances: () => getBalances(db),
    travelTo(timestamp: number) {
      time = timestamp;
    },
    /** Receives money and allocates it to an envelope. */
    fund(envelopeId: string, amount: number) {
      addIncome(context, { amount, accountId: ids.cash });
      if (envelopeId !== ids.unallocated) {
        moveMoney(context, { fromEnvelopeId: ids.unallocated, toEnvelopeId: envelopeId, amount });
      }
    },
    setSetting(key: string, value: string) {
      db.insert(settings)
        .values({ id: `setting-${key}`, key, value, updatedAt: time })
        .onConflictDoUpdate({ target: settings.key, set: { value } })
        .run();
    },
  };
}

/** Runs an operation that a rule must refuse, and returns why. */
export function violationOf(operation: () => unknown): RuleViolation {
  try {
    operation();
  } catch (error) {
    if (error instanceof RuleError) return error.violation;
    throw error;
  }
  throw new Error('The operation was accepted');
}

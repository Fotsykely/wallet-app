import { and, eq, isNull } from 'drizzle-orm';

import { accounts, allocations, envelopes, transactions } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { RuleError } from '@/domain/rules';

import type { ServiceContext } from './context';

const unknown = (id: string) => new RuleError({ code: 'unknown_record', id });

const isActiveEnvelope = and(isNull(envelopes.deletedAt), eq(envelopes.archived, false));

export function listActiveEnvelopes(db: AppDatabase) {
  return db.select().from(envelopes).where(isActiveEnvelope).all();
}

/** An envelope that still exists and is not archived. */
export function requireEnvelope(db: AppDatabase, id: string) {
  const row = db
    .select()
    .from(envelopes)
    .where(and(eq(envelopes.id, id), isActiveEnvelope))
    .get();
  if (!row) throw unknown(id);
  return row;
}

export function requireAccount(db: AppDatabase, id: string) {
  const row = db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, id), isNull(accounts.deletedAt)))
    .get();
  if (!row) throw unknown(id);
  return row;
}

export function requireTransaction(
  db: AppDatabase,
  id: string,
  type?: (typeof transactions.$inferSelect)['type'],
) {
  const row = db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
    .get();
  if (!row || (type && row.type !== type)) throw unknown(id);
  return row;
}

export function insertAllocation(
  { db, now, createId }: ServiceContext,
  values: {
    fromEnvelopeId: string;
    toEnvelopeId: string;
    amount: number;
    occurredAt?: number;
    note?: string;
    transactionId?: string;
  },
): void {
  const timestamp = now();
  db.insert(allocations)
    .values({
      ...values,
      occurredAt: values.occurredAt ?? timestamp,
      id: createId(),
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .run();
}

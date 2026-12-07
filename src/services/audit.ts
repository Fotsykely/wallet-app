import { and, desc, eq, isNull } from 'drizzle-orm';

import { auditLog, envelopes } from '@/db/schema';
import type { AppDatabase } from '@/db/types';

import type { ServiceContext } from './context';

/** R3: what left a locked envelope, or the lock being removed. */
export type UnlockDetails = { amount?: number; toEnvelopeId?: string; permanent?: boolean };

export function recordUnlock(
  { db, now, createId }: ServiceContext,
  envelopeId: string,
  details: UnlockDetails,
): void {
  const timestamp = now();
  db.insert(auditLog)
    .values({
      id: createId(),
      action: 'unlock_envelope',
      entityId: envelopeId,
      details: JSON.stringify(details),
      occurredAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .run();
}

function parseDetails(json: string): UnlockDetails {
  try {
    return JSON.parse(json) as UnlockDetails;
  } catch {
    return {};
  }
}

/** Newest first. */
export function listUnlocks(db: AppDatabase, envelopeId: string) {
  const names = new Map(
    db
      .select({ id: envelopes.id, name: envelopes.name })
      .from(envelopes)
      .all()
      .map(({ id, name }) => [id, name]),
  );
  return db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.action, 'unlock_envelope'),
        eq(auditLog.entityId, envelopeId),
        isNull(auditLog.deletedAt),
      ),
    )
    .orderBy(desc(auditLog.occurredAt))
    .all()
    .map((entry) => {
      const { amount, toEnvelopeId, permanent = false } = parseDetails(entry.details);
      return {
        id: entry.id,
        occurredAt: entry.occurredAt,
        amount,
        toName: names.get(toEnvelopeId ?? ''),
        permanent,
      };
    });
}

import { and, asc, eq, gt, isNull, max, ne } from 'drizzle-orm';

import { readNetAllocations } from '@/db/repositories/balanceTotals';
import { isActiveEnvelope, listActiveEnvelopes } from '@/db/repositories/references';
import { readSettings } from '@/db/repositories/settings';
import { envelopes, plannedExpenses } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import type { Balances } from '@/domain/balances';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { periodBounds, periodContaining, toLocalDate } from '@/domain/periods';
import { assertAmount, cleanName, planMonthlyFill, RuleError, shortfallFor } from '@/domain/rules';

import { recordUnlock } from './audit';
import { getBalances } from './balances';
import { atomically, type ServiceContext } from './context';
import { insertAllocation, requireEnvelope } from './records';

export type EnvelopeInput = {
  name: string;
  icon: string;
  color: string;
  monthlyTarget: number;
  isLocked: boolean;
  rollover: boolean;
  /** Warn when it is nearly empty. */
  notifyThreshold?: boolean;
};

type Confirmation = {
  /** R3: the user confirmed and authenticated. */
  unlockConfirmed?: boolean;
};

function validate(db: AppDatabase, input: EnvelopeInput, id = ''): EnvelopeInput {
  const taken = db
    .select({ name: envelopes.name })
    .from(envelopes)
    .where(and(isActiveEnvelope, ne(envelopes.id, id)))
    .all();
  if (!Number.isSafeInteger(input.monthlyTarget) || input.monthlyTarget < 0) {
    throw new RuleError({ code: 'invalid_amount' });
  }
  return {
    ...input,
    name: cleanName(
      input.name,
      taken.map((envelope) => envelope.name),
    ),
  };
}

/** An envelope the user may change: "À répartir" is part of the app. */
function requireUserEnvelope(db: AppDatabase, id: string) {
  const envelope = requireEnvelope(db, id);
  if (envelope.isSystem) throw new RuleError({ code: 'system_envelope' });
  return envelope;
}

/** A locked envelope cannot pay, and a hidden one cannot be reached. */
function assertNothingPlanned(db: AppDatabase, envelopeId: string): void {
  const planned = db
    .select({ id: plannedExpenses.id })
    .from(plannedExpenses)
    .where(
      and(
        eq(plannedExpenses.envelopeId, envelopeId),
        eq(plannedExpenses.status, 'pending'),
        isNull(plannedExpenses.deletedAt),
      ),
    )
    .limit(1)
    .get();
  if (planned) throw new RuleError({ code: 'has_planned' });
}

export function createEnvelope(context: ServiceContext, input: EnvelopeInput): string {
  return atomically(context, ({ db, now, createId }) => {
    const values = validate(db, input);
    const last = db
      .select({ order: max(envelopes.sortOrder) })
      .from(envelopes)
      .get();
    const id = createId();
    const timestamp = now();
    db.insert(envelopes)
      .values({
        ...values,
        id,
        sortOrder: (last?.order ?? 0) + 1,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    return id;
  });
}

export function updateEnvelope(
  context: ServiceContext,
  id: string,
  input: EnvelopeInput,
  { unlockConfirmed = false }: Confirmation = {},
): void {
  atomically(context, (tx) => {
    const current = requireUserEnvelope(tx.db, id);
    const values = validate(tx.db, input, id);
    if (!current.isLocked && values.isLocked) assertNothingPlanned(tx.db, id);
    if (current.isLocked && !values.isLocked) {
      if (!unlockConfirmed) throw new RuleError({ code: 'envelope_locked', envelopeId: id });
      recordUnlock(tx, id, { permanent: true });
    }
    tx.db
      .update(envelopes)
      .set({ ...values, updatedAt: tx.now() })
      .where(eq(envelopes.id, id))
      .run();
  });
}

/** What is left goes back to "À répartir"; an overdraft is paid from it. */
export function archiveEnvelope(
  context: ServiceContext,
  id: string,
  { unlockConfirmed = false }: Confirmation = {},
): void {
  atomically(context, (tx) => {
    const envelope = requireUserEnvelope(tx.db, id);
    assertNothingPlanned(tx.db, id);

    const balance = getBalances(tx.db).envelopes[id];
    if (balance > 0) {
      if (envelope.isLocked) {
        if (!unlockConfirmed) throw new RuleError({ code: 'envelope_locked', envelopeId: id });
        recordUnlock(tx, id, { amount: balance, toEnvelopeId: UNALLOCATED_ENVELOPE_ID });
      }
      insertAllocation(tx, {
        fromEnvelopeId: id,
        toEnvelopeId: UNALLOCATED_ENVELOPE_ID,
        amount: balance,
      });
    } else if (balance < 0) {
      insertAllocation(tx, {
        fromEnvelopeId: UNALLOCATED_ENVELOPE_ID,
        toEnvelopeId: id,
        amount: -balance,
      });
    }
    tx.db
      .update(envelopes)
      .set({ archived: true, updatedAt: tx.now() })
      .where(eq(envelopes.id, id))
      .run();
  });
}

/** The user's order, which "fill according to the planned amounts" follows. */
export function getEnvelopeOrder(db: AppDatabase): string[] {
  return listActiveEnvelopes(db)
    .filter((envelope) => !envelope.isSystem)
    .map((envelope) => envelope.id);
}

/** Moves an envelope one place up (-1) or down (+1). */
export function reorderEnvelope(context: ServiceContext, id: string, offset: -1 | 1): void {
  atomically(context, (tx) => {
    requireUserEnvelope(tx.db, id);
    const order = getEnvelopeOrder(tx.db);
    const from = order.indexOf(id);
    const to = from + offset;
    if (to < 0 || to >= order.length) return;
    [order[from], order[to]] = [order[to], order[from]];

    order.forEach((envelopeId, index) => {
      tx.db
        .update(envelopes)
        // 0 is "À répartir".
        .set({ sortOrder: index + 1, updatedAt: tx.now() })
        .where(eq(envelopes.id, envelopeId))
        .run();
    });
  });
}

export type MoveMoneyInput = Confirmation & {
  fromEnvelopeId: string;
  toEnvelopeId: string;
  amount: number;
  note?: string;
};

/** Moves money between envelopes ("allocating" when it comes from "À répartir"). */
export function moveMoney(context: ServiceContext, input: MoveMoneyInput): void {
  const { unlockConfirmed = false, ...allocation } = input;
  const { fromEnvelopeId, toEnvelopeId, amount } = allocation;

  atomically(context, (tx) => {
    assertAmount(amount);
    if (fromEnvelopeId === toEnvelopeId) throw new RuleError({ code: 'same_envelope' });
    const source = requireEnvelope(tx.db, fromEnvelopeId);
    requireEnvelope(tx.db, toEnvelopeId);
    if (source.isLocked && !unlockConfirmed) {
      throw new RuleError({ code: 'envelope_locked', envelopeId: source.id });
    }

    // Never more than what is there, even in soft mode.
    const balance = getBalances(tx.db).envelopes[source.id];
    const shortfall = shortfallFor(amount, balance);
    if (shortfall > 0) {
      throw new RuleError({
        code: 'insufficient_funds',
        envelopeId: source.id,
        available: Math.max(0, balance),
        shortfall,
        coverSourceIds: [],
      });
    }

    insertAllocation(tx, allocation);

    // The envelope stays locked: the unlock covers this operation only, and leaves a trace.
    if (source.isLocked) recordUnlock(tx, source.id, { amount, toEnvelopeId });
  });
}

/** What "fill according to the planned amounts" would do now, without doing it. */
export function previewMonthlyFill(db: AppDatabase, now: number, balances?: Balances) {
  const month = periodContaining('month', toLocalDate(now), readSettings(db));
  const allocated = readNetAllocations(db, periodBounds(month));

  const candidates = db
    .select({ id: envelopes.id, name: envelopes.name, monthlyTarget: envelopes.monthlyTarget })
    .from(envelopes)
    .where(and(isActiveEnvelope, eq(envelopes.isSystem, false), gt(envelopes.monthlyTarget, 0)))
    .orderBy(asc(envelopes.sortOrder))
    .all()
    .map((envelope) => ({ ...envelope, allocatedThisPeriod: allocated.get(envelope.id) ?? 0 }));

  const names = new Map(candidates.map(({ id, name }) => [id, name]));
  if (candidates.length === 0) return [];
  const { unallocated } = balances ?? getBalances(db);
  return planMonthlyFill(unallocated, candidates).map((share) => ({
    ...share,
    name: names.get(share.envelopeId)!,
  }));
}

/** Distributes "À répartir" according to the monthly targets. Returns what was allocated. */
export function fillFromMonthlyTargets(context: ServiceContext): number {
  return atomically(context, (tx) => {
    const shares = previewMonthlyFill(tx.db, tx.now());
    for (const share of shares) {
      insertAllocation(tx, {
        fromEnvelopeId: UNALLOCATED_ENVELOPE_ID,
        toEnvelopeId: share.envelopeId,
        amount: share.amount,
      });
    }
    return shares.reduce((total, share) => total + share.amount, 0);
  });
}

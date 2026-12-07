import { readSettings } from '@/db/repositories/settings';
import { settings } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import type { CalendarSettings } from '@/domain/periods';
import { assertIncomeRules, type IncomeRule } from '@/domain/rules';

import { atomically, type ServiceContext } from './context';

export const getSettings = (db: AppDatabase) => readSettings(db);

/** Must run inside a transaction. */
export function writeSetting(
  { db, now, createId }: ServiceContext,
  key: string,
  value: string,
): void {
  const timestamp = now();
  db.insert(settings)
    .values({ id: createId(), key, value, createdAt: timestamp, updatedAt: timestamp })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: timestamp, deletedAt: null },
    })
    .run();
}

const clamp = (value: number, max: number) => Math.min(Math.max(Math.trunc(value), 1), max);

export function updateCalendarSettings(
  context: ServiceContext,
  changes: Partial<CalendarSettings>,
): void {
  const { weekStartDay, monthStartDay } = changes;
  atomically(context, (tx) => {
    if (weekStartDay !== undefined) {
      writeSetting(tx, 'week_start_day', String(clamp(weekStartDay, 7)));
    }
    if (monthStartDay !== undefined) {
      writeSetting(tx, 'month_start_day', String(clamp(monthStartDay, 31)));
    }
  });
}

/** R2: warn instead of blocking an overspend. */
export function setSoftMode(context: ServiceContext, softMode: boolean): void {
  atomically(context, (tx) => writeSetting(tx, 'soft_mode', String(softMode)));
}

/** R5: replaces all the automatic shares of incomes. */
export function setIncomeRules(context: ServiceContext, rules: IncomeRule[]): void {
  assertIncomeRules(rules);
  atomically(context, (tx) => writeSetting(tx, 'income_allocation_rules', JSON.stringify(rules)));
}

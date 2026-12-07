import { isNull } from 'drizzle-orm';

import type { CalendarSettings } from '@/domain/periods';
import { parseIncomeRules, type IncomeRule } from '@/domain/rules';
import { CURRENCIES, type Currency } from '@/domain/types';

import { settings } from '../schema';
import type { AppDatabase } from '../types';

export type AppSettings = CalendarSettings & {
  currency: Currency;
  alertThresholdPercent: number;
  /** R2 only warns instead of blocking. */
  softMode: boolean;
  incomeRules: IncomeRule[];
  /** Start of the last budget month whose leftovers were dealt with. */
  lastRolloverMonth: string;
};

/** Missing or unreadable values (an old or edited backup) fall back to the defaults. */
export function readSettings(db: AppDatabase): AppSettings {
  const values = new Map(
    db
      .select({ key: settings.key, value: settings.value })
      .from(settings)
      .where(isNull(settings.deletedAt))
      .all()
      .map(({ key, value }) => [key, value]),
  );

  const integer = (key: string, min: number, max: number, fallback: number) => {
    const value = Number(values.get(key));
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };

  return {
    currency: CURRENCIES.find((currency) => currency === values.get('currency')) ?? 'MGA',
    weekStartDay: integer('week_start_day', 1, 7, 1),
    monthStartDay: integer('month_start_day', 1, 31, 1),
    alertThresholdPercent: integer('alert_threshold_percent', 1, 100, 80),
    softMode: values.get('soft_mode') === 'true',
    incomeRules: parseIncomeRules(values.get('income_allocation_rules') ?? '[]'),
    lastRolloverMonth: values.get('last_rollover_month') ?? '',
  };
}

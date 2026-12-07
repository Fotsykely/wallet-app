import { and, eq, isNull } from 'drizzle-orm';

import type { CalendarSettings } from '@/domain/periods';
import { parseIncomeRules, type IncomeRule } from '@/domain/rules';
import { CURRENCIES, type Currency } from '@/domain/types';

import { settings } from '../schema';
import type { AppDatabase } from '../types';

export type NotificationSettings = {
  enabled: boolean;
  /** Nearly empty and empty envelopes. */
  envelopes: boolean;
  unallocated: boolean;
  planned: boolean;
  /** Minutes after midnight. */
  reminderMinutes: number;
  /** The user has already been asked once whether to turn them on. */
  offered: boolean;
};

export type AppSettings = CalendarSettings & {
  notifications: NotificationSettings;
  currency: Currency;
  alertThresholdPercent: number;
  /** R2 only warns instead of blocking. */
  softMode: boolean;
  incomeRules: IncomeRule[];
  /** Start of the last budget month whose leftovers were dealt with. */
  lastRolloverMonth: string;
};

export function readSetting(db: AppDatabase, key: string): string | undefined {
  return db
    .select({ value: settings.value })
    .from(settings)
    .where(and(eq(settings.key, key), isNull(settings.deletedAt)))
    .get()?.value;
}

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
    notifications: {
      enabled: values.get('notifications_enabled') === 'true',
      envelopes: values.get('notify_envelopes') !== 'false',
      unallocated: values.get('notify_unallocated') !== 'false',
      planned: values.get('notify_planned') !== 'false',
      reminderMinutes: integer('reminder_minutes', 0, 24 * 60 - 1, 9 * 60),
      offered: values.get('notifications_offered') === 'true',
    },
    currency: CURRENCIES.find((currency) => currency === values.get('currency')) ?? 'MGA',
    weekStartDay: integer('week_start_day', 1, 7, 1),
    monthStartDay: integer('month_start_day', 1, 31, 1),
    alertThresholdPercent: integer('alert_threshold_percent', 1, 100, 80),
    softMode: values.get('soft_mode') === 'true',
    incomeRules: parseIncomeRules(values.get('income_allocation_rules') ?? '[]'),
    lastRolloverMonth: values.get('last_rollover_month') ?? '',
  };
}

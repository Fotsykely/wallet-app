import { readSettings } from '@/db/repositories/settings';
import { settings } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import type { CalendarSettings } from '@/domain/periods';

import { atomically, type ServiceContext } from './context';

const clamp = (value: number, max: number) => Math.min(Math.max(Math.trunc(value), 1), max);

export const getSettings = (db: AppDatabase) => readSettings(db);

export function updateCalendarSettings(
  context: ServiceContext,
  changes: Partial<CalendarSettings>,
): void {
  const { weekStartDay, monthStartDay } = changes;
  const entries: [string, number][] = [];
  if (weekStartDay !== undefined) entries.push(['week_start_day', clamp(weekStartDay, 7)]);
  if (monthStartDay !== undefined) entries.push(['month_start_day', clamp(monthStartDay, 31)]);

  atomically(context, ({ db, now, createId }) => {
    for (const [key, number] of entries) {
      const value = String(number);
      const timestamp = now();
      db.insert(settings)
        .values({ id: createId(), key, value, createdAt: timestamp, updatedAt: timestamp })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value, updatedAt: timestamp, deletedAt: null },
        })
        .run();
    }
  });
}

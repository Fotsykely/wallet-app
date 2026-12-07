import { toLocalDate, type LocalDate } from './periods';
import type { TransactionType } from './types';

export type DatedMovement = { type: TransactionType; amount: number; occurredAt: number };

export type DayGroup<T> = { date: LocalDate; income: number; expense: number; items: T[] };

/** Groups movements by local day. They must already be sorted, newest first. */
export function groupByDay<T extends DatedMovement>(movements: T[]): DayGroup<T>[] {
  const days: DayGroup<T>[] = [];

  for (const movement of movements) {
    const date = toLocalDate(movement.occurredAt);
    let day = days.at(-1);
    if (day?.date !== date) {
      day = { date, income: 0, expense: 0, items: [] };
      days.push(day);
    }
    if (movement.type === 'income') day.income += movement.amount;
    if (movement.type === 'expense') day.expense += movement.amount;
    day.items.push(movement);
  }
  return days;
}

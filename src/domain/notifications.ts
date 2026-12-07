import { addDays, atLocalTime, type LocalDate } from './periods';

export type Reminder = { id: string; kind: 'eve' | 'day'; at: number };

/** iOS keeps at most 64 notifications waiting. */
const MAX_REMINDERS = 60;

/** The day before and the day itself, at the chosen time. Past moments are dropped. */
export function plannedReminders(
  items: { id: string; dueDate: LocalDate }[],
  minutes: number,
  now: number,
): Reminder[] {
  return items
    .flatMap(({ id, dueDate }) => [
      { id, kind: 'eve' as const, at: atLocalTime(addDays(dueDate, -1), minutes) },
      { id, kind: 'day' as const, at: atLocalTime(dueDate, minutes) },
    ])
    .filter((reminder) => reminder.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_REMINDERS);
}

/** Whether an envelope deserves a warning. One nothing was spent from never does. */
export function envelopeAlertOf(
  envelope: { spent: number; remaining: number; usage: number },
  thresholdPercent: number,
): 'low' | 'empty' | null {
  if (envelope.spent === 0) return null;
  if (envelope.remaining <= 0) return 'empty';
  return envelope.usage * 100 >= thresholdPercent ? 'low' : null;
}

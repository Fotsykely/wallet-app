/** A calendar day in the user's time zone, `YYYY-MM-DD`. Sorts correctly as a string. */
export type LocalDate = string;

export type PeriodKind = 'day' | 'week' | 'month' | 'custom';

/** `start` and `end` are both included. */
export type Period = { kind: PeriodKind; start: LocalDate; end: LocalDate };

/** What the user picked. The exact days depend on the calendar settings. */
export type PeriodSelection =
  | { kind: 'day' | 'week' | 'month'; anchor: LocalDate }
  | { kind: 'custom'; start: LocalDate; end: LocalDate };

export type CalendarSettings = {
  /** 1 = Monday … 7 = Sunday. */
  weekStartDay: number;
  /** 1 to 31. A month too short for it starts on its last day. */
  monthStartDay: number;
};

const DAY_IN_MS = 86_400_000;

// Calendar arithmetic is done in UTC, where every day lasts 24 hours, so that daylight saving
// time never shifts a date. Only the conversion to and from timestamps uses the local zone.

function toUtc(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

const fromUtc = (date: Date): LocalDate => date.toISOString().slice(0, 10);

export function addDays(date: LocalDate, count: number): LocalDate {
  return fromUtc(new Date(toUtc(date).getTime() + count * DAY_IN_MS));
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_IN_MS);
}

export function toLocalDate(timestamp: number): LocalDate {
  const date = new Date(timestamp);
  return fromUtc(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())));
}

export function startOfLocalDay(date: LocalDate): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).getTime();
}

/** The day a budget month starts in a calendar month. `monthIndex` may overflow the year. */
function monthStartOf(year: number, monthIndex: number, startDay: number): LocalDate {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return fromUtc(new Date(Date.UTC(year, monthIndex, Math.min(startDay, lastDay))));
}

function budgetMonth(date: LocalDate, startDay: number): Period {
  const utc = toUtc(date);
  const year = utc.getUTCFullYear();
  let month = utc.getUTCMonth();
  if (date < monthStartOf(year, month, startDay)) month -= 1;

  return {
    kind: 'month',
    start: monthStartOf(year, month, startDay),
    end: addDays(monthStartOf(year, month + 1, startDay), -1),
  };
}

export function periodContaining(
  kind: Exclude<PeriodKind, 'custom'>,
  date: LocalDate,
  settings: CalendarSettings,
): Period {
  if (kind === 'day') return { kind, start: date, end: date };
  if (kind === 'month') return budgetMonth(date, settings.monthStartDay);

  const weekday = toUtc(date).getUTCDay() || 7;
  const start = addDays(date, -((weekday - settings.weekStartDay + 7) % 7));
  return { kind, start, end: addDays(start, 6) };
}

export function customPeriod(first: LocalDate, second: LocalDate): Period {
  const [start, end] = [first, second].sort();
  return { kind: 'custom', start, end };
}

/** The period `offset` steps later (or earlier when negative). */
export function shiftPeriod(period: Period, offset: number, settings: CalendarSettings): Period {
  if (period.kind === 'month') {
    const start = toUtc(period.start);
    const shifted = monthStartOf(
      start.getUTCFullYear(),
      start.getUTCMonth() + offset,
      settings.monthStartDay,
    );
    return budgetMonth(shifted, settings.monthStartDay);
  }

  const length = daysBetween(period.start, period.end) + 1;
  return {
    kind: period.kind,
    start: addDays(period.start, offset * length),
    end: addDays(period.end, offset * length),
  };
}

/** Timestamps covering the period: `from` included, `to` excluded. */
export function periodBounds(period: Period): { from: number; to: number } {
  return { from: startOfLocalDay(period.start), to: startOfLocalDay(addDays(period.end, 1)) };
}

export function resolvePeriod(selection: PeriodSelection, settings: CalendarSettings): Period {
  return selection.kind === 'custom'
    ? customPeriod(selection.start, selection.end)
    : periodContaining(selection.kind, selection.anchor, settings);
}

/** Moves the selection to the previous or next period. */
export function stepSelection(
  selection: PeriodSelection,
  offset: number,
  settings: CalendarSettings,
): PeriodSelection {
  const { kind, start, end } = shiftPeriod(resolvePeriod(selection, settings), offset, settings);
  return kind === 'custom' ? { kind, start, end } : { kind, anchor: start };
}

/** A wall clock time on a given day, `minutes` after midnight, in the phone's time zone. */
export function atLocalTime(date: LocalDate, minutes: number): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 0, minutes).getTime();
}

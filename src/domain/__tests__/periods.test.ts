import {
  addDays,
  customPeriod,
  daysBetween,
  periodBounds,
  periodContaining,
  shiftPeriod,
  startOfLocalDay,
  toLocalDate,
} from '../periods';

const settings = { weekStartDay: 1, monthStartDay: 1 };
const startingOn = (monthStartDay: number) => ({ ...settings, monthStartDay });

describe('periods', () => {
  it('covers a single day', () => {
    expect(periodContaining('day', '2026-12-07', settings)).toEqual({
      kind: 'day',
      start: '2026-12-07',
      end: '2026-12-07',
    });
  });

  it.each([
    [1, '2026-12-09', '2026-12-07', '2026-12-13'],
    [1, '2026-12-13', '2026-12-07', '2026-12-13'],
    [7, '2026-12-09', '2026-12-06', '2026-12-12'],
  ])('week starting on day %i around %s', (weekStartDay, date, start, end) => {
    expect(periodContaining('week', date, { ...settings, weekStartDay })).toMatchObject({
      start,
      end,
    });
  });

  it.each([
    [1, '2026-12-07', '2026-12-01', '2026-12-31'],
    [25, '2026-12-07', '2026-11-25', '2026-12-24'],
    [25, '2026-12-25', '2026-12-25', '2027-01-24'],
    [25, '2027-01-03', '2026-12-25', '2027-01-24'],
    [31, '2027-02-10', '2027-01-31', '2027-02-27'],
    [31, '2027-02-28', '2027-02-28', '2027-03-30'],
  ])('budget month starting on day %i around %s', (day, date, start, end) => {
    expect(periodContaining('month', date, startingOn(day))).toMatchObject({ start, end });
  });

  it('moves to the previous and next periods', () => {
    const month = periodContaining('month', '2027-01-31', startingOn(31));
    expect(shiftPeriod(month, 1, startingOn(31))).toMatchObject({ start: '2027-02-28' });
    expect(shiftPeriod(month, -1, startingOn(31))).toMatchObject({
      start: '2026-12-31',
      end: '2027-01-30',
    });

    const week = periodContaining('week', '2026-12-09', settings);
    expect(shiftPeriod(week, -1, settings)).toMatchObject({
      start: '2026-11-30',
      end: '2026-12-06',
    });

    const custom = customPeriod('2026-12-10', '2026-12-01');
    expect(custom).toMatchObject({ start: '2026-12-01', end: '2026-12-10' });
    expect(shiftPeriod(custom, 1, settings)).toMatchObject({
      start: '2026-12-11',
      end: '2026-12-20',
    });
  });

  it('bounds a period with local midnights, across daylight saving time', () => {
    // In Europe/Paris, 28 March 2027 only lasts 23 hours.
    const { from, to } = periodBounds(periodContaining('day', '2027-03-28', settings));

    expect(to - from).toBe(23 * 3_600_000);
    expect(toLocalDate(from)).toBe('2027-03-28');
    expect(toLocalDate(to - 1)).toBe('2027-03-28');
    expect(toLocalDate(to)).toBe('2027-03-29');
  });

  it('counts calendar days, whatever their length', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2026-12-12', '2026-12-07')).toBe(-5);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('keeps a late evening on its local day', () => {
    expect(toLocalDate(startOfLocalDay('2026-12-07') + 23.5 * 3_600_000)).toBe('2026-12-07');
  });
});

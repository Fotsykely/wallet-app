import { groupByDay } from '../history';
import { resolvePeriod, stepSelection } from '../periods';

const at = (iso: string) => new Date(iso).getTime();
const settings = { weekStartDay: 1, monthStartDay: 25 };

describe('grouping by day', () => {
  it('uses the local day, and totals income and spending only', () => {
    const days = groupByDay([
      // 00:30 in Paris is still the previous day in UTC.
      { type: 'expense', amount: 100, occurredAt: at('2026-12-07T00:30:00+01:00') },
      { type: 'transfer', amount: 999, occurredAt: at('2026-12-06T23:30:00+01:00') },
      { type: 'income', amount: 500, occurredAt: at('2026-12-06T08:00:00+01:00') },
      { type: 'expense', amount: 40, occurredAt: at('2026-12-06T07:00:00+01:00') },
    ]);

    expect(days.map(({ date, income, expense }) => ({ date, income, expense }))).toEqual([
      { date: '2026-12-07', income: 0, expense: 100 },
      { date: '2026-12-06', income: 500, expense: 40 },
    ]);
    expect(days[1].items).toHaveLength(3);
  });
});

describe('period selection', () => {
  it('follows the budget month settings', () => {
    const selection = { kind: 'month', anchor: '2026-12-07' } as const;

    expect(resolvePeriod(selection, settings)).toEqual({
      kind: 'month',
      start: '2026-11-25',
      end: '2026-12-24',
    });
    expect(stepSelection(selection, 1, settings)).toEqual({ kind: 'month', anchor: '2026-12-25' });
  });

  it('moves a custom range by its own length', () => {
    const selection = { kind: 'custom', start: '2026-12-01', end: '2026-12-03' } as const;

    expect(stepSelection(selection, -1, settings)).toEqual({
      kind: 'custom',
      start: '2026-11-28',
      end: '2026-11-30',
    });
  });
});

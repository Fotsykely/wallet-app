import { formatCountdown, formatDate, formatDayTitle, formatPeriod } from '../dates';

const today = '2026-12-07';

describe('French dates', () => {
  it('writes days the way people say them', () => {
    expect(formatDate('2026-03-05')).toBe('05/03/2026');
    expect(formatDayTitle(today, today)).toBe('Aujourd’hui');
    expect(formatDayTitle('2026-12-06', today)).toBe('Hier');
    expect(formatDayTitle('2026-12-01', today)).toBe('Mardi 1 décembre');
    expect(formatDayTitle('2025-12-31', today)).toBe('Mercredi 31 décembre 2025');
  });

  it('names a calendar month, and gives the bounds of anything else', () => {
    expect(formatPeriod({ kind: 'month', start: '2026-12-01', end: '2026-12-31' }, today)).toBe(
      'Décembre 2026',
    );
    expect(formatPeriod({ kind: 'month', start: '2026-11-25', end: '2026-12-24' }, today)).toBe(
      '25 nov. – 24 déc.',
    );
    expect(formatPeriod({ kind: 'week', start: '2026-12-28', end: '2027-01-03' }, today)).toBe(
      '28 déc. – 3 janv. 2027',
    );
    expect(formatPeriod({ kind: 'day', start: today, end: today }, today)).toBe('Aujourd’hui');
  });

  it('counts down to a planned expense', () => {
    expect(formatCountdown(today, today)).toBe('Aujourd’hui');
    expect(formatCountdown('2026-12-08', today)).toBe('Demain');
    expect(formatCountdown('2026-12-12', today)).toBe('Dans 5 jours');
    expect(formatCountdown('2026-12-05', today)).toBe('En retard de 2 jours');
  });
});

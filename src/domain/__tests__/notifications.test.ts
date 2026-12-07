import { envelopeAlertOf, plannedReminders } from '../notifications';
import { atLocalTime } from '../periods';

const nineOClock = 9 * 60;

describe('planned reminders', () => {
  it('rings the day before and the day itself', () => {
    const reminders = plannedReminders(
      [{ id: 'a', dueDate: '2026-12-12' }],
      nineOClock,
      atLocalTime('2026-12-07', 0),
    );

    expect(reminders).toEqual([
      { id: 'a', kind: 'eve', at: atLocalTime('2026-12-11', nineOClock) },
      { id: 'a', kind: 'day', at: atLocalTime('2026-12-12', nineOClock) },
    ]);
  });

  it('drops what is already past, and keeps the soonest first', () => {
    const reminders = plannedReminders(
      [
        { id: 'later', dueDate: '2027-01-05' },
        { id: 'today', dueDate: '2026-12-07' },
      ],
      nineOClock,
      atLocalTime('2026-12-07', 8 * 60),
    );

    expect(reminders.map(({ id, kind }) => `${id}:${kind}`)).toEqual([
      'today:day',
      'later:eve',
      'later:day',
    ]);
  });

  it('rings at the same wall clock time across a daylight saving change', () => {
    const at = new Date(atLocalTime('2027-03-28', nineOClock));

    expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([28, 9, 0]);
  });
});

describe('envelope alerts', () => {
  it('warns from the threshold on, then when nothing is left', () => {
    expect(envelopeAlertOf({ spent: 79, remaining: 21, usage: 0.79 }, 80)).toBeNull();
    expect(envelopeAlertOf({ spent: 80, remaining: 20, usage: 0.8 }, 80)).toBe('low');
    expect(envelopeAlertOf({ spent: 100, remaining: 0, usage: 1 }, 80)).toBe('empty');
    expect(envelopeAlertOf({ spent: 120, remaining: -20, usage: 1 }, 80)).toBe('empty');
  });

  it('stays quiet about an envelope never used', () => {
    expect(envelopeAlertOf({ spent: 0, remaining: 0, usage: 0 }, 80)).toBeNull();
  });
});

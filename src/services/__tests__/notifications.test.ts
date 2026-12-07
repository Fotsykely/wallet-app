import { createTestContext } from '@/test/createTestContext';

import { updateEnvelope } from '../envelopes';
import { getReminders, takeAlerts } from '../notifications';
import { createPlannedExpense } from '../planned';
import { setNotificationSettings } from '../settings';
import { addExpense, addIncome } from '../transactions';

const today = '2026-12-07';

function setup() {
  const test = createTestContext();
  test.fund(test.ids.groceries, 1000);
  // The app looks once at start, before anything is switched on.
  takeAlerts(test.context, today);
  setNotificationSettings(test.context, { enabled: true });
  const spend = (amount: number) =>
    addExpense(test.context, {
      amount,
      envelopeId: test.ids.groceries,
      accountId: test.ids.cash,
    });
  return { ...test, spend };
}

describe('alerts', () => {
  it('US20: warns once when the threshold is crossed, then once when empty', () => {
    const { context, spend } = setup();

    spend(700);
    expect(takeAlerts(context, today)).toEqual([]);

    spend(100);
    expect(takeAlerts(context, today)).toMatchObject([
      { kind: 'low', envelopeName: 'Courses', remaining: 200 },
    ]);
    spend(50);
    expect(takeAlerts(context, today)).toEqual([]);

    spend(150);
    expect(takeAlerts(context, today)).toMatchObject([{ kind: 'empty', remaining: 0 }]);
    expect(takeAlerts(context, today)).toEqual([]);
  });

  it('warns again in the next budget month', () => {
    const { context, spend, travelTo } = setup();
    spend(900);
    takeAlerts(context, today);

    travelTo(Date.parse('2027-01-03T09:00:00Z'));
    spend(90);

    expect(takeAlerts(context, '2027-01-03')).toMatchObject([{ kind: 'low' }]);
  });

  it('can be silenced for one envelope', () => {
    const { context, ids, spend } = setup();
    updateEnvelope(context, ids.groceries, {
      name: 'Courses',
      icon: 'shopping-cart',
      color: 'amber',
      monthlyTarget: 0,
      isLocked: false,
      rollover: true,
      notifyThreshold: false,
    });

    spend(1000);

    expect(takeAlerts(context, today)).toEqual([]);
  });

  it('US02: says that an income waits to be allocated, once', () => {
    const { context, ids } = setup();

    addIncome(context, { amount: 5000, accountId: ids.cash });

    expect(takeAlerts(context, today)).toEqual([{ kind: 'unallocated', amount: 5000 }]);
    expect(takeAlerts(context, today)).toEqual([]);
  });

  it('says nothing while switched off, nor later about that time', () => {
    const { context, ids, spend } = setup();
    setNotificationSettings(context, { enabled: false });
    addIncome(context, { amount: 5000, accountId: ids.cash });
    spend(100);
    expect(takeAlerts(context, today)).toEqual([]);

    setNotificationSettings(context, { enabled: true });

    expect(takeAlerts(context, today)).toEqual([]);
  });
});

describe('reminders', () => {
  it('prepares the day before and the day of each planned expense', () => {
    const { context, db, ids } = setup();
    createPlannedExpense(context, {
      amount: 300,
      envelopeId: ids.groceries,
      dueDate: '2026-12-12',
      note: 'Montre',
    });
    const now = Date.parse('2026-12-07T09:00:00Z');

    expect(getReminders(db, now)).toMatchObject([
      { kind: 'eve', title: 'Montre', amount: 300 },
      { kind: 'day', title: 'Montre', amount: 300 },
    ]);

    setNotificationSettings(context, { planned: false });
    expect(getReminders(db, now)).toEqual([]);
  });
});

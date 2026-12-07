import { createTestContext } from '@/test/createTestContext';

import { readSettings } from '../repositories/settings';

describe('readSettings', () => {
  it('reads the seeded defaults', () => {
    const { db } = createTestContext();

    expect(readSettings(db)).toEqual({
      currency: 'MGA',
      weekStartDay: 1,
      monthStartDay: 1,
      alertThresholdPercent: 80,
      softMode: false,
      incomeRules: [],
      lastRolloverMonth: '',
      notifications: {
        enabled: false,
        envelopes: true,
        unallocated: true,
        planned: true,
        reminderMinutes: 540,
        offered: false,
      },
    });
  });

  it('falls back to the defaults when a stored value makes no sense', () => {
    const { db, setSetting } = createTestContext();
    setSetting('currency', 'XXX');
    setSetting('week_start_day', '9');
    setSetting('month_start_day', 'abc');
    setSetting('soft_mode', 'yes');

    expect(readSettings(db)).toMatchObject({
      currency: 'MGA',
      weekStartDay: 1,
      monthStartDay: 1,
      softMode: false,
    });
  });
});

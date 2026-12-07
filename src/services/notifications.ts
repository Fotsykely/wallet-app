import { readPendingPlanned } from '@/db/repositories/planned';
import { readSetting, readSettings } from '@/db/repositories/settings';
import { readLatestIncomeEntry } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { envelopeAlertOf, plannedReminders } from '@/domain/notifications';
import { periodContaining, type LocalDate } from '@/domain/periods';

import { getBalances } from './balances';
import { getEnvelopeSummaries } from './budget';
import { atomically, type ServiceContext } from './context';
import { writeSetting } from './settings';

/** Kept on this phone only: what has already been said. */
const STATE_KEY = 'notification_state';

type State = {
  /** `monthStart:envelopeId:kind`, so that each warning is given once per budget month. */
  sent: string[];
  incomeSeenAt: number | null;
};

export type Alert =
  | { kind: 'low' | 'empty'; envelopeId: string; envelopeName: string; remaining: number }
  | { kind: 'unallocated'; amount: number };

function parseState(json: string | undefined): State {
  try {
    const { sent, incomeSeenAt } = JSON.parse(json ?? '') as State;
    return { sent: Array.isArray(sent) ? sent : [], incomeSeenAt: incomeSeenAt ?? null };
  } catch {
    return { sent: [], incomeSeenAt: null };
  }
}

/** What to say now. Each alert is returned once, then remembered. */
export function takeAlerts(context: ServiceContext, today: LocalDate): Alert[] {
  const { db } = context;
  const settings = readSettings(db);
  const { enabled, envelopes, unallocated } = settings.notifications;
  const stored = readSetting(db, STATE_KEY);
  const state = parseState(stored);
  const alerts: Alert[] = [];
  let { sent } = state;

  // Followed even while silent, so that old incomes are never announced later.
  const latestIncome = readLatestIncomeEntry(db);
  const isNewIncome = state.incomeSeenAt !== null && latestIncome > state.incomeSeenAt;
  if (enabled && unallocated && isNewIncome) {
    const amount = getBalances(db).unallocated;
    if (amount > 0) alerts.push({ kind: 'unallocated', amount });
  }

  if (enabled && envelopes) {
    const month = periodContaining('month', today, settings).start;
    sent = sent.filter((key) => key.startsWith(`${month}:`));
    for (const envelope of getEnvelopeSummaries(db, today)) {
      const kind = envelope.notifyThreshold
        ? envelopeAlertOf(envelope, settings.alertThresholdPercent)
        : null;
      if (!kind || envelope.isLocked) continue;
      const key = `${month}:${envelope.id}:${kind}`;
      if (sent.includes(key)) continue;
      sent = [...sent, key];
      alerts.push({
        kind,
        envelopeId: envelope.id,
        envelopeName: envelope.name,
        remaining: envelope.remaining,
      });
    }
  }

  const next = JSON.stringify({
    sent,
    incomeSeenAt: Math.max(latestIncome, state.incomeSeenAt ?? 0),
  });
  if (next !== stored) atomically(context, (tx) => writeSetting(tx, STATE_KEY, next));
  return alerts;
}

/** Every reminder that should be waiting on the phone right now. */
export function getReminders(db: AppDatabase, now: number) {
  const { currency, notifications } = readSettings(db);
  if (!notifications.enabled || !notifications.planned) return [];

  const items = new Map(readPendingPlanned(db).map((item) => [item.id, item]));
  return plannedReminders([...items.values()], notifications.reminderMinutes, now).map(
    (reminder) => {
      const item = items.get(reminder.id)!;
      return {
        ...reminder,
        title: item.note || item.envelopeName,
        amount: item.amount,
        currency,
      };
    },
  );
}

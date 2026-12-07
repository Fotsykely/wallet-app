import { formatMoney } from '@/domain/money';
import type { LocalDate } from '@/domain/periods';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import type { ServiceContext } from '@/services/context';
import { getReminders, takeAlerts, type Alert } from '@/services/notifications';
import { getSettings } from '@/services/settings';

import { replaceScheduled, showNow, type Message } from './phone';

function alertMessage(alert: Alert, currency: Currency): Message {
  const money = (amount: number) => formatMoney(amount, currency);
  if (alert.kind === 'unallocated') {
    return {
      title: fr.notifications.unallocatedTitle,
      body: fr.notifications.unallocatedBody(money(alert.amount)),
      url: '/budget',
    };
  }
  const { envelopeName, remaining } = alert;
  return {
    title:
      alert.kind === 'low'
        ? fr.notifications.lowTitle(envelopeName)
        : fr.notifications.emptyTitle(envelopeName),
    body:
      remaining < 0
        ? fr.notifications.overdrawnBody(money(-remaining))
        : fr.notifications.remainingBody(money(remaining)),
    url: '/budget',
  };
}

let scheduled: string | null = null;

async function run(context: ServiceContext, today: LocalDate): Promise<void> {
  const reminders = getReminders(context.db, context.now()).map((reminder) => ({
    at: reminder.at,
    title: fr.notifications.plannedTitle[reminder.kind],
    body: `${reminder.title} · ${formatMoney(reminder.amount, reminder.currency)}`,
    url: `/planned/${reminder.id}`,
  }));
  const signature = JSON.stringify(reminders);
  if (signature !== scheduled) {
    await replaceScheduled(reminders);
    scheduled = signature;
  }

  const { currency } = getSettings(context.db);
  for (const alert of takeAlerts(context, today)) await showNow(alertMessage(alert, currency));
}

let queue = Promise.resolve();

/** One at a time: two runs at once would schedule every reminder twice. */
export function syncNotifications(context: ServiceContext, today: LocalDate): Promise<void> {
  queue = queue
    .then(() => run(context, today))
    // A notification that cannot be shown must never disturb the budget.
    .catch((error: unknown) => console.warn('Notifications failed', error));
  return queue;
}

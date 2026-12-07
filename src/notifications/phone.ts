import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { fr } from '@/i18n/fr';

/** Local notifications only: nothing is registered nor sent anywhere. */
const CHANNEL_ID = 'wallet';

export type Message = { title: string; body: string; url: string };

const contentOf = ({ title, body, url }: Message) => ({ title, body, data: { url } });

/** Also shows them while the app is open: that is when an expense empties an envelope. */
export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export const hasPermission = async () => (await Notifications.getPermissionsAsync()).granted;

export async function requestPermission(): Promise<boolean> {
  // Android asks the user only once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: fr.notifications.channel,
    importance: AndroidImportance.DEFAULT,
  });
  if (await hasPermission()) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function replaceScheduled(messages: (Message & { at: number })[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const message of messages) {
    await Notifications.scheduleNotificationAsync({
      content: contentOf(message),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: message.at,
        channelId: CHANNEL_ID,
      },
    });
  }
}

export async function showNow(message: Message): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: contentOf(message),
    trigger: { channelId: CHANNEL_ID },
  });
}

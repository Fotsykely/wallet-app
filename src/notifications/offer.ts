import { Alert } from 'react-native';

import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getSettings, setNotificationSettings } from '@/services/settings';
import { attempt } from '@/ui/attempt';

import { requestPermission } from './phone';

/** Asked once, at the moment it is useful: right after the first planned expense. */
export function offerReminders(): void {
  const { enabled, offered } = getSettings(appContext.db).notifications;
  if (enabled || offered) return;
  attempt(() => setNotificationSettings(appContext, { offered: true }));

  const enable = async () => {
    if (await requestPermission()) {
      attempt(() => setNotificationSettings(appContext, { enabled: true }));
    }
  };
  Alert.alert(fr.notifications.offerTitle, fr.notifications.offerMessage, [
    { text: fr.notifications.later, style: 'cancel' },
    { text: fr.notifications.enable, onPress: () => void enable() },
  ]);
}

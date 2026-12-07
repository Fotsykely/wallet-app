import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { NotificationSettings } from '@/db/repositories/settings';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { atLocalTime } from '@/domain/periods';
import { fr } from '@/i18n/fr';
import { hasPermission, requestPermission } from '@/notifications/phone';
import { appContext } from '@/services/appContext';
import { getSettings, setAlertThreshold, setNotificationSettings } from '@/services/settings';
import { attempt } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Card } from '@/ui/components/Card';
import { DateTimeField } from '@/ui/components/DateTimeField';
import { IconButton } from '@/ui/components/IconButton';
import { SwitchRow } from '@/ui/components/SwitchRow';
import { useToday } from '@/ui/hooks/useToday';
import { spacing } from '@/ui/theme';

const STEP = 5;
const LOWEST = 50;

export function NotificationsCard() {
  const { notifications, alertThresholdPercent } = useDatabaseValue(getSettings);
  const today = useToday();
  const [isBlocked, setBlocked] = useState(false);
  const { enabled, reminderMinutes } = notifications;

  // The permission may have been removed in the phone's settings.
  useEffect(() => {
    if (enabled) void hasPermission().then((granted) => setBlocked(!granted));
  }, [enabled]);

  const change = (changes: Partial<NotificationSettings>) =>
    attempt(() => setNotificationSettings(appContext, changes));

  const toggle = async (value: boolean) => {
    if (value && !(await requestPermission())) return setBlocked(true);
    setBlocked(false);
    change({ enabled: value });
  };

  const threshold = (percent: number) =>
    attempt(() => setAlertThreshold(appContext, Math.min(100, Math.max(LOWEST, percent))));

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.notifications.title}
      </AppText>
      <SwitchRow
        label={fr.notifications.enabled}
        hint={fr.notifications.enabledHint}
        value={enabled}
        onChange={(value) => void toggle(value)}
      />
      {isBlocked && (
        <AppText color="warning" accessibilityLiveRegion="polite">
          {fr.notifications.blocked}
        </AppText>
      )}

      <View style={styles.stepper}>
        <AppText style={styles.label}>{fr.notifications.threshold}</AppText>
        <IconButton
          icon={Minus}
          label={fr.notifications.lowerThreshold}
          disabled={alertThresholdPercent <= LOWEST}
          onPress={() => threshold(alertThresholdPercent - STEP)}
        />
        <AppText variant="subtitle">{fr.notifications.percent(alertThresholdPercent)}</AppText>
        <IconButton
          icon={Plus}
          label={fr.notifications.raiseThreshold}
          disabled={alertThresholdPercent >= 100}
          onPress={() => threshold(alertThresholdPercent + STEP)}
        />
      </View>

      {enabled && (
        <>
          <SwitchRow
            label={fr.notifications.envelopes}
            hint={fr.notifications.envelopesHint}
            value={notifications.envelopes}
            onChange={(envelopes) => change({ envelopes })}
          />
          <SwitchRow
            label={fr.notifications.unallocated}
            hint={fr.notifications.unallocatedHint}
            value={notifications.unallocated}
            onChange={(unallocated) => change({ unallocated })}
          />
          <SwitchRow
            label={fr.notifications.planned}
            hint={fr.notifications.plannedHint}
            value={notifications.planned}
            onChange={(planned) => change({ planned })}
          />
          {notifications.planned && (
            <DateTimeField
              label={fr.notifications.reminderTime}
              mode="time"
              value={atLocalTime(today, reminderMinutes)}
              onChange={(timestamp) => {
                const time = new Date(timestamp);
                change({ reminderMinutes: time.getHours() * 60 + time.getMinutes() });
              }}
            />
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { flex: 1 },
});

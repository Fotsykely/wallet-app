import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import type { CalendarSettings } from '@/domain/periods';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getSettings, updateCalendarSettings } from '@/services/settings';
import { attempt } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { IconButton } from '@/ui/components/IconButton';
import { spacing } from '@/ui/theme';

const update = (changes: Partial<CalendarSettings>) =>
  attempt(() => updateCalendarSettings(appContext, changes));

export function CalendarCard() {
  const { weekStartDay, monthStartDay } = useDatabaseValue(getSettings);

  return (
    <Card style={styles.card}>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.settings.calendar}
      </AppText>
      <ChoiceGroup label={fr.settings.weekStart} wrap>
        {fr.dates.weekdaysShort.map((label, index) => (
          <Chip
            key={label}
            label={label}
            selected={weekStartDay === index + 1}
            onPress={() => update({ weekStartDay: index + 1 })}
          />
        ))}
      </ChoiceGroup>

      <View>
        <AppText variant="caption" color="textMuted">
          {fr.settings.monthStart}
        </AppText>
        <View style={styles.stepper}>
          <IconButton
            icon={Minus}
            label={fr.settings.earlierDay}
            disabled={monthStartDay <= 1}
            onPress={() => update({ monthStartDay: monthStartDay - 1 })}
          />
          <AppText variant="title" accessibilityLiveRegion="polite" style={styles.day}>
            {monthStartDay}
          </AppText>
          <IconButton
            icon={Plus}
            label={fr.settings.laterDay}
            disabled={monthStartDay >= 31}
            onPress={() => update({ monthStartDay: monthStartDay + 1 })}
          />
        </View>
        <AppText variant="caption" color="textMuted">
          {fr.settings.monthStartHint}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  day: { minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Calendar, Clock } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { toLocalDate } from '@/domain/periods';
import { formatDate, formatTime } from '@/i18n/dates';
import { sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';
import { Chip } from './Chip';

type DateTimeFieldProps = {
  label: string;
  mode: 'date' | 'time';
  value: number;
  /** Earliest day that can be picked. */
  minimum?: number;
  onChange: (timestamp: number) => void;
};

export function DateTimeField({ label, mode, value, minimum, onChange }: DateTimeFieldProps) {
  const minimumDate = minimum === undefined ? undefined : new Date(minimum);
  const { colors, isDark } = useTheme();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.ios}>
        <AppText variant="caption" color="textMuted">
          {label}
        </AppText>
        <DateTimePicker
          value={new Date(value)}
          mode={mode}
          minimumDate={minimumDate}
          display="compact"
          themeVariant={isDark ? 'dark' : 'light'}
          accentColor={colors.primary}
          onValueChange={(_event, picked) => onChange(picked.getTime())}
        />
      </View>
    );
  }

  const Icon = mode === 'date' ? Calendar : Clock;
  return (
    <Chip
      label={label}
      detail={mode === 'date' ? formatDate(toLocalDate(value)) : formatTime(value)}
      icon={<Icon size={sizes.iconSm} color={colors.textMuted} />}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: new Date(value),
          mode,
          minimumDate,
          is24Hour: true,
          onValueChange: (_event, picked) => onChange(picked.getTime()),
        })
      }
    />
  );
}

const styles = StyleSheet.create({
  ios: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});

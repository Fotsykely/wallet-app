import { StyleSheet, Switch, View } from 'react-native';

import { sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type SwitchRowProps = {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

export function SwitchRow({ label, hint, value, onChange }: SwitchRowProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText>{label}</AppText>
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
        thumbColor={value ? colors.onPrimary : colors.textMuted}
        style={styles.switch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
  switch: { minHeight: sizes.touchTarget, minWidth: sizes.touchTarget },
});

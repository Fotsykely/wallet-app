import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type ChipProps = {
  label: string;
  /** Second line, such as what is left in an envelope. */
  detail?: string;
  icon?: ReactNode;
  /** Leave undefined for a chip that acts at once instead of being a choice. */
  selected?: boolean;
  onPress: () => void;
};

export function Chip({ label, detail, icon, selected, onPress }: ChipProps) {
  const { colors } = useTheme();
  const isChoice = selected !== undefined;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={isChoice ? 'radio' : 'button'}
      accessibilityState={isChoice ? { checked: selected } : undefined}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      {/* The check never changes the width: choosing must not move the other chips. */}
      {(icon || isChoice) && (
        <View style={styles.leading}>
          {icon}
          {selected && (
            <View style={icon ? [styles.badge, { backgroundColor: colors.primary }] : undefined}>
              <Check
                size={icon ? sizes.iconSm - spacing.xs : sizes.iconSm}
                color={icon ? colors.onPrimary : colors.primary}
              />
            </View>
          )}
        </View>
      )}
      <View>
        <AppText variant="caption">{label}</AppText>
        {detail && (
          <AppText variant="caption" color="textMuted" style={styles.detail}>
            {detail}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  leading: { minWidth: sizes.iconSm, alignItems: 'center' },
  badge: {
    position: 'absolute',
    right: -spacing.xs,
    bottom: -spacing.xs / 2,
    padding: spacing.xs / 2,
    borderRadius: radius.pill,
  },
  detail: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },
});

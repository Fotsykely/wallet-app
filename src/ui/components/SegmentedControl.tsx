import { Pressable, StyleSheet, View } from 'react-native';

import { radius, sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.track, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            // The track's padding is part of the touch target: 48 dp in all.
            hitSlop={spacing.xs}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={option.label}
            style={({ pressed }) => [
              styles.segment,
              isSelected && { backgroundColor: colors.primarySoft },
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant="caption"
              color={isSelected ? 'primary' : 'textMuted'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: {
    flex: 1,
    minHeight: sizes.touchTarget - spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  pressed: { opacity: 0.7 },
});

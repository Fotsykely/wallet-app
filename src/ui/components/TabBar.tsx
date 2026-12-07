import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: sizes.tabBarHeight + insets.bottom,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const isFocused = state.index === index;
        const color = isFocused ? colors.primary : colors.textMuted;

        const handlePress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) navigateToTab(route.key);
        };

        return (
          <Pressable
            key={route.key}
            onPress={handlePress}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={label}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View style={[styles.indicator, isFocused && { backgroundColor: colors.primarySoft }]}>
              {options.tabBarIcon?.({ focused: isFocused, color, size: sizes.iconLg })}
            </View>
            <AppText
              variant="caption"
              color={isFocused ? 'primary' : 'textMuted'}
              numberOfLines={1}
              // The bar has a fixed height: cap scaling so labels never get clipped.
              maxFontSizeMultiplier={1.2}
              style={styles.label}
            >
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: {
    flex: 1,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs / 2,
  },
  pressed: { opacity: 0.6 },
  indicator: {
    width: 56,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12, lineHeight: 16 },
});

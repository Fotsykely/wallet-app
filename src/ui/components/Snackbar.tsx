import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSnackbar } from '@/stores/snackbar';
import { radius, sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

/** The delay the specification gives to undo a deletion. */
const VISIBLE_MS = 5000;

/** Sits beside the "+" button, above the tab bar. */
export function Snackbar() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const snack = useSnackbar((state) => state.snack);
  const hide = useSnackbar((state) => state.hide);

  useEffect(() => {
    if (!snack) return;
    const timer = setTimeout(hide, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [snack, hide]);

  if (!snack) return null;
  const { message, action } = snack;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.snackbar,
        {
          bottom: sizes.tabBarHeight + insets.bottom + spacing.lg,
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <AppText variant="caption" style={styles.message}>
        {message}
      </AppText>
      {action && (
        <Pressable
          onPress={() => {
            hide();
            action.run();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <AppText variant="subtitle" color="primary">
            {action.label}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  snackbar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg + sizes.fab + spacing.md,
    minHeight: sizes.fab,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 4,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  message: { flex: 1, paddingVertical: spacing.sm },
  action: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  pressed: { opacity: 0.6 },
});

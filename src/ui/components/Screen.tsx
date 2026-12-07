import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type ScreenProps = { title?: string; children: ReactNode };

export function Screen({ title, children }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
    >
      {title && (
        <AppText variant="headline" accessibilityRole="header">
          {title}
        </AppText>
      )}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    // Keeps the last element clear of the floating "+" button.
    paddingBottom: sizes.fab + spacing.xl,
  },
});

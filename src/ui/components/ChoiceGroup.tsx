import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { spacing } from '@/ui/theme';

import { AppText } from './AppText';

type ChoiceGroupProps = {
  label: string;
  /** Wraps on several lines instead of scrolling sideways. */
  wrap?: boolean;
  children: ReactNode;
};

/** A labelled row of chips. */
export function ChoiceGroup({ label, wrap = false, children }: ChoiceGroupProps) {
  return (
    <View style={styles.group}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      {wrap ? (
        <View style={[styles.row, styles.wrap]}>{children}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.row}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexWrap: 'wrap' },
});

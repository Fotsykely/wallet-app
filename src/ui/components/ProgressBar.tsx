import { StyleSheet, View } from 'react-native';

import { radius, useTheme, type ColorToken } from '@/ui/theme';

/** Decorative: the amount next to it carries the information. */
export function ProgressBar({ value, color }: { value: number; color: ColorToken }) {
  const { colors } = useTheme();
  const width = `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%` as const;

  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceRaised }]}>
      <View style={[styles.fill, { width, backgroundColor: colors[color] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});

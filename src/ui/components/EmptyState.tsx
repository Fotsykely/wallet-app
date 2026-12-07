import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type EmptyStateProps = { icon: LucideIcon; title: string; description: string };

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
        <Icon size={32} color={colors.primary} />
      </View>
      <AppText variant="title" style={styles.centered}>
        {title}
      </AppText>
      <AppText color="textMuted" style={styles.centered}>
        {description}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { textAlign: 'center' },
});

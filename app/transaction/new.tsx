import { router } from 'expo-router';
import { Keyboard, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fr } from '@/i18n/fr';
import { AppText } from '@/ui/components/AppText';
import { EmptyState } from '@/ui/components/EmptyState';
import { sizes, spacing, useTheme } from '@/ui/theme';

export default function NewTransactionScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {fr.newTransaction.title}
        </AppText>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={fr.actions.close}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <X size={sizes.iconLg} color={colors.text} />
        </Pressable>
      </View>
      <EmptyState
        icon={Keyboard}
        title={fr.newTransaction.comingSoonTitle}
        description={fr.newTransaction.comingSoonDescription}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
  },
  close: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});

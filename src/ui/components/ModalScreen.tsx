import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fr } from '@/i18n/fr';
import { sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type ModalScreenProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Stays above the keyboard. */
  footer?: ReactNode;
};

/** A screen opened over the tabs, with a close button. */
export function ModalScreen({ title, onClose, children, footer }: ModalScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: insets.bottom + spacing.sm,
        },
      ]}
    >
      <View style={styles.header}>
        <IconButton icon={X} label={fr.actions.close} onPress={onClose} />
        <AppText variant="subtitle" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        <View style={styles.spacer} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs },
  title: { flex: 1, textAlign: 'center' },
  spacer: { width: sizes.touchTarget },
  content: { flexGrow: 1, gap: spacing.lg, padding: spacing.lg },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
});

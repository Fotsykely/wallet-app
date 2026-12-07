import { Scale, SearchX, Trash2, X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fr } from '@/i18n/fr';
import type { StoredTransaction } from '@/services/entry';
import { Button } from '@/ui/components/Button';
import { EmptyState } from '@/ui/components/EmptyState';
import { IconButton } from '@/ui/components/IconButton';
import { spacing, useTheme } from '@/ui/theme';

import { deleteWithUndo } from './announce';

type ReadOnlyTransactionProps = { transaction?: StoredTransaction; onClose: () => void };

/** A balance adjustment (it can only be deleted), or a transaction that is gone. */
export function ReadOnlyTransaction({ transaction, onClose }: ReadOnlyTransactionProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <IconButton icon={X} label={fr.actions.close} onPress={onClose} />
      <EmptyState
        icon={transaction ? Scale : SearchX}
        title={transaction ? fr.types[transaction.type] : fr.form.notFound}
        description={transaction ? fr.form.adjustmentHint : ''}
      />
      {transaction && (
        <Button
          variant="secondary"
          icon={Trash2}
          label={fr.actions.delete}
          style={styles.delete}
          onPress={() => {
            if (deleteWithUndo(transaction.id)) onClose();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing.xs },
  delete: { marginHorizontal: spacing.md },
});

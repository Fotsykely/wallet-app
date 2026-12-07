import { Delete } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import type { AmountKey } from '@/domain/amountInput';
import { currencyDecimals } from '@/domain/money';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import { haptic } from '@/ui/haptics';
import { radius, sizes, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

type KeypadProps = {
  /** Omit for digits only (a PIN). */
  currency?: Currency;
  onKey: (key: AmountKey) => void;
  /** Long press on the erase key. */
  onClear: () => void;
};

const labels: Partial<Record<AmountKey, string>> = {
  delete: fr.form.eraseKey,
  ',': fr.form.commaKey,
};

export function Keypad({ currency, onKey, onClear }: KeypadProps) {
  const { colors } = useTheme();
  // Ariary amounts have many zeros; euro needs a comma.
  const extra = currency ? (currencyDecimals(currency) > 0 ? ',' : '000') : null;
  const rows: (AmountKey | null)[][] = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    [extra, '0', 'delete'],
  ];

  return (
    <View style={styles.keypad}>
      {rows.map((row) => (
        <View key={row[1]} style={styles.row}>
          {row.map((key) =>
            key === null ? (
              <View key="blank" style={styles.blank} />
            ) : (
              <Pressable
                key={key}
                onPress={() => {
                  haptic('key');
                  onKey(key);
                }}
                onLongPress={key === 'delete' ? onClear : undefined}
                accessibilityRole="button"
                accessibilityLabel={labels[key] ?? key}
                style={({ pressed }) => [
                  styles.key,
                  { backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
                ]}
              >
                {key === 'delete' ? (
                  <Delete size={sizes.iconLg} color={colors.text} />
                ) : (
                  <AppText variant="title" maxFontSizeMultiplier={1.4}>
                    {key}
                  </AppText>
                )}
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keypad: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.xs },
  blank: { flex: 1 },
  key: {
    flex: 1,
    height: sizes.keypadKey,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
});

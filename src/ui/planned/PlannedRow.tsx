import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PlannedLine } from '@/db/repositories/planned';
import { formatMoney } from '@/domain/money';
import type { LocalDate } from '@/domain/periods';
import type { Currency } from '@/domain/types';
import { formatCountdown, formatDate } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { AppText } from '@/ui/components/AppText';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Money } from '@/ui/components/Money';
import { sizes, spacing, type ColorToken } from '@/ui/theme';

type PlannedRowProps = { item: PlannedLine; currency: Currency; today: LocalDate };

/** One planned expense; touching it opens what can be done with it. */
export function PlannedRow({ item, currency, today }: PlannedRowProps) {
  const title = item.note || item.envelopeName;
  const when = `${formatCountdown(item.dueDate, today)} · ${formatDate(item.dueDate)}`;
  // The countdown says it in words; the color only backs it up.
  const color: ColorToken =
    item.dueDate < today ? 'expense' : item.dueDate === today ? 'warning' : 'textMuted';

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/planned/[id]', params: { id: item.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${formatMoney(item.amount, currency)}, ${when}`}
      accessibilityHint={fr.planned.hint}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ItemIcon icon={item.envelopeIcon} color={item.envelopeColor} />
      <View style={styles.text}>
        <AppText numberOfLines={1}>{title}</AppText>
        <AppText variant="caption" color={color}>
          {when}
        </AppText>
      </View>
      <Money variant="subtitle" amount={item.amount} currency={currency} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  text: { flex: 1 },
  pressed: { opacity: 0.6 },
});

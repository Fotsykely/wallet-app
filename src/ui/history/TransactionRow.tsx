import { ArrowDownLeft, ArrowRightLeft, Scale } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TransactionLine } from '@/db/repositories/transactions';
import { formatMoney } from '@/domain/money';
import type { Currency } from '@/domain/types';
import { formatTime } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { AppText } from '@/ui/components/AppText';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { radius, sizes, spacing, useTheme, type ColorToken } from '@/ui/theme';

function describe(line: TransactionLine) {
  const { type, note, accountName, toAccountName, envelopeName, categoryName } = line;
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');

  if (type === 'transfer') {
    return {
      title: note || fr.types.transfer,
      detail: `${accountName} → ${toAccountName}`,
    };
  }
  if (type === 'expense') {
    return {
      title: note || envelopeName || fr.types.expense,
      detail: join(note ? envelopeName : null, categoryName, accountName),
    };
  }
  return { title: note || fr.types[type], detail: join(categoryName, accountName) };
}

const amountStyles: Record<TransactionLine['type'], { sign: string; color: ColorToken }> = {
  income: { sign: '+', color: 'income' },
  adjustment_in: { sign: '+', color: 'income' },
  expense: { sign: '−', color: 'text' },
  adjustment_out: { sign: '−', color: 'text' },
  transfer: { sign: '', color: 'textMuted' },
};

type TransactionRowProps = {
  line: TransactionLine;
  currency: Currency;
  onPress: () => void;
};

export function TransactionRow({ line, currency, onPress }: TransactionRowProps) {
  const { colors } = useTheme();
  const { title, detail } = describe(line);
  const { sign, color } = amountStyles[line.type];
  const amount = `${sign}${formatMoney(line.amount, currency)}`;
  const Icon =
    line.type === 'income' ? ArrowDownLeft : line.type === 'transfer' ? ArrowRightLeft : Scale;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}, ${detail}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {line.type === 'expense' ? (
        <ItemIcon icon={line.envelopeIcon} color={line.envelopeColor} />
      ) : (
        <View style={[styles.badge, { backgroundColor: colors.surfaceRaised }]}>
          <Icon
            size={sizes.iconMd}
            color={line.type === 'income' ? colors.income : colors.textMuted}
          />
        </View>
      )}
      <View style={styles.body}>
        <AppText numberOfLines={1}>{title}</AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {detail} · {formatTime(line.occurredAt)}
        </AppText>
      </View>
      <AppText variant="subtitle" color={color} style={styles.amount}>
        {amount}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  amount: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
});

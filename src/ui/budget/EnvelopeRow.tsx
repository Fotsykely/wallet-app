import { Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '@/domain/money';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import type { EnvelopeSummary } from '@/services/budget';
import { AppText } from '@/ui/components/AppText';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Money } from '@/ui/components/Money';
import { ProgressBar } from '@/ui/components/ProgressBar';
import { sizes, spacing, useTheme, type ColorToken } from '@/ui/theme';

/** Words as well as color: color alone would not be enough. */
function statusOf(envelope: EnvelopeSummary, thresholdPercent: number) {
  const { isLocked, remaining, usage } = envelope;
  const status = (label: string, color: ColorToken) => ({ label, color });

  if (isLocked) return status(fr.home.locked, 'locked');
  if (remaining < 0) return status(fr.home.overdrawn, 'expense');
  if (usage >= 1) return status(fr.home.empty, 'expense');
  if (usage * 100 >= thresholdPercent) return status(fr.home.nearlyEmpty, 'warning');
  return null;
}

type EnvelopeRowProps = {
  envelope: EnvelopeSummary;
  currency: Currency;
  alertThresholdPercent: number;
  /** Spending and planned amount, on the budget screen. */
  showsDetails?: boolean;
  hint: string;
  onPress: () => void;
};

export function EnvelopeRow({
  envelope,
  currency,
  alertThresholdPercent,
  showsDetails = false,
  hint,
  onPress,
}: EnvelopeRowProps) {
  const { colors } = useTheme();
  const { name, icon, color, isLocked, remaining, usage } = envelope;
  const status = statusOf(envelope, alertThresholdPercent);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[name, formatMoney(remaining, currency), status?.label]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ItemIcon icon={icon} color={color} />
      <View style={styles.body}>
        <View style={styles.line}>
          <AppText style={styles.name} numberOfLines={1}>
            {name}
          </AppText>
          <Money variant="subtitle" amount={remaining} currency={currency} />
        </View>
        {!isLocked && <ProgressBar value={usage} color={status?.color ?? 'primary'} />}
        {showsDetails && !isLocked && (
          <AppText variant="caption" color="textMuted">
            {fr.budget.spent(formatMoney(envelope.spent, currency))}
          </AppText>
        )}
        {showsDetails && envelope.monthlyTarget > 0 && (
          <AppText variant="caption" color="textMuted">
            {fr.budget.target(formatMoney(envelope.monthlyTarget, currency))}
          </AppText>
        )}
        {status && (
          <View style={styles.status}>
            {isLocked && <Lock size={sizes.iconSm} color={colors.locked} />}
            <AppText variant="caption" color={status.color}>
              {status.label}
            </AppText>
          </View>
        )}
      </View>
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
  body: { flex: 1, gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.6 },
});

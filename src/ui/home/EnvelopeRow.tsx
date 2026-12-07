import { Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '@/domain/money';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import type { HomeOverview } from '@/services/home';
import { AppText } from '@/ui/components/AppText';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Money } from '@/ui/components/Money';
import { ProgressBar } from '@/ui/components/ProgressBar';
import { sizes, spacing, useTheme, type ColorToken } from '@/ui/theme';

type Envelope = HomeOverview['envelopes'][number];

/** Words as well as color: color alone would not be enough. */
function statusOf(envelope: Envelope, thresholdPercent: number) {
  const { isLocked, remaining, usage } = envelope;
  const status = (label: string, color: ColorToken) => ({ label, color });

  if (isLocked) return status(fr.home.locked, 'locked');
  if (remaining < 0) return status(fr.home.overdrawn, 'expense');
  if (usage >= 1) return status(fr.home.empty, 'expense');
  if (usage * 100 >= thresholdPercent) return status(fr.home.nearlyEmpty, 'warning');
  return null;
}

type EnvelopeRowProps = {
  envelope: Envelope;
  currency: Currency;
  alertThresholdPercent: number;
  onPress: () => void;
};

export function EnvelopeRow({
  envelope,
  currency,
  alertThresholdPercent,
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
      accessibilityHint={fr.home.envelopeHint}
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

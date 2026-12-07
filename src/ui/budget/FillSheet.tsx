import { StyleSheet, View } from 'react-native';

import { formatMoney } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import type { BudgetOverview } from '@/services/budget';
import { fillFromMonthlyTargets } from '@/services/envelopes';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Money } from '@/ui/components/Money';
import { haptic } from '@/ui/haptics';
import { useAuthorization } from '@/ui/security/useAuthorization';
import { spacing } from '@/ui/theme';

type FillSheetProps = { overview: BudgetOverview; onClose: () => void };

/** Shows what "fill according to the planned amounts" will do before doing it. */
export function FillSheet({ overview, onClose }: FillSheetProps) {
  const { currency, fill, envelopes } = overview;
  const { ensureProtection, sheet } = useAuthorization();
  const total = fill.reduce((sum, share) => sum + share.amount, 0);
  const lockedIds = new Set(envelopes.filter((e) => e.isLocked).map((e) => e.id));

  const confirm = async () => {
    if (fill.some((share) => lockedIds.has(share.envelopeId)) && !(await ensureProtection())) {
      return;
    }
    const outcome = attempt(() => fillFromMonthlyTargets(appContext));
    useSnackbar.getState().show({
      message: outcome.ok
        ? fr.budget.filled(formatMoney(outcome.value, currency))
        : errorMessage(outcome.violation),
    });
    haptic(outcome.ok ? 'success' : 'reject');
    onClose();
  };

  return (
    <BottomSheet title={fr.budget.fillTitle} onClose={onClose}>
      {fill.map((share) => (
        <View key={share.envelopeId} accessible style={styles.line}>
          <AppText style={styles.name}>{share.name}</AppText>
          <Money variant="subtitle" sign="+" amount={share.amount} currency={currency} />
        </View>
      ))}
      <Button
        label={fr.budget.fillConfirm(formatMoney(total, currency))}
        onPress={() => void confirm()}
      />
      <Button variant="ghost" label={fr.actions.cancel} onPress={onClose} />
      {sheet}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: spacing.md },
  name: { flex: 1 },
});

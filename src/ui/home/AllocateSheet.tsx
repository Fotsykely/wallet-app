import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { amountToInput, pressAmountKey } from '@/domain/amountInput';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { formatAmountInput, formatMoney, parseAmount } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { moveMoney } from '@/services/envelopes';
import type { HomeOverview } from '@/services/home';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Keypad } from '@/ui/components/Keypad';
import { haptic } from '@/ui/haptics';

type AllocateSheetProps = {
  overview: HomeOverview;
  initialEnvelopeId: string;
  onClose: () => void;
};

/** Moves money from "À répartir" into an envelope. */
export function AllocateSheet({ overview, initialEnvelopeId, onClose }: AllocateSheetProps) {
  const { currency, unallocated, envelopes } = overview;
  const [envelopeId, setEnvelopeId] = useState(initialEnvelopeId);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const envelope = envelopes.find((candidate) => candidate.id === envelopeId);
  const amount = parseAmount(input, currency) ?? 0;

  const type = (value: string) => {
    setError(null);
    setInput(value);
  };

  const allocate = () => {
    if (!envelope) return;
    const move = { fromEnvelopeId: UNALLOCATED_ENVELOPE_ID, toEnvelopeId: envelope.id, amount };
    const outcome = attempt(() => moveMoney(appContext, move));
    if (!outcome.ok) {
      haptic('reject');
      setError(errorMessage(outcome.violation));
      return;
    }
    haptic('success');
    useSnackbar.getState().show({
      message: fr.allocate.done(formatMoney(amount, currency), envelope.name),
      // Taking money back out of locked savings needs an unlock: no shortcut here.
      action: envelope.isLocked
        ? undefined
        : {
            label: fr.actions.undo,
            run: () =>
              attempt(() =>
                moveMoney(appContext, {
                  fromEnvelopeId: envelope.id,
                  toEnvelopeId: UNALLOCATED_ENVELOPE_ID,
                  amount,
                }),
              ),
          },
    });
    onClose();
  };

  if (unallocated <= 0) {
    return (
      <BottomSheet title={fr.allocate.title} onClose={onClose}>
        <AppText>{fr.allocate.nothing}</AppText>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title={fr.allocate.title} onClose={onClose}>
      <AppText color="textMuted">
        {fr.allocate.available(formatMoney(unallocated, currency))}
      </AppText>
      <ChoiceGroup label={fr.allocate.to}>
        {envelopes.map((candidate) => (
          <Chip
            key={candidate.id}
            label={candidate.name}
            detail={formatMoney(candidate.remaining, currency)}
            icon={<ItemIcon icon={candidate.icon} color={candidate.color} />}
            selected={candidate.id === envelopeId}
            onPress={() => setEnvelopeId(candidate.id)}
          />
        ))}
      </ChoiceGroup>
      <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit style={styles.amount}>
        {formatAmountInput(input, currency)}
      </AppText>
      <Button
        variant="ghost"
        label={fr.allocate.all}
        onPress={() => type(amountToInput(unallocated, currency))}
      />
      {error && (
        <AppText color="expense" accessibilityLiveRegion="assertive">
          {error}
        </AppText>
      )}
      <Keypad
        currency={currency}
        onKey={(key) => type(pressAmountKey(input, key, currency))}
        onClear={() => type('')}
      />
      <Button label={fr.allocate.confirm} disabled={amount === 0 || !envelope} onPress={allocate} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amount: { textAlign: 'center', fontVariant: ['tabular-nums'] },
});

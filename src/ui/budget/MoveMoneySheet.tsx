import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { amountToInput, pressAmountKey } from '@/domain/amountInput';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { formatAmountInput, formatMoney, parseAmount } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import type { BudgetOverview } from '@/services/budget';
import { moveMoney } from '@/services/envelopes';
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
import { useAuthorization } from '@/ui/security/useAuthorization';

type MoveMoneySheetProps = {
  overview: BudgetOverview;
  initialFromId: string;
  initialToId: string;
  onClose: () => void;
};

/** Moves money between envelopes; from "À répartir", it is called allocating. */
export function MoveMoneySheet({
  overview,
  initialFromId,
  initialToId,
  onClose,
}: MoveMoneySheetProps) {
  const { currency, unallocated, envelopes } = overview;
  const { authorize, ensureProtection, sheet } = useAuthorization();
  const [fromId, setFromId] = useState(initialFromId);
  const [toId, setToId] = useState(initialToId);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const choices = [
    {
      id: UNALLOCATED_ENVELOPE_ID,
      name: fr.home.unallocated,
      icon: 'inbox',
      color: 'emerald',
      isLocked: false,
      remaining: unallocated,
    },
    ...envelopes,
  ];
  const from = choices.find((choice) => choice.id === fromId)!;
  const to = choices.find((choice) => choice.id === toId && choice.id !== fromId);
  const amount = parseAmount(input, currency) ?? 0;
  const isAllocation = fromId === UNALLOCATED_ENVELOPE_ID;

  const type = (value: string) => {
    setError(null);
    setInput(value);
  };

  const refuse = (message: string) => {
    haptic('reject');
    setError(message);
  };

  const confirm = async () => {
    if (!to) return;
    // Checked before asking for the code, not after.
    if (amount > from.remaining) return refuse(fr.errors.insufficient_funds);
    if (to.isLocked && !(await ensureProtection())) return;
    if (from.isLocked && !(await authorize())) return;

    const move = { fromEnvelopeId: from.id, toEnvelopeId: to.id, amount };
    const outcome = attempt(() =>
      moveMoney(appContext, { ...move, unlockConfirmed: from.isLocked }),
    );
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));

    haptic('success');
    useSnackbar.getState().show({
      message: fr.move.done(formatMoney(amount, currency), to.name),
      // Taking money back out of locked savings needs an unlock: no shortcut here.
      action:
        from.isLocked || to.isLocked
          ? undefined
          : {
              label: fr.actions.undo,
              run: () =>
                attempt(() =>
                  moveMoney(appContext, {
                    fromEnvelopeId: to.id,
                    toEnvelopeId: from.id,
                    amount,
                  }),
                ),
            },
    });
    onClose();
  };

  const chips = (list: typeof choices, selectedId: string, select: (id: string) => void) =>
    list.map((choice) => (
      <Chip
        key={choice.id}
        label={choice.name}
        detail={formatMoney(choice.remaining, currency)}
        icon={<ItemIcon icon={choice.icon} color={choice.color} />}
        selected={choice.id === selectedId}
        onPress={() => {
          setError(null);
          select(choice.id);
        }}
      />
    ));

  return (
    <BottomSheet title={isAllocation ? fr.move.allocateTitle : fr.move.title} onClose={onClose}>
      <ChoiceGroup label={fr.move.from}>{chips(choices, fromId, setFromId)}</ChoiceGroup>
      <ChoiceGroup label={fr.move.to}>
        {chips(
          choices.filter((choice) => choice.id !== fromId),
          toId,
          setToId,
        )}
      </ChoiceGroup>
      {isAllocation && unallocated <= 0 && <AppText>{fr.move.nothingToAllocate}</AppText>}
      {from.isLocked && <AppText color="locked">{fr.move.lockedSource}</AppText>}
      {to?.isLocked && <AppText color="locked">{fr.move.lockedTarget}</AppText>}

      <AppText variant="display" numberOfLines={1} adjustsFontSizeToFit style={styles.amount}>
        {formatAmountInput(input, currency)}
      </AppText>
      {from.remaining > 0 && (
        <Button
          variant="ghost"
          label={fr.move.all}
          onPress={() => type(amountToInput(from.remaining, currency))}
        />
      )}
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
      <Button
        label={isAllocation ? fr.move.allocate : fr.move.confirm}
        disabled={amount === 0 || !to}
        onPress={() => void confirm()}
      />
      {sheet}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amount: { textAlign: 'center', fontVariant: ['tabular-nums'] },
});

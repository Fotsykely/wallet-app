import { CalendarX } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import type { PlannedLine } from '@/db/repositories/planned';
import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { amountToInput } from '@/domain/amountInput';
import { currencyDecimals, formatMoney, parseAmount } from '@/domain/money';
import { addDays, startOfLocalDay, toLocalDate, type LocalDate } from '@/domain/periods';
import { formatCountdown, formatDate } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getEntryOptions } from '@/services/entry';
import {
  cancelPlannedExpense,
  confirmPlannedExpense,
  postponePlannedExpense,
  restorePlannedExpense,
} from '@/services/planned';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { DateTimeField } from '@/ui/components/DateTimeField';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { TextField } from '@/ui/components/TextField';
import { haptic } from '@/ui/haptics';
import { useToday } from '@/ui/hooks/useToday';
import { CoverSheet, type Shortfall } from '@/ui/transaction/CoverSheet';

type PlannedDetailProps = { planned: PlannedLine; onClose: () => void };

/** R7: the day has come (or not yet): confirm, postpone or cancel. */
export function PlannedDetail({ planned, onClose }: PlannedDetailProps) {
  const today = useToday();
  const [openedAt] = useState(() => Date.now());
  const read = useCallback((db: AppDatabase) => getEntryOptions(db, openedAt), [openedAt]);
  const { currency, accounts, envelopes, defaultAccountId } = useDatabaseValue(read);

  const [amountText, setAmountText] = useState(() => amountToInput(planned.amount, currency));
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState<Shortfall | null>(null);

  const amount = parseAmount(amountText, currency) ?? 0;

  const refuse = (message: string) => {
    haptic('reject');
    setError(message);
  };

  const confirm = (value: number, coverFromEnvelopeId?: string) => {
    const outcome = attempt(() =>
      confirmPlannedExpense(appContext, planned.id, {
        accountId,
        amount: value,
        coverFromEnvelopeId,
      }),
    );
    setRefused(null);
    if (!outcome.ok) {
      if (outcome.violation?.code === 'insufficient_funds') {
        haptic('reject');
        return setRefused(outcome.violation);
      }
      return refuse(errorMessage(outcome.violation));
    }
    haptic('success');
    useSnackbar.getState().show({ message: fr.planned.confirmed });
    onClose();
  };

  const postpone = (dueDate: LocalDate) => {
    const outcome = attempt(() => postponePlannedExpense(appContext, planned.id, dueDate));
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    useSnackbar.getState().show({ message: fr.planned.postponed(formatDate(dueDate)) });
    onClose();
  };

  const cancel = () => {
    const outcome = attempt(() => cancelPlannedExpense(appContext, planned.id));
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    useSnackbar.getState().show({
      message: fr.planned.cancelled,
      action: {
        label: fr.actions.undo,
        run: () => attempt(() => restorePlannedExpense(appContext, planned.id)),
      },
    });
    onClose();
  };

  return (
    <ModalScreen
      title={fr.planned.title}
      onClose={onClose}
      footer={
        <>
          {error && (
            <AppText color="expense" accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          )}
          <Button
            label={fr.planned.confirm}
            disabled={amount === 0}
            onPress={() => confirm(amount)}
          />
        </>
      }
    >
      <Card accessible>
        <AppText variant="title">{planned.note || planned.envelopeName}</AppText>
        <AppText color="textMuted">
          {planned.envelopeName} · {formatMoney(planned.amount, currency)}
        </AppText>
        <AppText color="textMuted">
          {formatCountdown(planned.dueDate, today)} · {formatDate(planned.dueDate)}
        </AppText>
      </Card>

      <TextField
        label={fr.planned.amount}
        value={amountText}
        onChangeText={(value) => {
          setAmountText(value);
          setError(null);
        }}
        keyboardType={currencyDecimals(currency) > 0 ? 'decimal-pad' : 'number-pad'}
      />
      <ChoiceGroup label={fr.planned.account}>
        {accounts.map((account) => (
          <Chip
            key={account.id}
            label={account.name}
            selected={account.id === accountId}
            onPress={() => setAccountId(account.id)}
          />
        ))}
      </ChoiceGroup>

      <ChoiceGroup label={fr.planned.postpone} wrap>
        <Chip label={fr.dates.tomorrow} onPress={() => postpone(addDays(today, 1))} />
        <Chip label={fr.dates.inDays(7)} onPress={() => postpone(addDays(today, 7))} />
        <DateTimeField
          label={fr.planned.otherDate}
          mode="date"
          value={startOfLocalDay(planned.dueDate > today ? planned.dueDate : today)}
          minimum={startOfLocalDay(today)}
          onChange={(timestamp) => postpone(toLocalDate(timestamp))}
        />
      </ChoiceGroup>

      <Button variant="secondary" icon={CalendarX} label={fr.planned.cancel} onPress={cancel} />

      {refused && (
        <CoverSheet
          shortfall={refused}
          envelopes={envelopes}
          currency={currency}
          onCover={(envelopeId) => confirm(amount, envelopeId)}
          onReduce={(reduced) => {
            setAmountText(amountToInput(reduced, currency));
            setRefused(null);
          }}
          onClose={() => setRefused(null)}
        />
      )}
    </ModalScreen>
  );
}

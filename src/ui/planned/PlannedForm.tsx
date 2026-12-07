import { useCallback, useState } from 'react';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { currencyDecimals, formatMoney, parseAmount } from '@/domain/money';
import { addDays, startOfLocalDay, toLocalDate } from '@/domain/periods';
import { shortfallFor } from '@/domain/rules';
import { fr } from '@/i18n/fr';
import { offerReminders } from '@/notifications/offer';
import { appContext } from '@/services/appContext';
import { getEntryOptions } from '@/services/entry';
import { createPlannedExpense } from '@/services/planned';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { DateTimeField } from '@/ui/components/DateTimeField';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { TextField } from '@/ui/components/TextField';
import { haptic } from '@/ui/haptics';
import { useToday } from '@/ui/hooks/useToday';

type PlannedFormProps = { onClose: () => void };

export function PlannedForm({ onClose }: PlannedFormProps) {
  const today = useToday();
  const [openedAt] = useState(() => Date.now());
  const read = useCallback((db: AppDatabase) => getEntryOptions(db, openedAt), [openedAt]);
  const { currency, envelopes, defaultEnvelopeId } = useDatabaseValue(read);

  const [amountText, setAmountText] = useState('');
  const [envelopeId, setEnvelopeId] = useState(defaultEnvelopeId);
  const [dueDate, setDueDate] = useState(() => addDays(toLocalDate(openedAt), 1));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const amount = parseAmount(amountText, currency) ?? 0;
  const envelope = envelopes.find((candidate) => candidate.id === envelopeId);
  const missing = envelope ? shortfallFor(amount, envelope.balance) : 0;
  const money = (value: number) => formatMoney(value, currency);

  const save = () => {
    const outcome = attempt(() =>
      createPlannedExpense(appContext, { amount, envelopeId, dueDate, note: note.trim() }),
    );
    if (!outcome.ok) {
      haptic('reject');
      return setError(errorMessage(outcome.violation));
    }
    haptic('success');
    useSnackbar.getState().show({ message: fr.planned.saved });
    onClose();
    offerReminders();
  };

  const quickDates = [
    { label: fr.dates.tomorrow, date: addDays(today, 1) },
    { label: fr.dates.inDays(7), date: addDays(today, 7) },
    { label: fr.dates.inDays(30), date: addDays(today, 30) },
  ];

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
          <Button label={fr.planned.save} disabled={amount === 0} onPress={save} />
        </>
      }
    >
      <TextField
        label={fr.planned.amount}
        value={amountText}
        onChangeText={(value) => {
          setAmountText(value);
          setError(null);
        }}
        keyboardType={currencyDecimals(currency) > 0 ? 'decimal-pad' : 'number-pad'}
        autoFocus
      />
      {envelope && amount > 0 && (
        <AppText variant="caption" color={missing > 0 ? 'warning' : 'textMuted'}>
          {missing > 0
            ? fr.planned.shortfall(envelope.name, money(missing))
            : fr.planned.remaining(envelope.name, money(envelope.balance - amount))}
        </AppText>
      )}
      <ChoiceGroup label={fr.planned.envelope}>
        {envelopes.map((candidate) => (
          <Chip
            key={candidate.id}
            label={candidate.name}
            detail={money(candidate.balance)}
            icon={<ItemIcon icon={candidate.icon} color={candidate.color} />}
            selected={candidate.id === envelopeId}
            onPress={() => setEnvelopeId(candidate.id)}
          />
        ))}
      </ChoiceGroup>
      <ChoiceGroup label={fr.planned.date} wrap>
        {quickDates.map((quick) => (
          <Chip
            key={quick.label}
            label={quick.label}
            selected={quick.date === dueDate}
            onPress={() => setDueDate(quick.date)}
          />
        ))}
        <DateTimeField
          label={fr.planned.date}
          mode="date"
          value={startOfLocalDay(dueDate)}
          minimum={startOfLocalDay(today)}
          onChange={(timestamp) => setDueDate(toLocalDate(timestamp))}
        />
      </ChoiceGroup>
      <TextField label={fr.planned.note} value={note} onChangeText={setNote} maxLength={80} />
    </ModalScreen>
  );
}

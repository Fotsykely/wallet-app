import { Archive, ArchiveRestore, ArrowRightLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { currencyDecimals, formatMoney, parseAmount } from '@/domain/money';
import { ACCOUNT_TYPES, type AccountType } from '@/domain/types';
import { fr } from '@/i18n/fr';
import {
  archiveAccount,
  createAccount,
  getAccounts,
  restoreAccount,
  updateAccount,
} from '@/services/accounts';
import { appContext } from '@/services/appContext';
import { getSettings } from '@/services/settings';
import { adjustAccountBalance, deleteTransaction } from '@/services/transactions';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { ColorPicker } from '@/ui/components/ColorPicker';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { TextField } from '@/ui/components/TextField';
import { haptic } from '@/ui/haptics';

export type Account = ReturnType<typeof getAccounts>['accounts'][number];

type AccountFormProps = {
  /** Set when editing. */
  account?: Account;
  onClose: () => void;
  onTransfer?: () => void;
};

export function AccountForm({ account, onClose, onTransfer }: AccountFormProps) {
  const { currency } = useDatabaseValue(getSettings);
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash');
  const [color, setColor] = useState(account?.color ?? 'emerald');
  const [initial, setInitial] = useState('');
  const [actual, setActual] = useState('');
  const [error, setError] = useState<string | null>(null);

  const keyboardType = currencyDecimals(currency) > 0 ? 'decimal-pad' : 'number-pad';
  const actualBalance = actual.trim() === '' ? null : parseAmount(actual, currency);
  const gap = account && actualBalance !== null ? actualBalance - account.balance : 0;

  const refuse = (message: string) => {
    haptic('reject');
    setError(message);
  };

  const edit = (setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    setError(null);
  };

  const save = () => {
    const initialBalance = initial.trim() === '' ? 0 : parseAmount(initial, currency);
    if (initialBalance === null) return refuse(fr.errors.invalid_amount);
    const input = { name, type, color };

    const outcome = attempt(() => {
      if (account) updateAccount(appContext, account.id, input);
      else createAccount(appContext, { ...input, initialBalance });
    });
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    haptic('success');
    onClose();
  };

  const adjust = () => {
    if (!account || actualBalance === null) return;
    const outcome = attempt(() =>
      adjustAccountBalance(appContext, { accountId: account.id, actualBalance }),
    );
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    const id = outcome.value?.id;
    useSnackbar.getState().show({
      message: fr.account.adjusted,
      action: id
        ? { label: fr.actions.undo, run: () => attempt(() => deleteTransaction(appContext, id)) }
        : undefined,
    });
    haptic('success');
    onClose();
  };

  const restore = () => {
    if (!account) return;
    const outcome = attempt(() => restoreAccount(appContext, account.id));
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    useSnackbar.getState().show({ message: fr.account.restored(account.name) });
    onClose();
  };

  const confirmArchive = () => {
    if (!account) return;
    const archive = () => {
      const outcome = attempt(() => archiveAccount(appContext, account.id));
      if (!outcome.ok) return refuse(errorMessage(outcome.violation));
      useSnackbar.getState().show({ message: fr.account.archived(account.name) });
      onClose();
    };
    Alert.alert(fr.account.archiveTitle(account.name), fr.account.archiveMessage, [
      { text: fr.actions.cancel, style: 'cancel' },
      { text: fr.actions.archive, style: 'destructive', onPress: archive },
    ]);
  };

  return (
    <ModalScreen
      title={account ? fr.account.editTitle : fr.account.newTitle}
      onClose={onClose}
      footer={
        <>
          {error && (
            <AppText color="expense" accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          )}
          <Button label={fr.actions.save} onPress={save} />
        </>
      }
    >
      <TextField
        label={fr.account.name}
        value={name}
        onChangeText={edit(setName)}
        maxLength={30}
        autoFocus={!account}
      />
      <ChoiceGroup label={fr.account.type} wrap>
        {ACCOUNT_TYPES.map((value) => (
          <Chip
            key={value}
            label={fr.account.types[value]}
            selected={value === type}
            onPress={() => setType(value)}
          />
        ))}
      </ChoiceGroup>
      <ColorPicker label={fr.account.color} value={color} onChange={setColor} />

      {!account && (
        <>
          <TextField
            label={fr.account.initialBalance}
            value={initial}
            onChangeText={edit(setInitial)}
            keyboardType={keyboardType}
          />
          <AppText variant="caption" color="textMuted">
            {fr.account.initialHint}
          </AppText>
        </>
      )}

      {account && (
        <Card>
          <AppText variant="caption" color="textMuted">
            {fr.account.balance} : {formatMoney(account.balance, currency)}
          </AppText>
          <TextField
            label={fr.account.actualBalance}
            value={actual}
            onChangeText={edit(setActual)}
            keyboardType={keyboardType}
          />
          <AppText variant="caption" color="textMuted">
            {fr.account.adjustHint}
          </AppText>
          {gap !== 0 && (
            <Button
              variant="secondary"
              label={fr.account.adjust(`${gap > 0 ? '+' : ''}${formatMoney(gap, currency)}`)}
              onPress={adjust}
            />
          )}
        </Card>
      )}

      {onTransfer && (
        <Button
          variant="secondary"
          icon={ArrowRightLeft}
          label={fr.account.transferFrom}
          onPress={onTransfer}
        />
      )}
      {account?.archived && (
        <Button
          variant="secondary"
          icon={ArchiveRestore}
          label={fr.account.restore}
          onPress={restore}
        />
      )}
      {account && !account.archived && (
        <Button
          variant="secondary"
          icon={Archive}
          label={fr.actions.archive}
          onPress={confirmArchive}
        />
      )}
    </ModalScreen>
  );
}

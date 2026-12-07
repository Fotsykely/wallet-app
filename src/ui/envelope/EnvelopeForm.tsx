import { Archive, ArrowDown, ArrowUp } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { amountToInput } from '@/domain/amountInput';
import { currencyDecimals, parseAmount } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import type { getEnvelope } from '@/services/budget';
import {
  archiveEnvelope,
  createEnvelope,
  getEnvelopeOrder,
  reorderEnvelope,
  updateEnvelope,
} from '@/services/envelopes';
import { getSettings } from '@/services/settings';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { ColorPicker } from '@/ui/components/ColorPicker';
import { IconButton } from '@/ui/components/IconButton';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { SwitchRow } from '@/ui/components/SwitchRow';
import { TextField } from '@/ui/components/TextField';
import { haptic } from '@/ui/haptics';
import { useAuthorization } from '@/ui/security/useAuthorization';
import { spacing } from '@/ui/theme';

import { IconPicker } from './IconPicker';
import { UnlockJournal } from './UnlockJournal';

type EnvelopeFormProps = {
  /** Set when editing. */
  envelope?: NonNullable<ReturnType<typeof getEnvelope>>;
  onClose: () => void;
};

export function EnvelopeForm({ envelope, onClose }: EnvelopeFormProps) {
  const { currency } = useDatabaseValue(getSettings);
  const { authorize, ensureProtection, sheet } = useAuthorization();
  const [name, setName] = useState(envelope?.name ?? '');
  const [icon, setIcon] = useState(envelope?.icon ?? 'wallet');
  const [color, setColor] = useState(envelope?.color ?? 'emerald');
  const [target, setTarget] = useState(
    envelope?.monthlyTarget ? amountToInput(envelope.monthlyTarget, currency) : '',
  );
  const [isLocked, setLocked] = useState(envelope?.isLocked ?? false);
  const [rollover, setRollover] = useState(envelope?.rollover ?? true);
  const [notifyThreshold, setNotify] = useState(envelope?.notifyThreshold ?? true);
  const [error, setError] = useState<string | null>(null);

  const refuse = (message: string) => {
    haptic('reject');
    setError(message);
  };

  const save = async () => {
    const monthlyTarget = target.trim() === '' ? 0 : parseAmount(target, currency);
    if (monthlyTarget === null) return refuse(fr.errors.invalid_amount);
    const input = { name, icon, color, monthlyTarget, isLocked, rollover, notifyThreshold };

    const wasLocked = envelope?.isLocked ?? false;
    if (isLocked && !wasLocked && !(await ensureProtection())) return;
    const unlocks = wasLocked && !isLocked;
    if (unlocks && !(await authorize())) return;

    const outcome = attempt(() => {
      if (envelope) {
        updateEnvelope(appContext, envelope.id, input, { unlockConfirmed: unlocks });
      } else {
        createEnvelope(appContext, input);
      }
    });
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    haptic('success');
    onClose();
  };

  const archive = async () => {
    if (!envelope) return;
    // Archiving takes the money out of the envelope.
    const unlocks = envelope.isLocked && envelope.balance > 0;
    if (unlocks && !(await authorize())) return;

    const outcome = attempt(() =>
      archiveEnvelope(appContext, envelope.id, { unlockConfirmed: unlocks }),
    );
    if (!outcome.ok) return refuse(errorMessage(outcome.violation));
    useSnackbar.getState().show({ message: fr.envelope.archived(envelope.name) });
    onClose();
  };

  const confirmArchive = () => {
    if (!envelope) return;
    Alert.alert(fr.envelope.archiveTitle(envelope.name), fr.envelope.archiveMessage, [
      { text: fr.actions.cancel, style: 'cancel' },
      { text: fr.actions.archive, style: 'destructive', onPress: () => void archive() },
    ]);
  };

  return (
    <ModalScreen
      title={envelope ? fr.envelope.editTitle : fr.envelope.newTitle}
      onClose={onClose}
      footer={
        <>
          {error && (
            <AppText color="expense" accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          )}
          <Button label={fr.actions.save} onPress={() => void save()} />
        </>
      }
    >
      <TextField
        label={fr.envelope.name}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        maxLength={30}
        autoFocus={!envelope}
      />
      <TextField
        label={fr.envelope.monthlyTarget}
        value={target}
        onChangeText={(value) => {
          setTarget(value);
          setError(null);
        }}
        keyboardType={currencyDecimals(currency) > 0 ? 'decimal-pad' : 'number-pad'}
      />
      <IconPicker value={icon} color={color} onChange={setIcon} />
      <ColorPicker label={fr.envelope.color} value={color} onChange={setColor} />
      <SwitchRow
        label={fr.envelope.locked}
        hint={fr.envelope.lockedHint}
        value={isLocked}
        onChange={setLocked}
      />
      <SwitchRow
        label={fr.envelope.rollover}
        hint={fr.envelope.rolloverHint}
        value={rollover}
        onChange={setRollover}
      />
      {!isLocked && (
        <SwitchRow
          label={fr.envelope.notify}
          hint={fr.envelope.notifyHint}
          value={notifyThreshold}
          onChange={setNotify}
        />
      )}
      {envelope && <OrderRow envelopeId={envelope.id} />}
      {envelope && <UnlockJournal envelopeId={envelope.id} currency={currency} />}
      {envelope && (
        <Button
          variant="secondary"
          icon={Archive}
          label={fr.actions.archive}
          onPress={confirmArchive}
        />
      )}
      {sheet}
    </ModalScreen>
  );
}

/** Applied at once, unlike the rest of the form. */
function OrderRow({ envelopeId }: { envelopeId: string }) {
  const order = useDatabaseValue(getEnvelopeOrder);
  const index = order.indexOf(envelopeId);
  const move = (offset: -1 | 1) => attempt(() => reorderEnvelope(appContext, envelopeId, offset));

  return (
    <View style={styles.order}>
      <AppText style={styles.orderLabel}>{fr.envelope.position(index + 1, order.length)}</AppText>
      <IconButton
        icon={ArrowUp}
        label={fr.envelope.moveUp}
        disabled={index <= 0}
        onPress={() => move(-1)}
      />
      <IconButton
        icon={ArrowDown}
        label={fr.envelope.moveDown}
        disabled={index === order.length - 1}
        onPress={() => move(1)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  order: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  orderLabel: { flex: 1 },
});

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AmountKey } from '@/domain/amountInput';
import { fr } from '@/i18n/fr';
import { confirmWithPhone, hasScreenLock } from '@/security/phone';
import { checkPin, PIN_LENGTH, savePin } from '@/security/pin';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Keypad } from '@/ui/components/Keypad';
import { haptic } from '@/ui/haptics';
import { radius, spacing, useTheme } from '@/ui/theme';

export type PinMode = 'verify' | 'create';

type PinSheetProps = { mode: PinMode; onDone: (isAuthorized: boolean) => void };

/** Asks for the savings code, or has it chosen (typed twice). */
export function PinSheet({ mode: initialMode, onDone }: PinSheetProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState(initialMode);
  const [digits, setDigits] = useState('');
  const [firstEntry, setFirstEntry] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refuse = (reason: string) => {
    haptic('reject');
    setMessage(reason);
    setDigits('');
  };

  const submit = async (pin: string) => {
    if (mode === 'verify') {
      const result = await checkPin(pin, Date.now());
      if (result === 'ok') onDone(true);
      else refuse(result === 'blocked' ? fr.security.blocked : fr.security.wrong);
    } else if (firstEntry === null) {
      setFirstEntry(pin);
      setMessage(null);
      setDigits('');
    } else if (pin === firstEntry) {
      await savePin(pin);
      onDone(true);
    } else {
      setFirstEntry(null);
      refuse(fr.security.mismatch);
    }
  };

  const press = (key: AmountKey) => {
    if (key === 'delete') return setDigits((current) => current.slice(0, -1));
    // Full while the code is being checked.
    if (digits.length >= PIN_LENGTH) return;
    const next = digits + key;
    setDigits(next);
    if (next.length === PIN_LENGTH) submit(next).catch(() => refuse(fr.errors.unexpected));
  };

  // The phone's own lock proves who is asking.
  const chooseNewCode = async () => {
    if (!(await hasScreenLock())) return setMessage(fr.security.forgotUnavailable);
    if ((await confirmWithPhone(fr.security.ownerPrompt)) !== 'ok') return;
    setMode('create');
    setFirstEntry(null);
    setDigits('');
    setMessage(null);
  };

  const title =
    mode === 'verify'
      ? fr.security.enterTitle
      : firstEntry === null
        ? fr.security.createTitle
        : fr.security.confirmTitle;

  return (
    <BottomSheet title={title} onClose={() => onDone(false)}>
      {mode === 'create' && <AppText color="textMuted">{fr.security.createHint}</AppText>}
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={fr.security.digits(digits.length, PIN_LENGTH)}
        style={styles.dots}
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              { borderColor: colors.primary },
              index < digits.length && { backgroundColor: colors.primary },
            ]}
          />
        ))}
      </View>
      <AppText color="expense" accessibilityLiveRegion="assertive" style={styles.message}>
        {message ?? ''}
      </AppText>
      <Keypad onKey={press} onClear={() => setDigits('')} />
      {mode === 'verify' && (
        <Button variant="ghost" label={fr.security.forgot} onPress={() => void chooseNewCode()} />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  dot: { width: 16, height: 16, borderRadius: radius.pill, borderWidth: 2 },
  message: { textAlign: 'center' },
});

import { useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import { fr } from '@/i18n/fr';
import { confirmWithPhone, hasBiometrics, hasScreenLock } from '@/security/phone';
import { hasPin } from '@/security/pin';
import { useSnackbar } from '@/stores/snackbar';

import { PinSheet, type PinMode } from './PinSheet';

type Request = { mode: PinMode; resolve: (isAuthorized: boolean) => void };

/**
 * R3. Render `sheet` where the question is asked from (inside the open sheet, if any).
 */
export function useAuthorization() {
  const [request, setRequest] = useState<Request | null>(null);
  const isAsking = useRef(false);

  // A double tap must not run the protected action twice.
  const oneAtATime = async (ask: () => Promise<boolean>) => {
    if (isAsking.current) return false;
    isAsking.current = true;
    try {
      return await ask();
    } catch {
      // The phone's secure storage or prompt failed: stay locked.
      useSnackbar.getState().show({ message: fr.errors.unexpected });
      return false;
    } finally {
      isAsking.current = false;
    }
  };

  const askPin = (mode: PinMode) =>
    new Promise<boolean>((resolve) => {
      Keyboard.dismiss();
      setRequest({ mode, resolve });
    });

  const choosePin = async () => {
    // Someone holding the unlocked phone must not be able to choose the code.
    if (await hasScreenLock()) {
      if ((await confirmWithPhone(fr.security.ownerPrompt)) !== 'ok') return false;
    }
    return askPin('create');
  };

  /** Before taking money out: fingerprint, else the savings code. */
  const authorize = () =>
    oneAtATime(async () => {
      if (await hasBiometrics()) {
        const result = await confirmWithPhone(fr.security.prompt);
        if (result !== 'unavailable') return result === 'ok';
      }
      return (await hasPin()) ? askPin('verify') : choosePin();
    });

  /** Before putting money under lock: make sure there will be a way to unlock it. */
  const ensureProtection = () =>
    oneAtATime(async () => (await hasBiometrics()) || (await hasPin()) || choosePin());

  const sheet = request && (
    <PinSheet
      mode={request.mode}
      onDone={(isAuthorized) => {
        setRequest(null);
        request.resolve(isAuthorized);
      }}
    />
  );

  return { authorize, ensureProtection, sheet };
}

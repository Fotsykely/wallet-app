import * as LocalAuthentication from 'expo-local-authentication';

/** What the phone itself can check: fingerprint or face, else its screen lock. */
export async function hasBiometrics(): Promise<boolean> {
  return (
    (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
  );
}

export async function hasScreenLock(): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

const CANCELLATIONS = ['user_cancel', 'app_cancel', 'system_cancel'];

/** Asks with the phone's own prompt, which falls back to its code or pattern. */
export async function confirmWithPhone(
  promptMessage: string,
): Promise<'ok' | 'cancelled' | 'unavailable'> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage });
  if (result.success) return 'ok';
  return CANCELLATIONS.includes(result.error) ? 'cancelled' : 'unavailable';
}

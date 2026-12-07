import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/**
 * The code protecting locked envelopes, when the phone has no biometrics. Only a salted hash is
 * kept, in the phone's encrypted storage: never in the database, so never in an export.
 */
export const PIN_LENGTH = 4;
const MAX_ATTEMPTS = 5;
const BLOCK_MS = 60_000;

const PIN_KEY = 'savings_pin';
const ATTEMPTS_KEY = 'savings_pin_attempts';

type StoredPin = { salt: string; hash: string };
type Attempts = { failed: number; blockedUntil: number };

async function read<T>(key: string): Promise<T | null> {
  const value = await SecureStore.getItemAsync(key);
  return value === null ? null : (JSON.parse(value) as T);
}

const write = (key: string, value: object) => SecureStore.setItemAsync(key, JSON.stringify(value));

const hashOf = (salt: string, pin: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export const hasPin = async () => (await SecureStore.getItemAsync(PIN_KEY)) !== null;

export async function savePin(pin: string): Promise<void> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  const salt = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  await write(PIN_KEY, { salt, hash: await hashOf(salt, pin) });
  await SecureStore.deleteItemAsync(ATTEMPTS_KEY);
}

/** `blocked` after too many wrong codes, to make guessing slow. */
export async function checkPin(pin: string, now: number): Promise<'ok' | 'wrong' | 'blocked'> {
  const attempts = (await read<Attempts>(ATTEMPTS_KEY)) ?? { failed: 0, blockedUntil: 0 };
  if (now < attempts.blockedUntil) return 'blocked';

  const stored = await read<StoredPin>(PIN_KEY);
  if (stored && (await hashOf(stored.salt, pin)) === stored.hash) {
    await SecureStore.deleteItemAsync(ATTEMPTS_KEY);
    return 'ok';
  }

  const failed = attempts.failed + 1;
  const isBlocked = failed >= MAX_ATTEMPTS;
  await write(ATTEMPTS_KEY, {
    failed: isBlocked ? 0 : failed,
    blockedUntil: isBlocked ? now + BLOCK_MS : 0,
  });
  return isBlocked ? 'blocked' : 'wrong';
}

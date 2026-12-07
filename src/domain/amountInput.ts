import { currencyDecimals, toDecimalString } from './money';
import type { Currency } from './types';

export type AmountKey =
  '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | ',' | 'delete';

const MAX_WHOLE_DIGITS = 12;

/** The keypad edits the amount as typed text, which `parseAmount` turns into minor units. */
export function pressAmountKey(input: string, key: AmountKey, currency: Currency): string {
  if (key === 'delete') return input.slice(0, -1);

  const decimals = currencyDecimals(currency);
  const [whole, fraction] = input.split(',');

  if (key === ',') {
    if (decimals === 0 || fraction !== undefined) return input;
    return `${whole || '0'},`;
  }
  if (fraction !== undefined) {
    return fraction.length + key.length > decimals ? input : input + key;
  }
  // No leading zeros.
  if (key === '000' && (input === '' || input === '0')) return input;
  const next = input === '0' ? key : input + key;
  return next.length > MAX_WHOLE_DIGITS ? input : next;
}

/** The text to put back in the keypad when an existing amount is edited. */
export function amountToInput(amount: number, currency: Currency): string {
  const [whole, fraction] = toDecimalString(amount, currency).split('.');
  return fraction && Number(fraction) > 0 ? `${whole},${fraction}` : whole;
}

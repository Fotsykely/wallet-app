import type { Currency } from './types';

/**
 * Amounts are integers in the smallest unit of the currency (rule R9). Nothing here goes through
 * a floating point value: formatting and parsing work on digit strings.
 */
const CURRENCY_FORMATS: Record<Currency, { decimals: number; symbol: string }> = {
  MGA: { decimals: 0, symbol: 'Ar' },
  EUR: { decimals: 2, symbol: '€' },
};

/** Non-breaking, so that an amount never wraps between its digits and its symbol. */
const NBSP = ' ';

export function currencyDecimals(currency: Currency): number {
  return CURRENCY_FORMATS[currency].decimals;
}

export function isValidAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount > 0;
}

function splitAmount(minor: number, decimals: number) {
  const digits = String(Math.abs(minor)).padStart(decimals + 1, '0');
  const cut = digits.length - decimals;
  return { sign: minor < 0 ? '-' : '', whole: digits.slice(0, cut), fraction: digits.slice(cut) };
}

/** For the screen: `15 000 Ar`, `12,50 €`. */
export function formatMoney(minor: number, currency: Currency): string {
  const { decimals, symbol } = CURRENCY_FORMATS[currency];
  const { sign, whole, fraction } = splitAmount(minor, decimals);
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, NBSP);
  return `${sign}${grouped}${fraction && `,${fraction}`}${NBSP}${symbol}`;
}

/** For exchange files: `15000`, `12.50`. */
export function toDecimalString(minor: number, currency: Currency): string {
  const { sign, whole, fraction } = splitAmount(minor, currencyDecimals(currency));
  return `${sign}${whole}${fraction && `.${fraction}`}`;
}

/** Reads a typed amount (`12,5`, `15 000`). Returns null when it is not a valid amount. */
export function parseAmount(input: string, currency: Currency): number | null {
  const match = /^(\d+)(?:\.(\d*))?$/.exec(input.replace(/\s/g, '').replace(',', '.'));
  if (!match) return null;

  const [, whole, fraction = ''] = match;
  const decimals = currencyDecimals(currency);
  if (fraction.length > decimals) return null;

  const minor = Number(whole + fraction.padEnd(decimals, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

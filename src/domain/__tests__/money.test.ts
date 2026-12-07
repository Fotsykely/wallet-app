import { formatMoney, isValidAmount, parseAmount, toDecimalString } from '../money';

/** Formatted amounts use non-breaking spaces: make them readable in the expectations. */
const spaced = (value: string) => value.replace(/ /g, ' ');

describe('money', () => {
  it.each([
    [15000, 'MGA', '15 000 Ar'],
    [1250, 'EUR', '12,50 €'],
    [5, 'EUR', '0,05 €'],
    [0, 'MGA', '0 Ar'],
    [-5000, 'MGA', '-5 000 Ar'],
    [123456789, 'EUR', '1 234 567,89 €'],
  ] as const)('formats %i %s', (minor, currency, expected) => {
    expect(spaced(formatMoney(minor, currency))).toBe(expected);
  });

  it('writes exchange values with a dot and no grouping', () => {
    expect(toDecimalString(1250, 'EUR')).toBe('12.50');
    expect(toDecimalString(-5, 'EUR')).toBe('-0.05');
    expect(toDecimalString(15000, 'MGA')).toBe('15000');
  });

  it.each([
    ['12,5', 'EUR', 1250],
    ['12.50', 'EUR', 1250],
    ['12', 'EUR', 1200],
    ['12.', 'EUR', 1200],
    ['0,05', 'EUR', 5],
    ['15 000', 'MGA', 15000],
  ] as const)('reads "%s" in %s', (input, currency, expected) => {
    expect(parseAmount(input, currency)).toBe(expected);
  });

  it.each([
    ['', 'EUR'],
    ['abc', 'EUR'],
    ['-5', 'EUR'],
    ['1,234', 'EUR'],
    ['12,5', 'MGA'],
    ['99999999999999999999', 'MGA'],
  ] as const)('refuses "%s" in %s', (input, currency) => {
    expect(parseAmount(input, currency)).toBeNull();
  });

  it('only accepts positive integers as amounts (R9)', () => {
    expect(isValidAmount(1)).toBe(true);
    for (const amount of [0, -1, 1.5, NaN, Infinity]) expect(isValidAmount(amount)).toBe(false);
  });
});

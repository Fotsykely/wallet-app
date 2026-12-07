import { amountToInput, pressAmountKey, type AmountKey } from '../amountInput';
import { envelopeUsage } from '../balances';
import { formatAmountInput, parseAmount } from '../money';
import type { Currency } from '../types';

const type = (keys: AmountKey[], currency: Currency) =>
  keys.reduce((input, key) => pressAmountKey(input, key, currency), '');

describe('amount keypad', () => {
  it('types ariary quickly with the "000" key', () => {
    expect(type(['5', '000'], 'MGA')).toBe('5000');
  });

  it('never keeps a leading zero', () => {
    expect(type(['000'], 'MGA')).toBe('');
    expect(type(['0', '000'], 'MGA')).toBe('0');
    expect(type(['0', '7'], 'MGA')).toBe('7');
  });

  it('erases one character at a time', () => {
    expect(type(['1', '2', 'delete'], 'MGA')).toBe('1');
    expect(type(['delete'], 'MGA')).toBe('');
  });

  it('has no decimals for ariary', () => {
    expect(type(['1', ',', '5'], 'MGA')).toBe('15');
  });

  it('accepts two decimals for euro, and only one comma', () => {
    expect(type(['1', '2', ',', '5', '0', '9'], 'EUR')).toBe('12,50');
    expect(type([',', '5', ','], 'EUR')).toBe('0,5');
    expect(type(['1', ',', '000'], 'EUR')).toBe('1,');
  });

  it('stops at twelve digits, far from the limit of exact integers', () => {
    expect(type(['9', '000', '000', '000', '000'], 'MGA')).toHaveLength(10);
    expect(type(['9', '9', '000', '000', '000', '9', '9'], 'MGA')).toHaveLength(12);
  });

  it('gives back an existing amount for editing', () => {
    expect(amountToInput(15000, 'MGA')).toBe('15000');
    expect(amountToInput(1250, 'EUR')).toBe('12,50');
    expect(amountToInput(1200, 'EUR')).toBe('12');
    expect(parseAmount(amountToInput(1205, 'EUR'), 'EUR')).toBe(1205);
  });

  it('shows what is being typed', () => {
    expect(formatAmountInput('', 'MGA')).toBe('0 Ar');
    expect(formatAmountInput('15000', 'MGA')).toBe('15 000 Ar');
    expect(formatAmountInput('12,', 'EUR')).toBe('12, €');
  });
});

describe('envelope usage', () => {
  it('measures spending against what the envelope had to spend', () => {
    expect(envelopeUsage(0, 0)).toBe(0);
    expect(envelopeUsage(0, 500)).toBe(0);
    expect(envelopeUsage(250, 750)).toBe(0.25);
    expect(envelopeUsage(800, 0)).toBe(1);
    expect(envelopeUsage(0, -100)).toBe(1);
  });
});

import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { formatMoney } from '@/domain/money';
import type { Currency } from '@/domain/types';

import { AppText } from './AppText';

type MoneyProps = Omit<ComponentProps<typeof AppText>, 'children'> & {
  amount: number;
  currency: Currency;
  /** Written in front, so that color is never the only clue. */
  sign?: '+' | '−';
};

export function Money({ amount, currency, sign = undefined, style, ...props }: MoneyProps) {
  return (
    <AppText style={[styles.tabular, style]} {...props}>
      {`${sign ?? ''}${formatMoney(amount, currency)}`}
    </AppText>
  );
}

const styles = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } });

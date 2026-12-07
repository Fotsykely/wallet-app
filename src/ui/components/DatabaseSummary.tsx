import { StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { formatMoney } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { readDiagnostics } from '@/services/diagnostics';
import { spacing, type ColorToken } from '@/ui/theme';

import { AppText } from './AppText';
import { Card } from './Card';

/** State of the local data, including the balance invariant: the diagnostic screen to be. */
export function DatabaseSummary() {
  const diagnostics = useDatabaseValue(readDiagnostics);
  const money = (amount: number) => formatMoney(amount, diagnostics.currency);
  const isConsistent = diagnostics.invariantGap === 0;

  const lines: { label: string; value: string | number; color?: ColorToken }[] = [
    { label: fr.database.accounts, value: diagnostics.accountCount },
    { label: fr.database.envelopes, value: diagnostics.envelopeCount },
    { label: fr.database.categories, value: diagnostics.categoryCount },
    { label: fr.database.totalBalance, value: money(diagnostics.totalBalance) },
    {
      label: fr.database.consistency,
      value: isConsistent
        ? fr.database.consistent
        : fr.database.gap(money(diagnostics.invariantGap)),
      color: isConsistent ? 'income' : 'expense',
    },
  ];

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.database.title}
      </AppText>
      {lines.map(({ label, value, color }) => (
        <View key={label} accessible style={styles.line}>
          <AppText color="textMuted">{label}</AppText>
          <AppText color={color} style={styles.value}>
            {value}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  value: { fontVariant: ['tabular-nums'] },
});

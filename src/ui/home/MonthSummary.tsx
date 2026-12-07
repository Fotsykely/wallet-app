import { StyleSheet, View } from 'react-native';

import { fr } from '@/i18n/fr';
import { formatPeriod } from '@/i18n/dates';
import type { LocalDate } from '@/domain/periods';
import type { HomeOverview } from '@/services/home';
import { AppText } from '@/ui/components/AppText';
import { Card } from '@/ui/components/Card';
import { Money } from '@/ui/components/Money';
import { PeriodNavigator } from '@/ui/components/PeriodNavigator';
import { spacing } from '@/ui/theme';

type MonthSummaryProps = {
  overview: HomeOverview;
  today: LocalDate;
  monthOffset: number;
  onChangeMonth: (offset: number) => void;
};

/** Income and spending of one budget month. */
export function MonthSummary({ overview, today, monthOffset, onChangeMonth }: MonthSummaryProps) {
  const { currency, income, expense, month } = overview;

  return (
    <Card>
      <PeriodNavigator
        label={formatPeriod(month, today)}
        onPrevious={() => onChangeMonth(monthOffset - 1)}
        onNext={() => onChangeMonth(monthOffset + 1)}
        isNextDisabled={monthOffset >= 0}
      />
      <View style={styles.row}>
        <View accessible style={styles.column}>
          <AppText variant="caption" color="textMuted">
            {fr.home.income}
          </AppText>
          <Money variant="subtitle" color="income" sign="+" amount={income} currency={currency} />
        </View>
        <View accessible style={styles.column}>
          <AppText variant="caption" color="textMuted">
            {fr.home.expense}
          </AppText>
          <Money variant="subtitle" color="expense" sign="−" amount={expense} currency={currency} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  column: { flex: 1, alignItems: 'center' },
});

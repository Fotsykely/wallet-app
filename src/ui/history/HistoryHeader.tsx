import { SlidersHorizontal } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  startOfLocalDay,
  stepSelection,
  toLocalDate,
  type LocalDate,
  type PeriodSelection,
} from '@/domain/periods';
import { formatPeriod } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import type { getHistory } from '@/services/history';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { DateTimeField } from '@/ui/components/DateTimeField';
import { Money } from '@/ui/components/Money';
import { PeriodNavigator } from '@/ui/components/PeriodNavigator';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { spacing } from '@/ui/theme';

const kindOptions = (['day', 'week', 'month', 'custom'] as const).map((value) => ({
  value,
  label: fr.history.kinds[value],
}));

const HALF_DAY = 12 * 3_600_000;

type HistoryHeaderProps = {
  history: ReturnType<typeof getHistory>;
  selection: PeriodSelection;
  today: LocalDate;
  filterCount: number;
  onSelect: (selection: PeriodSelection) => void;
  onOpenFilters: () => void;
};

/** Period selector and totals, scrolling away with the list. */
export function HistoryHeader({
  history,
  selection,
  today,
  filterCount,
  onSelect,
  onOpenFilters,
}: HistoryHeaderProps) {
  const { currency, calendar, period, income, expense } = history;
  const net = income - expense;

  const changeKind = (kind: PeriodSelection['kind']) => {
    if (kind === 'custom') return onSelect({ kind, start: period.start, end: period.end });
    // Stay around what is on screen, but prefer today when it is part of it.
    const anchor = today >= period.start && today <= period.end ? today : period.start;
    onSelect({ kind, anchor });
  };

  // Noon, so that a daylight saving change can never move the picked day.
  const dateField = (label: string, date: LocalDate, pick: (picked: LocalDate) => void) => (
    <DateTimeField
      label={label}
      mode="date"
      value={startOfLocalDay(date) + HALF_DAY}
      onChange={(timestamp) => pick(toLocalDate(timestamp))}
    />
  );

  const total = (label: string, amount: number, sign: '+' | '−', color: 'income' | 'expense') => (
    <View accessible style={styles.total}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <Money variant="subtitle" color={color} sign={sign} amount={amount} currency={currency} />
    </View>
  );

  return (
    <View style={styles.header}>
      <AppText variant="headline" accessibilityRole="header">
        {fr.tabs.history}
      </AppText>
      <SegmentedControl options={kindOptions} value={selection.kind} onChange={changeKind} />
      <PeriodNavigator
        label={formatPeriod(period, today)}
        onPrevious={() => onSelect(stepSelection(selection, -1, calendar))}
        onNext={() => onSelect(stepSelection(selection, 1, calendar))}
      />
      {selection.kind === 'custom' && (
        <View style={styles.range}>
          {dateField(fr.history.from, period.start, (start) =>
            onSelect({ kind: 'custom', start, end: period.end }),
          )}
          {dateField(fr.history.to, period.end, (end) =>
            onSelect({ kind: 'custom', start: period.start, end }),
          )}
        </View>
      )}
      <Card style={styles.totals}>
        {total(fr.history.income, income, '+', 'income')}
        {total(fr.history.expense, expense, '−', 'expense')}
        {total(fr.history.net, Math.abs(net), net < 0 ? '−' : '+', net < 0 ? 'expense' : 'income')}
      </Card>
      <Button
        variant="secondary"
        icon={SlidersHorizontal}
        label={filterCount > 0 ? fr.history.activeFilters(filterCount) : fr.history.filters}
        onPress={onOpenFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  range: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  totals: { flexDirection: 'row', flexWrap: 'wrap' },
  total: { flexGrow: 1, alignItems: 'center' },
});

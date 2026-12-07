import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { History } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TransactionLine } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import type { DayGroup } from '@/domain/history';
import { formatMoney } from '@/domain/money';
import type { PeriodSelection } from '@/domain/periods';
import { formatDayTitle } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { getHistory, type HistoryFilters } from '@/services/history';
import { AppText } from '@/ui/components/AppText';
import { EmptyState } from '@/ui/components/EmptyState';
import { FilterSheet } from '@/ui/history/FilterSheet';
import { HistoryHeader } from '@/ui/history/HistoryHeader';
import { TransactionRow } from '@/ui/history/TransactionRow';
import { useToday } from '@/ui/hooks/useToday';
import { sizes, spacing, useTheme } from '@/ui/theme';

const PAGE_SIZE = 100;

type Item =
  | { kind: 'day'; key: string; day: DayGroup<TransactionLine>; showsTotals: boolean }
  | { kind: 'line'; key: string; line: TransactionLine };

export default function HistoryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const [selection, setSelection] = useState<PeriodSelection>({ kind: 'month', anchor: today });
  const [filters, setFilters] = useState<HistoryFilters>({});
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [isFiltering, setFiltering] = useState(false);
  const read = useCallback(
    (db: AppDatabase) => getHistory(db, selection, filters, limit),
    [selection, filters, limit],
  );
  const history = useDatabaseValue(read);
  const { currency, days, hasMore } = history;
  const filterCount = Object.values(filters).filter(Boolean).length;

  const items = days.flatMap<Item>((day, index) => [
    // The last day may be cut by the page size: its totals would be wrong.
    { kind: 'day', key: day.date, day, showsTotals: !hasMore || index < days.length - 1 },
    ...day.items.map((line) => ({ kind: 'line' as const, key: line.id, line })),
  ]);

  const dayTotals = ({ income, expense }: DayGroup<TransactionLine>) =>
    [
      income > 0 && `+${formatMoney(income, currency)}`,
      expense > 0 && `−${formatMoney(expense, currency)}`,
    ]
      .filter(Boolean)
      .join('  ');

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlashList
        data={items}
        keyExtractor={(item) => item.key}
        getItemType={(item) => item.kind}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: sizes.fab + spacing.xl,
        }}
        onEndReached={() => {
          if (hasMore) setLimit((current) => current + PAGE_SIZE);
        }}
        ListHeaderComponent={
          <HistoryHeader
            history={history}
            selection={selection}
            today={today}
            filterCount={filterCount}
            onSelect={(next) => {
              setSelection(next);
              setLimit(PAGE_SIZE);
            }}
            onOpenFilters={() => setFiltering(true)}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon={History}
            title={fr.history.emptyTitle}
            description={filterCount > 0 ? fr.history.noMatch : fr.history.emptyDescription}
          />
        }
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <View style={styles.day}>
              <AppText variant="caption" color="textMuted" accessibilityRole="header">
                {formatDayTitle(item.day.date, today)}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {item.showsTotals ? dayTotals(item.day) : ''}
              </AppText>
            </View>
          ) : (
            <TransactionRow
              line={item.line}
              currency={currency}
              onPress={() =>
                router.push({ pathname: '/transaction/[id]', params: { id: item.line.id } })
              }
            />
          )
        }
      />

      {isFiltering && (
        <FilterSheet
          filters={filters}
          onChange={(next) => {
            setFilters(next);
            setLimit(PAGE_SIZE);
          }}
          onClose={() => setFiltering(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  day: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
});

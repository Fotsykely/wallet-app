import { router } from 'expo-router';
import { CalendarClock, Inbox } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { formatCountdown } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { getHomeOverview } from '@/services/home';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Money } from '@/ui/components/Money';
import { Screen } from '@/ui/components/Screen';
import { useToday } from '@/ui/hooks/useToday';
import { AllocateSheet } from '@/ui/home/AllocateSheet';
import { EnvelopeRow } from '@/ui/home/EnvelopeRow';
import { MonthSummary } from '@/ui/home/MonthSummary';
import { radius, sizes, spacing, useTheme } from '@/ui/theme';

export default function HomeScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const [monthOffset, setMonthOffset] = useState(0);
  const [allocatingTo, setAllocatingTo] = useState<string | null>(null);
  const read = useCallback(
    (db: AppDatabase) => getHomeOverview(db, today, monthOffset),
    [today, monthOffset],
  );
  const overview = useDatabaseValue(read);
  const { currency, availableToSpend, unallocated, envelopes, nextPlanned } = overview;

  return (
    <Screen>
      <View accessible style={styles.hero}>
        <AppText color="textMuted">{fr.home.availableToSpend}</AppText>
        <Money
          variant="display"
          amount={availableToSpend}
          currency={currency}
          color={availableToSpend < 0 ? 'expense' : 'text'}
          numberOfLines={1}
          adjustsFontSizeToFit
        />
      </View>

      {overview.isNewUser && (
        <Card>
          <AppText variant="subtitle">{fr.home.startTitle}</AppText>
          <AppText color="textMuted">{fr.home.startDescription}</AppText>
          <Button
            label={fr.home.addIncome}
            onPress={() =>
              router.push({ pathname: '/transaction/new', params: { type: 'income' } })
            }
          />
        </Card>
      )}

      {unallocated !== 0 && (
        <View style={[styles.banner, { backgroundColor: colors.primarySoft }]}>
          <Inbox size={sizes.iconLg} color={colors.primary} />
          <View style={styles.bannerText}>
            <AppText variant="caption">{fr.home.unallocated}</AppText>
            <Money
              variant="title"
              amount={unallocated}
              currency={currency}
              color={unallocated < 0 ? 'expense' : 'text'}
            />
            {unallocated < 0 && (
              <AppText variant="caption" color="expense">
                {fr.home.overAllocated}
              </AppText>
            )}
          </View>
          {unallocated > 0 && (
            <Button
              label={fr.home.allocate}
              onPress={() => setAllocatingTo(envelopes[0]?.id ?? '')}
            />
          )}
        </View>
      )}

      <MonthSummary
        overview={overview}
        today={today}
        monthOffset={monthOffset}
        onChangeMonth={setMonthOffset}
      />

      <Card>
        <AppText variant="subtitle" accessibilityRole="header">
          {fr.home.envelopes}
        </AppText>
        {envelopes.map((envelope) => (
          <EnvelopeRow
            key={envelope.id}
            envelope={envelope}
            currency={currency}
            alertThresholdPercent={overview.alertThresholdPercent}
            onPress={() => setAllocatingTo(envelope.id)}
          />
        ))}
      </Card>

      {nextPlanned && (
        <Card accessible>
          <View style={styles.plannedTitle}>
            <CalendarClock size={sizes.iconMd} color={colors.textMuted} />
            <AppText variant="caption" color="textMuted">
              {fr.home.nextPlanned} · {formatCountdown(nextPlanned.dueDate, today)}
            </AppText>
          </View>
          <View style={styles.plannedLine}>
            <AppText style={styles.plannedName}>
              {nextPlanned.note || nextPlanned.envelopeName}
            </AppText>
            <Money variant="subtitle" amount={nextPlanned.amount} currency={currency} />
          </View>
        </Card>
      )}

      {allocatingTo !== null && (
        <AllocateSheet
          overview={overview}
          initialEnvelopeId={allocatingTo}
          onClose={() => setAllocatingTo(null)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: spacing.sm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  bannerText: { flex: 1 },
  plannedTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  plannedLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  plannedName: { flex: 1 },
});

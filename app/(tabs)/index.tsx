import { router } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { formatCountdown } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { getHomeOverview } from '@/services/home';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Money } from '@/ui/components/Money';
import { Screen } from '@/ui/components/Screen';
import { EnvelopeRow } from '@/ui/budget/EnvelopeRow';
import { MoveMoneySheet } from '@/ui/budget/MoveMoneySheet';
import { RolloverCard } from '@/ui/budget/RolloverCard';
import { UnallocatedBanner } from '@/ui/budget/UnallocatedBanner';
import { useToday } from '@/ui/hooks/useToday';
import { MonthSummary } from '@/ui/home/MonthSummary';
import { sizes, spacing, useTheme } from '@/ui/theme';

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

      <UnallocatedBanner
        unallocated={unallocated}
        currency={currency}
        onAllocate={() => setAllocatingTo(envelopes[0]?.id ?? '')}
      />

      {overview.rollover && (
        <RolloverCard rollover={overview.rollover} currency={currency} today={today} />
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
            hint={fr.home.envelopeHint}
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
        <MoveMoneySheet
          overview={overview}
          initialFromId={UNALLOCATED_ENVELOPE_ID}
          initialToId={allocatingTo}
          onClose={() => setAllocatingTo(null)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: spacing.sm },
  plannedTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  plannedLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  plannedName: { flex: 1 },
});

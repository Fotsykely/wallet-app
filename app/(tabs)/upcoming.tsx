import { router } from 'expo-router';
import { CalendarClock, CalendarPlus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { fr } from '@/i18n/fr';
import { getUpcoming } from '@/services/planned';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { EmptyState } from '@/ui/components/EmptyState';
import { Money } from '@/ui/components/Money';
import { Screen } from '@/ui/components/Screen';
import { useToday } from '@/ui/hooks/useToday';
import { PlannedRow } from '@/ui/planned/PlannedRow';
import { spacing } from '@/ui/theme';

export default function UpcomingScreen() {
  const today = useToday();
  const { currency, items, totalReserved } = useDatabaseValue(getUpcoming);

  return (
    <Screen title={fr.tabs.upcoming}>
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={fr.upcoming.emptyTitle}
          description={fr.upcoming.emptyDescription}
        />
      ) : (
        <>
          <View accessible style={styles.total}>
            <AppText color="textMuted">{fr.upcoming.reserved}</AppText>
            <Money variant="headline" amount={totalReserved} currency={currency} />
          </View>
          <Card>
            {items.map((item) => (
              <PlannedRow key={item.id} item={item} currency={currency} today={today} />
            ))}
          </Card>
        </>
      )}
      <Button
        icon={CalendarPlus}
        label={fr.upcoming.add}
        onPress={() => router.push('/planned/new')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ total: { alignItems: 'center', gap: spacing.xs } });

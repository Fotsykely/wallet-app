import { isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { db } from '@/db/client';
import { accounts, categories, envelopes } from '@/db/schema';
import { fr } from '@/i18n/fr';
import { radius, spacing, useTheme } from '@/ui/theme';

import { AppText } from './AppText';

/** Row counts of the local database: the first building block of the diagnostic screen. */
export function DatabaseSummary() {
  const { colors } = useTheme();
  const accountRows = useLiveQuery(
    db.select({ id: accounts.id }).from(accounts).where(isNull(accounts.deletedAt)),
  );
  const envelopeRows = useLiveQuery(
    db.select({ id: envelopes.id }).from(envelopes).where(isNull(envelopes.deletedAt)),
  );
  const categoryRows = useLiveQuery(
    db.select({ id: categories.id }).from(categories).where(isNull(categories.deletedAt)),
  );

  const lines = [
    { label: fr.database.accounts, count: accountRows.data.length },
    { label: fr.database.envelopes, count: envelopeRows.data.length },
    { label: fr.database.categories, count: categoryRows.data.length },
  ];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.database.title}
      </AppText>
      {lines.map(({ label, count }) => (
        <View key={label} accessible style={styles.line}>
          <AppText color="textMuted">{label}</AppText>
          <AppText style={styles.count}>{count}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  count: { fontVariant: ['tabular-nums'] },
});

import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { formatMoney } from '@/domain/money';
import { toLocalDate } from '@/domain/periods';
import type { Currency } from '@/domain/types';
import { formatDate, formatTime } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { listUnlocks } from '@/services/audit';
import { AppText } from '@/ui/components/AppText';
import { Card } from '@/ui/components/Card';
import { spacing } from '@/ui/theme';

/** R3: the trace left by every unlock. */
export function UnlockJournal({
  envelopeId,
  currency,
}: {
  envelopeId: string;
  currency: Currency;
}) {
  const read = useCallback((db: AppDatabase) => listUnlocks(db, envelopeId), [envelopeId]);
  const entries = useDatabaseValue(read);
  if (entries.length === 0) return null;

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.envelope.journal}
      </AppText>
      {entries.map((entry) => (
        <View key={entry.id} accessible style={styles.entry}>
          <AppText variant="caption" color="textMuted">
            {formatDate(toLocalDate(entry.occurredAt))} · {formatTime(entry.occurredAt)}
          </AppText>
          <AppText variant="caption" style={styles.what}>
            {entry.permanent
              ? fr.envelope.journalRemoved
              : fr.envelope.journalOut(
                  formatMoney(entry.amount ?? 0, currency),
                  entry.toName ?? '',
                )}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  what: { flex: 1, textAlign: 'right' },
});

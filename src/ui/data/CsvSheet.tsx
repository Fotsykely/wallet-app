import { useCallback, useState } from 'react';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { periodBounds, periodContaining, shiftPeriod, toLocalDate } from '@/domain/periods';
import { fr } from '@/i18n/fr';
import { shareTextFile } from '@/io/files';
import { createTransactionsCsv } from '@/services/exportCsv';
import { getSettings } from '@/services/settings';
import { useSnackbar } from '@/stores/snackbar';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { useToday } from '@/ui/hooks/useToday';

const choices = [
  { value: 'all', label: fr.data.all },
  { value: 'thisMonth', label: fr.data.thisMonth },
  { value: 'lastMonth', label: fr.data.lastMonth },
] as const;

type Choice = (typeof choices)[number]['value'];

/** US16: the transactions of a period, for Excel or Google Sheets. */
export function CsvSheet({ onClose }: { onClose: () => void }) {
  const today = useToday();
  const [choice, setChoice] = useState<Choice>('all');
  const read = useCallback(
    (db: AppDatabase) => {
      if (choice === 'all') return createTransactionsCsv(db, {});
      const calendar = getSettings(db);
      const month = periodContaining('month', today, calendar);
      const period = choice === 'thisMonth' ? month : shiftPeriod(month, -1, calendar);
      return createTransactionsCsv(db, periodBounds(period));
    },
    [choice, today],
  );
  const { content, count } = useDatabaseValue(read);

  const share = async () => {
    try {
      await shareTextFile(`wallet-${toLocalDate(Date.now())}.csv`, content, 'text/csv');
      onClose();
    } catch {
      useSnackbar.getState().show({ message: fr.data.failed });
    }
  };

  return (
    <BottomSheet title={fr.data.csv} onClose={onClose}>
      <AppText variant="caption" color="textMuted">
        {fr.data.period}
      </AppText>
      <SegmentedControl options={choices} value={choice} onChange={setChoice} />
      {count === 0 && <AppText>{fr.data.nothingToExport}</AppText>}
      <Button label={fr.data.export(count)} disabled={count === 0} onPress={() => void share()} />
    </BottomSheet>
  );
}

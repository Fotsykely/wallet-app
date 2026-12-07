import { ArchiveRestore, FileSpreadsheet, Save } from 'lucide-react-native';
import { useState } from 'react';

import { toLocalDate } from '@/domain/periods';
import { fr } from '@/i18n/fr';
import { shareTextFile } from '@/io/files';
import { appContext } from '@/services/appContext';
import { createBackup, type Backup } from '@/services/backup';
import { useSnackbar } from '@/stores/snackbar';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { CsvSheet } from '@/ui/data/CsvSheet';
import { pickBackup } from '@/ui/data/pickBackup';
import { RestoreSheet } from '@/ui/data/RestoreSheet';

export function DataCard() {
  const [showsCsv, setShowsCsv] = useState(false);
  const [picked, setPicked] = useState<Backup | null>(null);

  const save = async () => {
    try {
      const now = Date.now();
      const content = JSON.stringify(createBackup(appContext.db, now), null, 2);
      await shareTextFile(`wallet-${toLocalDate(now)}.json`, content, 'application/json');
    } catch {
      useSnackbar.getState().show({ message: fr.data.failed });
    }
  };

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.data.title}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {fr.data.hint}
      </AppText>
      <Button icon={Save} label={fr.data.backup} onPress={() => void save()} />
      <Button
        variant="secondary"
        icon={FileSpreadsheet}
        label={fr.data.csv}
        onPress={() => setShowsCsv(true)}
      />
      <Button
        variant="secondary"
        icon={ArchiveRestore}
        label={fr.data.restore}
        onPress={() => void pickBackup().then(setPicked)}
      />
      {showsCsv && <CsvSheet onClose={() => setShowsCsv(false)} />}
      {picked && <RestoreSheet backup={picked} onClose={() => setPicked(null)} />}
    </Card>
  );
}

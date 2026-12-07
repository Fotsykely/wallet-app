import { Alert } from 'react-native';

import { toLocalDate } from '@/domain/periods';
import { formatDate } from '@/i18n/dates';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { restoreBackup, type Backup, type RestoreMode } from '@/services/backup';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';

type RestoreSheetProps = {
  backup: Backup;
  onClose: () => void;
};

/** Says what the file holds before doing anything with it. */
export function RestoreSheet({ backup, onClose }: RestoreSheetProps) {
  const restore = (mode: RestoreMode) => {
    const outcome = attempt(() => restoreBackup(appContext, backup, mode));
    useSnackbar.getState().show({
      message: outcome.ok ? fr.data.restored : errorMessage(outcome.violation),
    });
    onClose();
  };

  const confirmReplace = () =>
    Alert.alert(fr.data.replaceTitle, fr.data.replaceMessage, [
      { text: fr.actions.cancel, style: 'cancel' },
      { text: fr.data.replace, style: 'destructive', onPress: () => restore('replace') },
    ]);

  const alive = (rows: Backup['transactions']) =>
    rows.filter((row) => row.deleted_at === null && !row.is_system).length;

  return (
    <BottomSheet title={fr.data.restoreTitle} onClose={onClose}>
      <AppText>
        {fr.data.summary(
          formatDate(toLocalDate(Date.parse(backup.exported_at) || 0)),
          alive(backup.transactions),
          alive(backup.envelopes),
        )}
      </AppText>
      <Button label={fr.data.merge} onPress={() => restore('merge')} />
      <AppText variant="caption" color="textMuted">
        {fr.data.mergeHint}
      </AppText>
      <Button variant="secondary" label={fr.data.replace} onPress={confirmReplace} />
      <Button variant="ghost" label={fr.actions.cancel} onPress={onClose} />
    </BottomSheet>
  );
}

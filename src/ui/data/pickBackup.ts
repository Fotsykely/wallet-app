import { fr } from '@/i18n/fr';
import { pickTextFile } from '@/io/files';
import { parseBackup, type Backup } from '@/services/backup';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';

/** The backup chosen by the user, or null (nothing chosen, or not a backup: they are told). */
export async function pickBackup(): Promise<Backup | null> {
  const say = (message: string) => useSnackbar.getState().show({ message });
  try {
    const text = await pickTextFile();
    if (text === null) return null;
    const outcome = attempt(() => parseBackup(text));
    if (outcome.ok) return outcome.value;
    say(errorMessage(outcome.violation));
  } catch {
    say(fr.data.failed);
  }
  return null;
}

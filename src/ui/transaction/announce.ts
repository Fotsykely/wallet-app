import { formatMoney } from '@/domain/money';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { deleteTransaction, restoreTransaction } from '@/services/transactions';
import { useSnackbar } from '@/stores/snackbar';
import { attempt } from '@/ui/attempt';

import type { DraftType, Saved } from './draft';

/** Confirms a new transaction, and lets the user take it back. */
export function announceSaved(type: DraftType, saved: Saved, currency: Currency): void {
  let message: string = fr.form.saved[type];
  if (saved.overdraft) {
    message = `${message}. ${fr.form.overdraft(formatMoney(saved.overdraft, currency))}`;
  }
  if (saved.leftToAllocate) {
    message = `${message}. ${fr.form.toAllocate(formatMoney(saved.leftToAllocate, currency))}`;
  }
  useSnackbar.getState().show({
    message,
    action: {
      label: fr.actions.undo,
      run: () => attempt(() => deleteTransaction(appContext, saved.id)),
    },
  });
}

export function deleteWithUndo(id: string): boolean {
  const outcome = attempt(() => deleteTransaction(appContext, id));
  if (!outcome.ok) return false;

  useSnackbar.getState().show({
    message: fr.form.deleted,
    action: {
      label: fr.actions.undo,
      run: () => attempt(() => restoreTransaction(appContext, id)),
    },
  });
  return true;
}

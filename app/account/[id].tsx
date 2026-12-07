import { router, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useState } from 'react';

import { fr } from '@/i18n/fr';
import { getAccounts } from '@/services/accounts';
import { appContext } from '@/services/appContext';
import { AccountForm } from '@/ui/account/AccountForm';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalScreen } from '@/ui/components/ModalScreen';

export default function EditAccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: saving must not redraw this screen while it closes.
  const [{ account, canTransfer }] = useState(() => {
    const { accounts } = getAccounts(appContext.db);
    return {
      account: accounts.find((candidate) => candidate.id === id),
      canTransfer: accounts.filter((candidate) => !candidate.archived).length > 1,
    };
  });
  const close = () => router.back();

  if (!account) {
    return (
      <ModalScreen title={fr.account.editTitle} onClose={close}>
        <EmptyState icon={SearchX} title={fr.account.notFound} description="" />
      </ModalScreen>
    );
  }
  return (
    <AccountForm
      account={account}
      onClose={close}
      onTransfer={
        canTransfer && !account.archived
          ? () =>
              router.replace({
                pathname: '/transaction/new',
                params: { type: 'transfer', from: account.id },
              })
          : undefined
      }
    />
  );
}

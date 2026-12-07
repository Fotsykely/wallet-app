import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { appContext } from '@/services/appContext';
import { getTransaction } from '@/services/entry';
import { ReadOnlyTransaction } from '@/ui/transaction/ReadOnlyTransaction';
import { TransactionForm } from '@/ui/transaction/TransactionForm';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: saving or deleting must not redraw this screen while it closes.
  const [transaction] = useState(() => getTransaction(appContext.db, id));
  const close = () => router.back();

  const type = transaction?.type;
  if (type === 'expense' || type === 'income' || type === 'transfer') {
    return <TransactionForm initialType={type} existing={transaction} onClose={close} />;
  }
  return <ReadOnlyTransaction transaction={transaction} onClose={close} />;
}

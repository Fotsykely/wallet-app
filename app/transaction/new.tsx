import { router, useLocalSearchParams } from 'expo-router';

import { TransactionForm } from '@/ui/transaction/TransactionForm';

export default function NewTransactionScreen() {
  const { type, from } = useLocalSearchParams<{ type?: string; from?: string }>();

  return (
    <TransactionForm
      initialType={type === 'income' || type === 'transfer' ? type : 'expense'}
      initialAccountId={from}
      onClose={() => router.back()}
    />
  );
}

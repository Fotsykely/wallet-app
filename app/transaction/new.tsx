import { router, useLocalSearchParams } from 'expo-router';

import { TransactionForm } from '@/ui/transaction/TransactionForm';

export default function NewTransactionScreen() {
  const { type } = useLocalSearchParams<{ type?: string }>();

  return (
    <TransactionForm
      initialType={type === 'income' || type === 'transfer' ? type : 'expense'}
      onClose={() => router.back()}
    />
  );
}

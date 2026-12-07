import { router } from 'expo-router';

import { AccountForm } from '@/ui/account/AccountForm';

export default function NewAccountScreen() {
  return <AccountForm onClose={() => router.back()} />;
}

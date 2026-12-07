import { Wallet } from 'lucide-react-native';

import { fr } from '@/i18n/fr';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';

export default function BudgetScreen() {
  return (
    <Screen title={fr.tabs.budget}>
      <EmptyState
        icon={Wallet}
        title={fr.budget.emptyTitle}
        description={fr.budget.emptyDescription}
      />
    </Screen>
  );
}

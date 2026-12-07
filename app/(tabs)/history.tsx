import { History } from 'lucide-react-native';

import { fr } from '@/i18n/fr';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';

export default function HistoryScreen() {
  return (
    <Screen title={fr.tabs.history}>
      <EmptyState
        icon={History}
        title={fr.history.emptyTitle}
        description={fr.history.emptyDescription}
      />
    </Screen>
  );
}

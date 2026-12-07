import { Settings } from 'lucide-react-native';

import { fr } from '@/i18n/fr';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';

export default function SettingsScreen() {
  return (
    <Screen title={fr.tabs.settings}>
      <EmptyState
        icon={Settings}
        title={fr.settings.emptyTitle}
        description={fr.settings.emptyDescription}
      />
    </Screen>
  );
}

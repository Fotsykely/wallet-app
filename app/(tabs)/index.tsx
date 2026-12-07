import { House } from 'lucide-react-native';

import { fr } from '@/i18n/fr';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';

export default function HomeScreen() {
  return (
    <Screen title={fr.tabs.home}>
      <EmptyState icon={House} title={fr.home.emptyTitle} description={fr.home.emptyDescription} />
    </Screen>
  );
}

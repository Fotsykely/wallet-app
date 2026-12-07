import { CalendarClock } from 'lucide-react-native';

import { fr } from '@/i18n/fr';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';

export default function UpcomingScreen() {
  return (
    <Screen title={fr.tabs.upcoming}>
      <EmptyState
        icon={CalendarClock}
        title={fr.upcoming.emptyTitle}
        description={fr.upcoming.emptyDescription}
      />
    </Screen>
  );
}

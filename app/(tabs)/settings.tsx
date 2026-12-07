import { fr } from '@/i18n/fr';
import { DatabaseSummary } from '@/ui/components/DatabaseSummary';
import { Screen } from '@/ui/components/Screen';
import { CalendarCard } from '@/ui/settings/CalendarCard';

export default function SettingsScreen() {
  return (
    <Screen title={fr.tabs.settings}>
      <CalendarCard />
      <DatabaseSummary />
    </Screen>
  );
}

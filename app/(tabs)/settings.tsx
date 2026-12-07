import { fr } from '@/i18n/fr';
import { DatabaseSummary } from '@/ui/components/DatabaseSummary';
import { Screen } from '@/ui/components/Screen';
import { CalendarCard } from '@/ui/settings/CalendarCard';
import { CategoriesCard } from '@/ui/settings/CategoriesCard';
import { DataCard } from '@/ui/settings/DataCard';
import { NotificationsCard } from '@/ui/settings/NotificationsCard';
import { OverspendingCard } from '@/ui/settings/OverspendingCard';

export default function SettingsScreen() {
  return (
    <Screen title={fr.tabs.settings}>
      <CalendarCard />
      <OverspendingCard />
      <NotificationsCard />
      <CategoriesCard />
      <DataCard />
      <DatabaseSummary />
    </Screen>
  );
}

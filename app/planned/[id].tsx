import { router, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useState } from 'react';

import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getUpcoming } from '@/services/planned';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { PlannedDetail } from '@/ui/planned/PlannedDetail';

export default function PlannedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: confirming must not redraw this screen while it closes.
  const [planned] = useState(() => getUpcoming(appContext.db).items.find((item) => item.id === id));
  // A notification may open this screen with nothing behind it.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (planned) return <PlannedDetail planned={planned} onClose={close} />;
  return (
    <ModalScreen title={fr.planned.title} onClose={close}>
      <EmptyState icon={SearchX} title={fr.planned.notFound} description="" />
    </ModalScreen>
  );
}

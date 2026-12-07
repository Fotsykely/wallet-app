import { router, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useState } from 'react';

import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getEnvelope } from '@/services/budget';
import { EmptyState } from '@/ui/components/EmptyState';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { EnvelopeForm } from '@/ui/envelope/EnvelopeForm';

export default function EditEnvelopeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: saving must not redraw this screen while it closes.
  const [envelope] = useState(() => getEnvelope(appContext.db, id));
  const close = () => router.back();

  if (envelope) return <EnvelopeForm envelope={envelope} onClose={close} />;
  return (
    <ModalScreen title={fr.envelope.editTitle} onClose={close}>
      <EmptyState icon={SearchX} title={fr.envelope.notFound} description="" />
    </ModalScreen>
  );
}

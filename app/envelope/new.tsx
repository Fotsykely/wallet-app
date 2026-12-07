import { router } from 'expo-router';

import { EnvelopeForm } from '@/ui/envelope/EnvelopeForm';

export default function NewEnvelopeScreen() {
  return <EnvelopeForm onClose={() => router.back()} />;
}

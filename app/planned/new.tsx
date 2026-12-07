import { router } from 'expo-router';

import { PlannedForm } from '@/ui/planned/PlannedForm';

export default function NewPlannedScreen() {
  return <PlannedForm onClose={() => router.back()} />;
}

import type { ReactNode } from 'react';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { needsOnboarding } from '@/services/onboarding';

import { Welcome } from './Welcome';

/** Shows the welcome screen instead of the app until it has been answered. */
export function FirstLaunch({ children }: { children: ReactNode }) {
  const isFirstLaunch = useDatabaseValue(needsOnboarding);
  return isFirstLaunch ? <Welcome /> : children;
}

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toLocalDate, type LocalDate } from '@/domain/periods';

/** Today's date, refreshed when the app comes back to the screen. */
export function useToday(): LocalDate {
  const [today, setToday] = useState(() => toLocalDate(Date.now()));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(toLocalDate(Date.now()));
    });
    return () => subscription.remove();
  }, []);

  return today;
}

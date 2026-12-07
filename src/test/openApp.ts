import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { fr } from '@/i18n/fr';

/** Starts the app, answering the welcome screen if this database is brand new. */
export async function openApp(): Promise<void> {
  await renderRouter('./app');
  await screen.findByText(new RegExp(`^(${fr.tabs.home}|${fr.welcome.start})$`));

  const start = screen.queryByRole('button', { name: fr.welcome.start });
  if (start) {
    await fireEvent.press(start);
    await act(() => jest.advanceTimersByTime(50));
  }
  await screen.findByRole('tab', { name: fr.tabs.home });
}

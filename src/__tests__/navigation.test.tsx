import { renderRouter, screen } from 'expo-router/testing-library';
import { fireEvent } from '@testing-library/react-native';

import { fr } from '@/i18n/fr';

describe('app shell', () => {
  it('shows the five tabs and starts on the home screen', async () => {
    await renderRouter('./app');

    for (const label of Object.values(fr.tabs)) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }
    expect(screen.getByText(fr.home.emptyTitle)).toBeTruthy();
  });

  it('switches tabs', async () => {
    await renderRouter('./app');

    await fireEvent.press(screen.getByRole('tab', { name: fr.tabs.budget }));

    expect(screen).toHavePathname('/budget');
    expect(screen.getByText(fr.budget.emptyTitle)).toBeTruthy();
  });

  it('opens the new transaction screen from the "+" button', async () => {
    await renderRouter('./app');

    await fireEvent.press(screen.getByRole('button', { name: fr.actions.addTransaction }));

    expect(screen).toHavePathname('/transaction/new');
  });
});

import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import * as seed from '@/db/seed';
import { fr } from '@/i18n/fr';

// Only the SQLite engine is swapped: the app still runs its own migrations and seed on start.
jest.mock('@/db/client', () => {
  const Database = jest.requireActual('better-sqlite3');
  const { drizzle } = jest.requireActual('drizzle-orm/better-sqlite3');
  const schema = jest.requireActual('@/db/schema');
  return { db: drizzle(new Database(':memory:'), { schema }) };
});

jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: () => ({ remove: () => {} }),
}));

async function renderApp() {
  await renderRouter('./app');
  // The first frames are empty while the database gets ready.
  await screen.findByRole('tab', { name: fr.tabs.home });
}

describe('app shell', () => {
  it('shows the five tabs and starts on the home screen', async () => {
    await renderApp();

    for (const label of Object.values(fr.tabs)) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }
    expect(screen.getByText(fr.home.emptyTitle)).toBeTruthy();
  });

  it('switches tabs', async () => {
    await renderApp();

    await fireEvent.press(screen.getByRole('tab', { name: fr.tabs.budget }));

    expect(screen).toHavePathname('/budget');
    expect(screen.getByText(fr.budget.emptyTitle)).toBeTruthy();
  });

  it('opens the new transaction screen from the "+" button', async () => {
    await renderApp();

    await fireEvent.press(screen.getByRole('button', { name: fr.actions.addTransaction }));

    expect(screen).toHavePathname('/transaction/new');
  });

  it('shows the migrated and seeded database in the settings', async () => {
    await renderApp();

    await fireEvent.press(screen.getByRole('tab', { name: fr.tabs.settings }));

    expect(await screen.findByText('6')).toBeTruthy();
    expect(screen.getByText(fr.database.envelopes)).toBeTruthy();
    expect(screen.getByText('0\u00A0Ar', { normalizer: (text) => text })).toBeTruthy();
    expect(screen.getByText(fr.database.consistent)).toBeTruthy();
  });

  it('explains the problem instead of opening when the database cannot be prepared', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(seed, 'seedDatabase').mockImplementationOnce(() => {
      throw new Error('disk is full');
    });

    await renderRouter('./app');

    expect(await screen.findByText(fr.database.errorTitle)).toBeTruthy();
    expect(screen.queryByRole('tab', { name: fr.tabs.home })).toBeNull();
  });
});

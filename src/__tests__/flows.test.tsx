import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { fr } from '@/i18n/fr';
import { useSnackbar } from '@/stores/snackbar';

jest.mock('@/db/client', () => jest.requireActual('@/test/memoryClient'));
jest.mock('expo-sqlite', () => jest.requireActual('@/test/memorySqlite'));

const { sqlite } = jest.requireMock('@/db/client');

/** Amounts use non-breaking spaces: compare them with ordinary ones. */
const money = (amount: string) => new RegExp(`^${amount.replace(/ /g, '\\s')}\\sAr$`);

async function renderApp() {
  await renderRouter('./app');
  await screen.findByRole('tab', { name: fr.tabs.home });
}

/** Lets the screens read the database again. */
const settle = () => act(() => jest.advanceTimersByTime(50));

async function press(name: string | RegExp, role: 'button' | 'radio' | 'tab' = 'button') {
  // When a sheet or a modal is open, its control is the last one rendered.
  const matches = screen.getAllByRole(role, { name });
  await fireEvent.press(matches[matches.length - 1]);
  await settle();
}

async function type(...keys: string[]) {
  for (const key of keys) await press(key);
}

/** Receives money and puts part of it into the first envelope, "Courses". */
async function fundGroceries() {
  await press(fr.home.addIncome);
  await type('1', '0', '0', '000');
  await press(fr.form.save);
  await press(fr.home.allocate);
  await type('5', '0', '000');
  await press(fr.allocate.confirm);
}

const groceries = (amount: string) => new RegExp(`^Courses, ${amount}\\sAr`);

afterEach(() => {
  sqlite.exec('DELETE FROM allocations; DELETE FROM transactions; DELETE FROM planned_expenses;');
  useSnackbar.getState().hide();
});

describe('daily use', () => {
  it('guides a first use: income, then allocation', async () => {
    await renderApp();
    expect(screen.getByText(fr.home.startTitle)).toBeTruthy();

    await fundGroceries();

    expect(screen.queryByText(fr.home.startTitle)).toBeNull();
    expect(screen.getByRole('button', { name: groceries('50\\s000') })).toBeTruthy();
    expect(screen.getAllByText(money('50 000')).length).toBeGreaterThan(0);
  });

  it('US01: records an expense with "+", the amount and "save"', async () => {
    await renderApp();
    await fundGroceries();

    await press(fr.actions.addTransaction);
    await type('5', '000');
    await press(fr.form.save);

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: groceries('45\\s000') })).toBeTruthy();
    expect(screen.getByText(fr.form.saved.expense)).toBeTruthy();
  });

  it('US09: blocks an overspend and takes the difference elsewhere', async () => {
    await renderApp();
    await fundGroceries();

    await press(fr.actions.addTransaction);
    await type('6', '0', '000');
    expect(screen.getByText(/^Il manque 10\s000\sAr dans Courses$/)).toBeTruthy();

    await press(fr.form.save);
    expect(screen.getByText(fr.cover.title('Courses'))).toBeTruthy();

    await press(new RegExp(`^${fr.seed.unallocated}, `));

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: groceries('0') })).toBeTruthy();
  });

  it('US09: or reduces the amount to what is left', async () => {
    await renderApp();
    await fundGroceries();

    await press(fr.actions.addTransaction);
    await type('6', '0', '000');
    await press(fr.form.save);
    await press(/^Réduire à 50\s000\sAr$/);

    expect(screen).toHavePathname('/transaction/new');
    expect(screen.getByText(/^Reste dans Courses : 0\sAr$/)).toBeTruthy();
  });

  it('US03: deletes from the history, and undoes it', async () => {
    await renderApp();
    await fundGroceries();
    await press(fr.actions.addTransaction);
    await type('7', '000');
    await press(fr.form.save);
    await press(fr.tabs.history, 'tab');
    const row = /^Courses, −7\s000\sAr/;

    await press(row);
    await press(fr.actions.delete);

    expect(screen.queryByRole('button', { name: row })).toBeNull();
    await press(fr.actions.undo);
    expect(screen.getByRole('button', { name: row })).toBeTruthy();
  });

  it('keeps "undo" on screen for 5 seconds', async () => {
    await renderApp();
    await press(fr.home.addIncome);
    await type('1', '000');
    await press(fr.form.save);

    await act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByRole('button', { name: fr.actions.undo })).toBeTruthy();
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.queryByRole('button', { name: fr.actions.undo })).toBeNull();
  });

  it('US03: edits an expense', async () => {
    await renderApp();
    await fundGroceries();
    await press(fr.actions.addTransaction);
    await type('7', '000');
    await press(fr.form.save);
    await press(fr.tabs.history, 'tab');

    await press(/^Courses, −7\s000\sAr/);
    await press(fr.form.eraseKey);
    await type('5');
    await press(fr.form.save);

    expect(screen.getByRole('button', { name: /^Courses, −7\s005\sAr/ })).toBeTruthy();
  });

  it('US05: filters the history', async () => {
    await renderApp();
    await fundGroceries();
    await press(fr.actions.addTransaction);
    await type('7', '000');
    await press(fr.form.save);
    await press(fr.tabs.history, 'tab');
    expect(screen.getByRole('button', { name: /^Courses, −7\s000\sAr/ })).toBeTruthy();

    await press(fr.history.filters);
    await press(fr.types.income, 'radio');
    await press(fr.actions.done);

    expect(screen.queryByRole('button', { name: /^Courses, −7\s000\sAr/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Revenu, \+100\s000\sAr/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: fr.history.activeFilters(1) })).toBeTruthy();
  });

  it('records a frequent expense with a single touch', async () => {
    await renderApp();
    await fundGroceries();
    for (let i = 0; i < 2; i++) {
      await press(fr.actions.addTransaction);
      await type('2', '000');
      await press(fr.form.save);
    }

    await press(fr.actions.addTransaction);
    await press(/^Courses, 2\s000\sAr$/);

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: groceries('44\\s000') })).toBeTruthy();
  });

  it('changes the day the budget month starts', async () => {
    await renderApp();
    await press(fr.tabs.settings, 'tab');

    await press(fr.settings.laterDay);

    expect(screen.getByText('2')).toBeTruthy();
  });
});

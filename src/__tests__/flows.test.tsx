import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import { fr } from '@/i18n/fr';
import { useSnackbar } from '@/stores/snackbar';
import { openApp } from '@/test/openApp';

jest.mock('@/db/client', () => jest.requireActual('@/test/memoryClient'));
jest.mock('expo-sqlite', () => jest.requireActual('@/test/memorySqlite'));

const { sqlite } = jest.requireMock('@/db/client');
const { items: secureItems } = SecureStore as unknown as { items: Map<string, string> };
/** The data of a first launch, restored after each test. */
const SEEDED_IDS = () =>
  Object.fromEntries(
    ['accounts', 'envelopes', 'categories'].map((table) => [
      table,
      sqlite
        .prepare(`SELECT id FROM ${table}`)
        .all()
        .map(({ id }: { id: string }) => `'${id}'`)
        .join(','),
    ]),
  );
let seeded: Record<string, string>;

/** Amounts use non-breaking spaces: compare them with ordinary ones. */
const money = (amount: string) => new RegExp(`^${amount.replace(/ /g, '\\s')}\\sAr$`);

async function renderApp() {
  await openApp();
  seeded ??= SEEDED_IDS();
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
  await press(fr.move.allocate);
}

const groceries = (amount: string) => new RegExp(`^Courses, ${amount}\\sAr`);

const fill = async (label: string, value: string) => {
  await fireEvent.changeText(screen.getByLabelText(label), value);
  await settle();
};

/** Back to a database that has never been welcomed. */
const forgetOnboarding = () =>
  sqlite.exec(
    "DELETE FROM settings WHERE key = 'onboarding_done'; UPDATE accounts SET initial_balance = 0;",
  );

afterEach(() => {
  seeded ??= SEEDED_IDS();
  sqlite.exec(`
    DELETE FROM allocations; DELETE FROM transactions; DELETE FROM planned_expenses;
    DELETE FROM audit_log;
    DELETE FROM accounts WHERE id NOT IN (${seeded.accounts});
    DELETE FROM envelopes WHERE id NOT IN (${seeded.envelopes});
    DELETE FROM categories WHERE id NOT IN (${seeded.categories});
    UPDATE envelopes SET archived = 0, monthly_target = 0;
    UPDATE settings SET value = 'false' WHERE key = 'soft_mode';
    DELETE FROM settings WHERE key = 'income_allocation_rules';
    DELETE FROM settings WHERE key LIKE 'notif%';
  `);
  secureItems.clear();
  useSnackbar.getState().hide();
  jest.restoreAllMocks();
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

describe('budget', () => {
  // These journeys chain many touches.
  jest.setTimeout(30_000);

  const savings = (amount: string) => new RegExp(`^Épargne, ${amount}\\sAr`);

  async function openBudget() {
    await press(fr.tabs.budget, 'tab');
  }

  /** Receives 100 000 Ar, then moves 20 000 into the locked savings, choosing the code. */
  async function saveMoneyWithCode() {
    await press(fr.home.addIncome);
    await type('1', '0', '0', '000');
    await press(fr.form.save);
    await openBudget();
    await press(savings('0'));
    await press(fr.budget.addMoney);
    await type('2', '0', '000');
    await press(fr.move.allocate);
    // First locked money on a phone without fingerprint: a code is chosen, typed twice.
    expect(screen.getByText(fr.security.createTitle)).toBeTruthy();
    await type('4', '8', '2', '1');
    await type('4', '8', '2', '1');
  }

  async function takeOutOfSavings() {
    await press(savings('20\\s000'));
    await press(fr.budget.moveMoney);
    await type('5', '000');
    await press(fr.move.confirm);
  }

  it('US07: creates an envelope', async () => {
    await renderApp();
    await openBudget();

    await press(fr.budget.newEnvelope);
    await fill(fr.envelope.name, 'Santé');
    await fill(fr.envelope.monthlyTarget, '30000');
    await press(fr.icons['heart-pulse'], 'radio');
    await press(fr.actions.save);

    expect(screen).toHavePathname('/budget');
    expect(screen.getByRole('button', { name: /^Santé, 0\sAr/ })).toBeTruthy();
    expect(screen.getByText(/^Prévu : 30\s000\sAr par mois$/)).toBeTruthy();
  });

  it('refuses a name already taken, and says why', async () => {
    await renderApp();
    await openBudget();

    await press(fr.budget.newEnvelope);
    await fill(fr.envelope.name, 'courses');
    await press(fr.actions.save);

    expect(screen).toHavePathname('/envelope/new');
    expect(screen.getByText(fr.errors.duplicate_name)).toBeTruthy();
  });

  it('US10: keeps savings behind the code', async () => {
    await renderApp();
    await saveMoneyWithCode();
    expect(screen.getByRole('button', { name: savings('20\\s000') })).toBeTruthy();
    // The money does not come back with a simple "undo".
    expect(screen.queryByRole('button', { name: fr.actions.undo })).toBeNull();

    await takeOutOfSavings();
    await type('0', '0', '0', '0');
    expect(screen.getByText(fr.security.wrong)).toBeTruthy();
    expect(screen.getByRole('button', { name: savings('20\\s000') })).toBeTruthy();

    await type('4', '8', '2', '1');
    expect(screen.getByRole('button', { name: savings('15\\s000') })).toBeTruthy();
  });

  it('US10: uses the fingerprint when the phone has one', async () => {
    jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValue(true);
    jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValue(true);
    const prompt = jest.mocked(LocalAuthentication.authenticateAsync);
    await renderApp();
    await press(fr.home.addIncome);
    await type('1', '0', '0', '000');
    await press(fr.form.save);
    await openBudget();
    await press(savings('0'));
    await press(fr.budget.addMoney);
    await type('2', '0', '000');
    await press(fr.move.allocate);
    expect(prompt).not.toHaveBeenCalled();

    prompt.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await takeOutOfSavings();
    expect(screen.getByRole('button', { name: savings('20\\s000') })).toBeTruthy();

    await press(fr.move.confirm);
    expect(screen.getByRole('button', { name: savings('15\\s000') })).toBeTruthy();
    jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValue(false);
    jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValue(false);
  });

  it('US10: a double tap while the fingerprint is asked moves the money once', async () => {
    jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValue(true);
    jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValue(true);
    let answer = () => {};
    jest
      .mocked(LocalAuthentication.authenticateAsync)
      .mockImplementationOnce(
        () => new Promise((resolve) => (answer = () => resolve({ success: true }))),
      );
    await renderApp();
    await press(fr.home.addIncome);
    await type('1', '0', '0', '000');
    await press(fr.form.save);
    await openBudget();
    await press(savings('0'));
    await press(fr.budget.addMoney);
    await type('2', '0', '000');
    await press(fr.move.allocate);

    await takeOutOfSavings();
    await press(fr.move.confirm);
    await act(async () => answer());
    await settle();

    expect(screen.getByRole('button', { name: savings('15\\s000') })).toBeTruthy();
    jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValue(false);
    jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValue(false);
  });

  it('US10: a forgotten code is replaced after the phone is unlocked', async () => {
    await renderApp();
    await saveMoneyWithCode();
    await takeOutOfSavings();

    await press(fr.security.forgot);
    expect(screen.getByText(fr.security.forgotUnavailable)).toBeTruthy();

    jest.mocked(LocalAuthentication.getEnrolledLevelAsync).mockResolvedValue(1);
    await press(fr.security.forgot);
    await type('1', '3', '5', '7');
    await type('1', '3', '5', '7');

    expect(screen.getByRole('button', { name: savings('15\\s000') })).toBeTruthy();
    jest.mocked(LocalAuthentication.getEnrolledLevelAsync).mockResolvedValue(0);
  });

  it('US08: fills the envelopes according to the planned amounts', async () => {
    await renderApp();
    sqlite.exec("UPDATE envelopes SET monthly_target = 30000 WHERE name = 'Courses'");
    await press(fr.home.addIncome);
    await type('1', '0', '0', '000');
    await press(fr.form.save);
    await openBudget();

    await press(fr.budget.fill);
    await press(/^Répartir 30\s000\sAr$/);

    expect(screen.getByRole('button', { name: groceries('30\\s000') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: fr.budget.fill })).toBeNull();
  });

  it('F5: adds an account, then transfers from it', async () => {
    await renderApp();
    await openBudget();
    await press(fr.budget.accounts, 'radio');

    await press(fr.budget.newAccount);
    await fill(fr.account.name, 'MVola');
    await press(fr.account.types.mobile_money, 'radio');
    await fill(fr.account.initialBalance, '40000');
    await press(fr.actions.save);
    expect(screen.getByRole('button', { name: /^MVola, 40\s000\sAr/ })).toBeTruthy();

    await press(/^MVola, /);
    await press(fr.account.transferFrom);
    await type('1', '5', '000');
    await press(fr.form.save);

    expect(screen.getByRole('button', { name: /^MVola, 25\s000\sAr/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Espèces, 15\s000\sAr/ })).toBeTruthy();
  });

  it('F5: adjusts an account to its real balance', async () => {
    await renderApp();
    await openBudget();
    await press(fr.budget.accounts, 'radio');

    await press(/^Espèces, /);
    await fill(fr.account.actualBalance, '8000');
    await press(/^Ajuster de \+8\s000\sAr$/);

    expect(screen.getByRole('button', { name: /^Espèces, 8\s000\sAr/ })).toBeTruthy();
  });

  it('archives an envelope after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.at(-1)?.onPress?.();
    });
    await renderApp();
    await fundGroceries();
    await openBudget();

    await press(groceries('50\\s000'));
    await press(fr.budget.editEnvelope);
    await press(fr.actions.archive);

    expect(alert).toHaveBeenCalled();
    expect(screen).toHavePathname('/budget');
    expect(screen.queryByRole('button', { name: /^Courses, / })).toBeNull();
    expect(screen.getAllByText(money('100 000')).length).toBeGreaterThan(0);
  });

  it('R5: shares an income automatically', async () => {
    await renderApp();
    await openBudget();
    await press(fr.budget.incomeRules);
    await fill(fr.incomeRules.percentOf('Courses'), '25');
    await press(fr.actions.save);

    await press(fr.tabs.home, 'tab');
    await press(fr.home.addIncome);
    await type('1', '0', '0', '000');
    await press(fr.form.save);

    expect(screen.getByRole('button', { name: groceries('25\\s000') })).toBeTruthy();
  });

  it('R2: lets an overspend through in soft mode', async () => {
    await renderApp();
    await fundGroceries();
    await press(fr.tabs.settings, 'tab');
    await fireEvent(screen.getByLabelText(fr.settings.softMode), 'valueChange', true);
    await settle();

    await press(fr.actions.addTransaction);
    await type('6', '0', '000');
    await press(fr.form.save);

    await press(fr.tabs.home, 'tab');
    expect(screen.getByRole('button', { name: groceries('-10\\s000') })).toBeTruthy();
  });

  it('manages categories', async () => {
    await renderApp();
    await press(fr.tabs.settings, 'tab');

    await fill(fr.categories.name, 'Restaurant');
    await press(fr.actions.add);
    expect(screen.getByText('Restaurant')).toBeTruthy();

    await press(fr.categories.remove('Restaurant'));
    expect(screen.queryByText('Restaurant')).toBeNull();
  });
});

describe('planned expenses', () => {
  jest.setTimeout(30_000);

  const watch = /^Montre, 20\s000\sAr, Demain/;

  /** Funds "Courses" with 50 000 Ar, then plans a 20 000 Ar purchase for tomorrow. */
  async function planWatch() {
    await renderApp();
    await fundGroceries();
    await press(fr.tabs.upcoming, 'tab');
    await press(fr.upcoming.add);
    await fill(fr.planned.amount, '20000');
    await fill(fr.planned.note, 'Montre');
    await press(fr.planned.save);
  }

  it('US12: reserves the money and shows the countdown', async () => {
    await planWatch();

    expect(screen.getByRole('button', { name: watch })).toBeTruthy();
    expect(screen.getByText(fr.upcoming.reserved)).toBeTruthy();

    await press(fr.tabs.home, 'tab');
    expect(screen.getByRole('button', { name: groceries('30\\s000') })).toBeTruthy();
    expect(screen.getByText(fr.home.nextPlanned)).toBeTruthy();
  });

  it('US13: confirms with the amount really paid', async () => {
    await planWatch();

    await press(watch);
    await fill(fr.planned.amount, '25000');
    await press(fr.planned.confirm);

    expect(screen).toHavePathname('/upcoming');
    expect(screen.getByText(fr.upcoming.emptyTitle)).toBeTruthy();
    await press(fr.tabs.home, 'tab');
    expect(screen.getByRole('button', { name: groceries('25\\s000') })).toBeTruthy();
  });

  it('US13: cancels, then undoes the cancellation', async () => {
    await planWatch();

    await press(watch);
    await press(fr.planned.cancel);
    expect(screen.getByText(fr.upcoming.emptyTitle)).toBeTruthy();

    await press(fr.actions.undo);
    expect(screen.getByRole('button', { name: watch })).toBeTruthy();
  });

  it('US13: postpones', async () => {
    await planWatch();

    await press(watch);
    await press(fr.dates.inDays(7));

    expect(screen.getByRole('button', { name: /^Montre, 20\s000\sAr, Dans 7 jours/ })).toBeTruthy();
  });

  it('R6: warns that the envelope is short, and offers to cover on the day', async () => {
    await renderApp();
    await fundGroceries();
    await press(fr.tabs.upcoming, 'tab');
    await press(fr.upcoming.add);
    await fill(fr.planned.amount, '60000');
    expect(screen.getByText(/^Il manque 10\s000\sAr dans Courses/)).toBeTruthy();
    await press(fr.planned.save);

    await press(/^Courses, 60\s000\sAr, Demain/);
    await press(fr.planned.confirm);

    expect(screen.getByText(fr.cover.title('Courses'))).toBeTruthy();
    await press(new RegExp(`^${fr.seed.unallocated}, `));
    expect(screen.getByText(fr.upcoming.emptyTitle)).toBeTruthy();
  });
});

describe('notifications', () => {
  jest.setTimeout(30_000);

  const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
  const titles = () => schedule.mock.calls.map(([request]) => request.content.title);

  async function enableNotifications() {
    await press(fr.tabs.settings, 'tab');
    await fireEvent(screen.getByLabelText(fr.notifications.enabled), 'valueChange', true);
    await settle();
  }

  beforeEach(() => schedule.mockClear());

  it('US13: schedules the reminders of planned expenses', async () => {
    await renderApp();
    await fundGroceries();
    await enableNotifications();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();

    await press(fr.tabs.upcoming, 'tab');
    await press(fr.upcoming.add);
    await fill(fr.planned.amount, '20000');
    await press(fr.planned.save);

    // Tomorrow: whatever the time of day, at least the reminder of the day itself.
    expect(titles()).toContain(fr.notifications.plannedTitle.day);
  });

  it('US20: warns when an envelope is nearly empty', async () => {
    await renderApp();
    await fundGroceries();
    await enableNotifications();

    await press(fr.actions.addTransaction);
    await type('4', '5', '000');
    await press(fr.form.save);

    expect(titles()).toContain(fr.notifications.lowTitle('Courses'));
  });

  it('offers reminders after the first planned expense only', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderApp();
    await fundGroceries();
    await press(fr.tabs.upcoming, 'tab');
    for (let i = 0; i < 2; i++) {
      await press(fr.upcoming.add);
      await fill(fr.planned.amount, '1000');
      await press(fr.planned.save);
    }

    expect(alert).toHaveBeenCalledTimes(1);
    expect(schedule).not.toHaveBeenCalled();
  });
});

describe('my data', () => {
  jest.setTimeout(30_000);

  const { files } = FileSystem as unknown as { files: Map<string, string> };

  async function openSettings() {
    await press(fr.tabs.settings, 'tab');
  }

  /** The user picks a file with this content. */
  function pick(content: string) {
    files.set('picked.json', content);
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'picked.json', name: 'picked.json', lastModified: 0 }],
    });
  }

  it('US16/US17: saves everything, then restores it after a loss', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.at(-1)?.onPress?.();
    });
    await renderApp();
    await fundGroceries();
    await openSettings();
    await press(fr.data.backup);
    const [uri] = jest.mocked(Sharing.shareAsync).mock.calls.at(-1)!;
    const saved = files.get(uri)!;
    expect(JSON.parse(saved).transactions).toHaveLength(1);

    sqlite.exec('DELETE FROM allocations; DELETE FROM transactions;');
    pick(saved);
    await press(fr.data.restore);
    expect(screen.getByText(/1 transactions, 5 enveloppes/)).toBeTruthy();
    await press(fr.data.replace);

    await press(fr.tabs.home, 'tab');
    expect(screen.getByRole('button', { name: groceries('50\\s000') })).toBeTruthy();
  });

  it('US17: starts from a backup on a new phone', async () => {
    await renderApp();
    await fundGroceries();
    await openSettings();
    await press(fr.data.backup);
    const [uri] = jest.mocked(Sharing.shareAsync).mock.calls.at(-1)!;
    const saved = files.get(uri)!;
    await screen.unmount();

    sqlite.exec('DELETE FROM allocations; DELETE FROM transactions;');
    forgetOnboarding();
    pick(saved);
    await renderRouter('./app');
    await screen.findByText(fr.welcome.title);
    await press(fr.welcome.restore);

    expect(screen.getByRole('button', { name: groceries('50\\s000') })).toBeTruthy();
  });

  it('refuses a file that is not a backup', async () => {
    await renderApp();
    await openSettings();
    pick('{"hello": "world"}');

    await press(fr.data.restore);

    expect(screen.getByText(fr.errors.invalid_backup)).toBeTruthy();
  });

  it('US16: exports a spreadsheet of the transactions', async () => {
    await renderApp();
    await fundGroceries();
    await openSettings();

    await press(fr.data.csv);
    await press(fr.data.export(1));

    const [uri, options] = jest.mocked(Sharing.shareAsync).mock.calls.at(-1)!;
    expect(options).toMatchObject({ mimeType: 'text/csv' });
    expect(files.get(uri)).toContain('income,100000,Espèces');
  });
});

describe('first launch', () => {
  jest.setTimeout(30_000);

  it('asks what is already there, which then waits to be allocated', async () => {
    forgetOnboarding();
    await renderRouter('./app');
    await screen.findByText(fr.welcome.title);

    await fill(fr.account.types.cash, '40000');
    await fill(fr.account.types.mobile_money, '15000');
    await press(fr.welcome.start);

    expect(screen.getByRole('tab', { name: fr.tabs.home })).toBeTruthy();
    expect(screen.getByText(money('55 000'))).toBeTruthy();
    forgetOnboarding();
    sqlite.exec("DELETE FROM accounts WHERE type = 'mobile_money'");
  });
});

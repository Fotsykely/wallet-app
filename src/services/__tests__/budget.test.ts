import { eq } from 'drizzle-orm';

import { envelopes } from '@/db/schema';
import { createTestContext, violationOf } from '@/test/createTestContext';

import {
  archiveAccount,
  createAccount,
  getAccounts,
  restoreAccount,
  updateAccount,
} from '../accounts';
import { listUnlocks } from '../audit';
import { getBudgetOverview } from '../budget';
import { createCategory, deleteCategory, getCategories } from '../categories';
import {
  archiveEnvelope,
  createEnvelope,
  fillFromMonthlyTargets,
  previewMonthlyFill,
  reorderEnvelope,
  updateEnvelope,
  type EnvelopeInput,
} from '../envelopes';
import { getEntryOptions } from '../entry';
import { createPlannedExpense } from '../planned';
import { closeRollover, getRolloverProposal } from '../rollover';
import { getSettings, setIncomeRules, setSoftMode } from '../settings';
import {
  addExpense,
  addIncome,
  addTransfer,
  adjustAccountBalance,
  deleteTransaction,
  restoreTransaction,
} from '../transactions';

const at = (iso: string) => new Date(iso).getTime();

const envelope: EnvelopeInput = {
  name: 'Health',
  icon: 'receipt',
  color: 'rose',
  monthlyTarget: 0,
  isLocked: false,
  rollover: true,
};

describe('envelopes', () => {
  it('moves an envelope up or down the list', () => {
    const { context, db, ids } = createTestContext();
    const order = () => getBudgetOverview(db, '2026-12-07').envelopes.map((e) => e.id);
    const [first, second] = order();

    reorderEnvelope(context, second, -1);
    expect(order().slice(0, 2)).toEqual([second, first]);

    reorderEnvelope(context, second, -1);
    expect(order()[0]).toBe(second);
    reorderEnvelope(context, ids.savings, 1);
    expect(order().at(-1)).toBe(ids.savings);
  });

  it('US07: creates an envelope at the end of the list', () => {
    const { context, db } = createTestContext();

    const id = createEnvelope(context, { ...envelope, name: '  Health ', monthlyTarget: 500 });

    const list = getBudgetOverview(db, '2026-12-07').envelopes;
    expect(list.at(-1)).toMatchObject({ id, name: 'Health', monthlyTarget: 500, remaining: 0 });
  });

  it('refuses a missing or repeated name, and a negative target', () => {
    const { context, ids } = createTestContext();
    const create = (changes: Partial<EnvelopeInput>) =>
      violationOf(() => createEnvelope(context, { ...envelope, ...changes })).code;

    expect(create({ name: '  ' })).toBe('missing_name');
    expect(create({ name: 'courses' })).toBe('duplicate_name');
    expect(create({ monthlyTarget: -1 })).toBe('invalid_amount');
    expect(violationOf(() => updateEnvelope(context, ids.unallocated, envelope)).code).toBe(
      'system_envelope',
    );
  });

  it('keeps its own name when edited', () => {
    const { context, db, ids } = createTestContext();

    updateEnvelope(context, ids.groceries, { ...envelope, name: 'Courses', monthlyTarget: 900 });

    expect(db.select().from(envelopes).where(eq(envelopes.id, ids.groceries)).get()).toMatchObject({
      name: 'Courses',
      monthlyTarget: 900,
    });
  });

  it('R3: removing a lock needs an unlock, and leaves a trace', () => {
    const { context, db, ids } = createTestContext();
    const open = { ...envelope, name: 'Épargne', isLocked: false };

    expect(violationOf(() => updateEnvelope(context, ids.savings, open)).code).toBe(
      'envelope_locked',
    );
    updateEnvelope(context, ids.savings, open, { unlockConfirmed: true });

    expect(listUnlocks(db, ids.savings)).toMatchObject([{ permanent: true }]);
  });

  it('gives the rest back to "À répartir" when archiving', () => {
    const { context, balances, db, fund, ids } = createTestContext();
    fund(ids.groceries, 800);

    archiveEnvelope(context, ids.groceries);

    expect(balances()).toMatchObject({ unallocated: 800, invariantGap: 0 });
    expect(getBudgetOverview(db, '2026-12-07').envelopes.map((e) => e.id)).not.toContain(
      ids.groceries,
    );
  });

  it('pays an overdraft from "À répartir" when archiving', () => {
    const { context, balances, fund, ids, setSetting } = createTestContext();
    fund(ids.unallocated, 1000);
    setSetting('soft_mode', 'true');
    addExpense(context, { amount: 300, envelopeId: ids.leisure, accountId: ids.cash });

    archiveEnvelope(context, ids.leisure);

    expect(balances().envelopes[ids.leisure]).toBe(0);
    expect(balances().unallocated).toBe(700);
  });

  it('R3: archiving locked savings needs an unlock', () => {
    const { context, balances, db, fund, ids } = createTestContext();
    fund(ids.savings, 500);

    expect(violationOf(() => archiveEnvelope(context, ids.savings)).code).toBe('envelope_locked');
    archiveEnvelope(context, ids.savings, { unlockConfirmed: true });

    expect(balances().unallocated).toBe(500);
    expect(listUnlocks(db, ids.savings)).toMatchObject([{ amount: 500, toName: 'À répartir' }]);
  });

  it('refuses to archive money reserved for a planned expense', () => {
    const { context, ids } = createTestContext();
    createPlannedExpense(context, {
      amount: 100,
      envelopeId: ids.leisure,
      dueDate: '2026-12-20',
    });

    expect(violationOf(() => archiveEnvelope(context, ids.leisure)).code).toBe('has_planned');
  });

  it('refuses to lock money reserved for a planned expense', () => {
    const { context, ids } = createTestContext();
    createPlannedExpense(context, {
      amount: 100,
      envelopeId: ids.leisure,
      dueDate: '2026-12-20',
    });

    expect(
      violationOf(() =>
        updateEnvelope(context, ids.leisure, { ...envelope, name: 'Loisirs', isLocked: true }),
      ).code,
    ).toBe('has_planned');
  });

  it('never leaves money in an archived envelope when an old expense changes', () => {
    const { context, balances, fund, ids } = createTestContext();
    fund(ids.leisure, 1000);
    const { id } = addExpense(context, {
      amount: 400,
      envelopeId: ids.leisure,
      accountId: ids.cash,
    });
    archiveEnvelope(context, ids.leisure);

    deleteTransaction(context, id);
    expect(balances().envelopes[ids.leisure]).toBe(0);
    expect(balances().unallocated).toBe(1000);

    restoreTransaction(context, id);
    expect(balances().envelopes[ids.leisure]).toBe(0);
    expect(balances()).toMatchObject({ unallocated: 600, invariantGap: 0 });
  });

  it('previews the monthly fill before doing it', () => {
    const { context, balances, db, fund, ids } = createTestContext();
    updateEnvelope(context, ids.groceries, { ...envelope, name: 'Courses', monthlyTarget: 600 });
    updateEnvelope(context, ids.transport, { ...envelope, name: 'Transport', monthlyTarget: 600 });
    fund(ids.unallocated, 1000);

    expect(
      previewMonthlyFill(db, at('2026-12-07T10:00:00Z')).map(({ name, amount }) => [name, amount]),
    ).toEqual([
      ['Courses', 600],
      ['Transport', 400],
    ]);
    expect(fillFromMonthlyTargets(context)).toBe(1000);
    expect(balances().unallocated).toBe(0);
  });
});

describe('start of a budget month', () => {
  /** 1000 in an envelope that does not carry over, received in November. */
  function setup() {
    const app = createTestContext(at('2026-11-10T08:00:00Z'));
    const { context, ids, fund } = app;
    updateEnvelope(context, ids.leisure, { ...envelope, name: 'Loisirs', rollover: false });
    fund(ids.leisure, 1000);
    fund(ids.groceries, 300);
    return app;
  }

  it('proposes to give back only what does not carry over', () => {
    const { db } = setup();

    expect(getRolloverProposal(db, '2026-11-20')).toBeNull();
    expect(getRolloverProposal(db, '2026-12-01')).toMatchObject({
      total: 1000,
      items: [{ name: 'Loisirs', amount: 1000 }],
    });
  });

  it('gives it back once, keeping money added since', () => {
    const { context, balances, db, ids, fund, travelTo } = setup();
    closeRollover(context, '2026-11-30', { returnMoney: true });
    expect(balances().envelopes[ids.leisure]).toBe(1000);

    travelTo(at('2026-12-01T08:00:00Z'));
    fund(ids.leisure, 500);
    closeRollover(context, '2026-12-01', { returnMoney: true });

    expect(balances().envelopes[ids.leisure]).toBe(500);
    expect(getRolloverProposal(db, '2026-12-02')).toBeNull();
  });

  it('gives back no more than what is still there', () => {
    const { context, db, ids, travelTo } = setup();
    travelTo(at('2026-12-01T08:00:00Z'));
    addExpense(context, { amount: 700, envelopeId: ids.leisure, accountId: ids.cash });

    expect(getRolloverProposal(db, '2026-12-01')).toMatchObject({ total: 300 });
  });

  it('can keep everything, and does not ask again', () => {
    const { context, balances, db, ids } = setup();

    closeRollover(context, '2026-12-01', { returnMoney: false });

    expect(balances().envelopes[ids.leisure]).toBe(1000);
    expect(getRolloverProposal(db, '2026-12-15')).toBeNull();
    expect(getRolloverProposal(db, '2027-01-01')).not.toBeNull();
  });
});

describe('accounts', () => {
  const wallet = { name: 'MVola', type: 'mobile_money', color: 'amber' } as const;

  it('F5: an initial balance joins "À répartir"', () => {
    const { context, balances, db } = createTestContext();

    const id = createAccount(context, { ...wallet, initialBalance: 5000 });

    expect(balances()).toMatchObject({ unallocated: 5000, total: 5000, invariantGap: 0 });
    expect(getAccounts(db).accounts.find((account) => account.id === id)).toMatchObject({
      balance: 5000,
      icon: 'smartphone',
      currency: 'MGA',
    });
  });

  it('refuses a repeated name, but lets an account keep its own', () => {
    const { context, ids } = createTestContext();

    expect(
      violationOf(() => createAccount(context, { ...wallet, name: 'banque', initialBalance: 0 }))
        .code,
    ).toBe('duplicate_name');
    updateAccount(context, ids.bank, { ...wallet, name: 'Banque' });
    expect(violationOf(() => createAccount(context, { ...wallet, initialBalance: -5 })).code).toBe(
      'invalid_amount',
    );
  });

  it('archives only an empty account, and never the last one', () => {
    const { context, db, ids } = createTestContext();
    adjustAccountBalance(context, { accountId: ids.bank, actualBalance: 200 });

    expect(violationOf(() => archiveAccount(context, ids.bank)).code).toBe('account_not_empty');
    addTransfer(context, { amount: 200, fromAccountId: ids.bank, toAccountId: ids.cash });
    archiveAccount(context, ids.bank);

    expect(getAccounts(db).accounts.map((account) => account.id)).toEqual([ids.cash]);
    expect(violationOf(() => archiveAccount(context, ids.cash)).code).toBe('last_account');
  });

  it('shows an archived account again if money reappears in it', () => {
    const { context, db, ids } = createTestContext();
    const { id } = addTransfer(context, {
      amount: 100,
      fromAccountId: ids.cash,
      toAccountId: ids.bank,
    });
    addTransfer(context, { amount: 100, fromAccountId: ids.bank, toAccountId: ids.cash });
    archiveAccount(context, ids.bank);

    deleteTransaction(context, id);

    expect(getAccounts(db).accounts.find((account) => account.id === ids.bank)).toMatchObject({
      balance: -100,
      archived: true,
    });
  });

  it('can bring an archived account back, unless its name was taken', () => {
    const { context, db, ids } = createTestContext();
    archiveAccount(context, ids.bank);

    restoreAccount(context, ids.bank);
    expect(getAccounts(db).accounts).toHaveLength(2);

    archiveAccount(context, ids.bank);
    createAccount(context, { ...wallet, name: 'Banque', initialBalance: 0 });
    expect(violationOf(() => restoreAccount(context, ids.bank)).code).toBe('duplicate_name');
  });

  it('never offers an archived account for a quick expense', () => {
    const { context, db, fund, ids } = createTestContext();
    fund(ids.groceries, 1000);
    adjustAccountBalance(context, { accountId: ids.bank, actualBalance: 200 });
    for (let i = 0; i < 2; i++) {
      addExpense(context, { amount: 100, envelopeId: ids.groceries, accountId: ids.bank });
    }
    archiveAccount(context, ids.bank);

    const { templates } = getEntryOptions(db, at('2026-12-07T10:00:00Z'));

    expect(templates.map((template) => template.accountId)).toEqual([ids.cash]);
  });
});

describe('categories and settings', () => {
  it('creates and removes categories', () => {
    const { context, db } = createTestContext();

    const id = createCategory(context, 'Restaurant');
    expect(violationOf(() => createCategory(context, 'restaurant')).code).toBe('duplicate_name');
    expect(getCategories(db).map((category) => category.name)).toEqual(['Frais', 'Restaurant']);

    deleteCategory(context, id);
    expect(getCategories(db).map((category) => category.name)).toEqual(['Frais']);
  });

  it('turns the soft mode on and off', () => {
    const { context, db } = createTestContext();

    setSoftMode(context, true);

    expect(getSettings(db).softMode).toBe(true);
  });

  it('R5: refuses shares that promise more than the income', () => {
    const { context, balances, ids } = createTestContext();
    const share = (envelopeId: string, percent: number) => ({ envelopeId, percent });

    expect(
      violationOf(() => setIncomeRules(context, [share(ids.savings, 60), share(ids.groceries, 50)]))
        .code,
    ).toBe('invalid_percent');
    setIncomeRules(context, [share(ids.savings, 20)]);
    addIncome(context, { amount: 1000, accountId: ids.cash });

    expect(balances().envelopes[ids.savings]).toBe(200);
  });
});

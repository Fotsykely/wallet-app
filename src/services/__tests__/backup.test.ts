import { eq } from 'drizzle-orm';

import { auditLog, envelopes, settings, transactions } from '@/db/schema';
import { createTestContext, violationOf } from '@/test/createTestContext';

import { createBackup, parseBackup, restoreBackup, type Backup } from '../backup';
import { createCategory, deleteCategory, getCategories } from '../categories';
import { archiveEnvelope, updateEnvelope } from '../envelopes';
import { createTransactionsCsv } from '../exportCsv';
import { createPlannedExpense } from '../planned';
import { setIncomeRules, setNotificationSettings } from '../settings';
import { addExpense, addIncome, addTransfer, deleteTransaction } from '../transactions';

const at = Date.parse('2026-12-07T09:00:00Z');

/** A bit of everything: every table, a removed category still in use, a deleted line. */
function usedApp() {
  const test = createTestContext();
  const { context, ids, fund } = test;
  setIncomeRules(context, [{ envelopeId: ids.savings, percent: 10 }]);
  fund(ids.unallocated, 100_000);
  fund(ids.groceries, 40_000);
  const category = createCategory(context, 'Marché');
  addExpense(context, {
    amount: 5000,
    envelopeId: ids.groceries,
    accountId: ids.cash,
    categoryId: category,
    note: 'Fruits, "bio"',
  });
  deleteCategory(context, category);
  const gone = addExpense(context, {
    amount: 100,
    envelopeId: ids.groceries,
    accountId: ids.cash,
  });
  deleteTransaction(context, gone.id);
  addTransfer(context, { amount: 2000, fromAccountId: ids.cash, toAccountId: ids.bank });
  createPlannedExpense(context, { amount: 900, envelopeId: ids.groceries, dueDate: '2026-12-20' });
  setNotificationSettings(context, { enabled: true });
  return { ...test, category, goneId: gone.id };
}

const textOf = (backup: Backup) => JSON.stringify(backup);

/** What two backups of the same data share: everything but the import's own trace. */
const comparable = ({ exported_at: _, audit_log: __, ...data }: Backup) => data;

describe('backup', () => {
  it('US16: holds every table, without deleted lines nor phone settings', () => {
    const { db, goneId } = usedApp();

    const backup = createBackup(db, at);

    expect(backup).toMatchObject({ format: 'wallet-app', version: 1, currency: 'MGA' });
    expect(backup.transactions.map((row) => row.id)).not.toContain(goneId);
    expect(backup.settings.map((row) => row.key)).not.toContain('notifications_enabled');
    expect(Object.keys(backup.transactions[0])).toContain('occurred_at');
  });

  it('US17: restores a backup identical to what was saved', () => {
    const source = usedApp();
    const backup = createBackup(source.db, at);
    const target = createTestContext();
    target.fund(target.ids.leisure, 777);

    restoreBackup(target.context, parseBackup(textOf(backup)), 'replace');

    const restored = createBackup(target.db, at);
    // The target had one more account and settings the file does not know: now marked deleted.
    expect(comparable(restored)).toEqual(comparable(backup));
    expect(target.balances()).toEqual(source.balances());
    expect(getCategories(target.db).map((c) => c.name)).toEqual(['Frais']);
  });

  it('never erases what it replaces', () => {
    const empty = createBackup(createTestContext().db, at);
    const { context, db, balances } = usedApp();
    const rows = () => db.select().from(transactions).all().length;
    const before = rows();

    restoreBackup(context, empty, 'replace');

    expect(rows()).toBe(before);
    expect(balances()).toMatchObject({ total: 0, invariantGap: 0 });
    expect(db.select().from(auditLog).where(eq(auditLog.action, 'import')).all()).toHaveLength(1);
  });

  it('US17: merges without duplicates', () => {
    const { context, db, ids, balances } = usedApp();
    const backup = createBackup(db, at);
    const before = balances();

    restoreBackup(context, backup, 'merge');
    expect(balances()).toEqual(before);

    addIncome(context, { amount: 500, accountId: ids.cash });
    restoreBackup(context, backup, 'merge');
    expect(balances().total).toBe(before.total + 500);
  });

  it('keeps the most recent version of a line when merging', () => {
    const { context, db, ids, travelTo } = usedApp();
    const old = createBackup(db, at);
    const rename = (name: string) =>
      updateEnvelope(context, ids.leisure, {
        name,
        icon: 'gift',
        color: 'rose',
        monthlyTarget: 0,
        isLocked: false,
        rollover: true,
      });
    const nameOf = () =>
      db.select().from(envelopes).where(eq(envelopes.id, ids.leisure)).get()!.name;
    travelTo(at + 60_000);
    rename('Sorties');

    restoreBackup(context, old, 'merge');
    expect(nameOf()).toBe('Sorties');

    const recent = createBackup(db, at);
    travelTo(at);
    rename('Ancien');
    restoreBackup(context, recent, 'merge');
    expect(nameOf()).toBe('Sorties');
  });

  it('leaves no money in an archived envelope after a merge', () => {
    const phone = createTestContext();
    phone.fund(phone.ids.leisure, 1000);
    const backup = createBackup(phone.db, at);
    const other = createTestContext();
    other.travelTo(at + 60_000);
    archiveEnvelope(other.context, other.ids.leisure);

    restoreBackup(other.context, backup, 'merge');

    expect(other.balances().envelopes[other.ids.leisure]).toBe(0);
    expect(other.balances()).toMatchObject({ unallocated: 1000, invariantGap: 0 });
  });

  it('refuses files that are not a complete backup', () => {
    const backup = createBackup(usedApp().db, at);
    const refusal = (content: unknown) =>
      violationOf(() => parseBackup(JSON.stringify(content))).code;

    expect(violationOf(() => parseBackup('not json')).code).toBe('invalid_backup');
    expect(refusal({ hello: 'world' })).toBe('invalid_backup');
    expect(refusal({ ...backup, version: 2 })).toBe('newer_backup');
    expect(refusal({ ...backup, accounts: [] })).toBe('invalid_backup');
    expect(refusal({ ...backup, envelopes: [] })).toBe('invalid_backup');
    expect(
      refusal({
        ...backup,
        transactions: backup.transactions.map((row) => ({ ...row, amount: 1.5 })),
      }),
    ).toBe('invalid_backup');
  });

  it('writes nothing when the database refuses a line', () => {
    const { context, db, balances } = usedApp();
    const backup = createBackup(db, at);
    const before = balances();
    const broken = {
      ...backup,
      transactions: backup.transactions.map((row) => ({ ...row, amount: -5 })),
    };

    expect(() => restoreBackup(context, broken, 'replace')).toThrow();

    expect(balances()).toEqual(before);
  });

  it('does not mix currencies', () => {
    const { context, db } = usedApp();
    const euros = { ...createBackup(db, at), currency: 'EUR' as const };

    expect(violationOf(() => restoreBackup(context, euros, 'merge')).code).toBe(
      'currency_mismatch',
    );
  });

  it('takes the currency of the file when replacing', () => {
    const source = createTestContext();
    source.db.update(settings).set({ value: 'EUR' }).where(eq(settings.key, 'currency')).run();
    const target = createTestContext();

    restoreBackup(target.context, createBackup(source.db, at), 'replace');

    expect(createBackup(target.db, at).currency).toBe('EUR');
  });
});

describe('CSV export', () => {
  it('US16: writes one line per transaction, oldest first', () => {
    const { db } = usedApp();

    const { content, count } = createTransactionsCsv(db, {});

    // Not trim(): it would also remove the byte order mark.
    const lines = content.replace(/\r\n$/, '').split('\r\n');
    expect(lines[0]).toBe('\uFEFFdate,type,amount,account,envelope,category,note,id,to_account');
    expect(lines).toHaveLength(count + 1);
    expect(content).toMatch(
      /2026-12-07 \d\d:\d\d,expense,5000,Espèces,Courses,Marché,"Fruits, ""bio""",/,
    );
    expect(content).toMatch(/,transfer,2000,Espèces,,,,[^,]+,Banque/);
  });

  it('can be limited to a period', () => {
    const { db } = usedApp();

    expect(createTransactionsCsv(db, { from: at + 86_400_000 }).count).toBe(0);
  });
});

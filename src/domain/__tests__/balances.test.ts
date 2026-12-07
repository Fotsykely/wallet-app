import { computeBalances, type AccountTotals, type EnvelopeTotals } from '../balances';

const noMovement = { income: 0, expense: 0, adjustmentIn: 0, adjustmentOut: 0 };

const account = (totals: Partial<AccountTotals> & { id: string }): AccountTotals => ({
  ...noMovement,
  initialBalance: 0,
  transferIn: 0,
  transferOut: 0,
  ...totals,
});

const envelope = (totals: Partial<EnvelopeTotals> & { id: string }): EnvelopeTotals => ({
  ...noMovement,
  isSystem: false,
  isLocked: false,
  allocatedIn: 0,
  allocatedOut: 0,
  reserved: 0,
  ...totals,
});

describe('computeBalances', () => {
  const balances = computeBalances(
    [
      account({ id: 'cash', initialBalance: 1000, income: 500, expense: 200, transferOut: 100 }),
      account({ id: 'bank', transferIn: 100, adjustmentIn: 30, adjustmentOut: 10 }),
    ],
    [
      envelope({
        id: 'unallocated',
        isSystem: true,
        income: 500,
        adjustmentIn: 30,
        adjustmentOut: 10,
        allocatedOut: 900,
      }),
      envelope({ id: 'groceries', allocatedIn: 600, expense: 200, reserved: 150 }),
      envelope({ id: 'savings', isLocked: true, allocatedIn: 300 }),
    ],
  );

  it('computes each account and the total', () => {
    expect(balances.accounts).toEqual({ cash: 1200, bank: 120 });
    expect(balances.total).toBe(1320);
  });

  it('puts the initial balances in "À répartir" and deducts reservations', () => {
    expect(balances.envelopes).toEqual({ unallocated: 620, groceries: 250, savings: 300 });
    expect(balances.reserved).toBe(150);
  });

  it('leaves locked savings and unallocated money out of what is available', () => {
    expect(balances.unallocated).toBe(620);
    expect(balances.availableToSpend).toBe(250);
  });

  it('holds the invariant, and exposes a gap when data is inconsistent', () => {
    expect(balances.invariantGap).toBe(0);

    const broken = computeBalances(
      [account({ id: 'cash', income: 500 })],
      [envelope({ id: 'unallocated', isSystem: true, income: 400 })],
    );
    expect(broken.invariantGap).toBe(100);
  });
});

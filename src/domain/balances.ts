type MovementTotals = {
  id: string;
  income: number;
  expense: number;
  adjustmentIn: number;
  adjustmentOut: number;
};

export type AccountTotals = MovementTotals & {
  initialBalance: number;
  transferIn: number;
  transferOut: number;
};

export type EnvelopeTotals = MovementTotals & {
  isSystem: boolean;
  isLocked: boolean;
  allocatedIn: number;
  allocatedOut: number;
  /** Planned expenses still pending. */
  reserved: number;
};

export type Balances = {
  accounts: Record<string, number>;
  envelopes: Record<string, number>;
  total: number;
  unallocated: number;
  /** Open envelopes only: neither locked savings nor money still to allocate. */
  availableToSpend: number;
  reserved: number;
  /** Total balance minus (envelopes + reserved). Anything but 0 reveals a data error. */
  invariantGap: number;
};

/** Share of an envelope used up by the spending of a period, from 0 to 1. */
export function envelopeUsage(spent: number, remaining: number): number {
  if (remaining < 0) return 1;
  return spent === 0 ? 0 : spent / (spent + remaining);
}

const movement = (totals: MovementTotals) =>
  totals.income + totals.adjustmentIn - totals.expense - totals.adjustmentOut;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function computeBalances(accounts: AccountTotals[], envelopes: EnvelopeTotals[]): Balances {
  const accountBalances = accounts.map((account) => ({
    id: account.id,
    balance: account.initialBalance + movement(account) + account.transferIn - account.transferOut,
  }));

  // Money already there when an account is created still has to be allocated.
  const initialMoney = sum(accounts.map((account) => account.initialBalance));
  const envelopeBalances = envelopes.map((envelope) => ({
    ...envelope,
    balance:
      movement(envelope) +
      envelope.allocatedIn -
      envelope.allocatedOut -
      envelope.reserved +
      (envelope.isSystem ? initialMoney : 0),
  }));

  const total = sum(accountBalances.map(({ balance }) => balance));
  const reserved = sum(envelopes.map((envelope) => envelope.reserved));

  return {
    accounts: Object.fromEntries(accountBalances.map(({ id, balance }) => [id, balance])),
    envelopes: Object.fromEntries(envelopeBalances.map(({ id, balance }) => [id, balance])),
    total,
    unallocated: sum(envelopeBalances.filter((e) => e.isSystem).map((e) => e.balance)),
    availableToSpend: sum(
      envelopeBalances.filter((e) => !e.isSystem && !e.isLocked).map((e) => e.balance),
    ),
    reserved,
    invariantGap: total - sum(envelopeBalances.map((e) => e.balance)) - reserved,
  };
}

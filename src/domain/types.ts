export const CURRENCIES = ['MGA', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const ACCOUNT_TYPES = ['cash', 'bank', 'mobile_money', 'other'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** The amount is always positive: the direction of the money is given by the type. */
export const TRANSACTION_TYPES = [
  'expense',
  'income',
  'transfer',
  'adjustment_in',
  'adjustment_out',
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const PLANNED_STATUSES = ['pending', 'done', 'cancelled'] as const;
export type PlannedStatus = (typeof PLANNED_STATUSES)[number];

export const RECURRING_TYPES = ['expense', 'income'] as const;
export type RecurringType = (typeof RECURRING_TYPES)[number];

export const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

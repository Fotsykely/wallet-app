// drizzle-kit loads this file in plain Node: keep it free of Expo and React Native imports,
// and use relative paths (it does not resolve the "@/" alias).
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

import {
  ACCOUNT_TYPES,
  CURRENCIES,
  FREQUENCIES,
  PLANNED_STATUSES,
  RECURRING_TYPES,
  TRANSACTION_TYPES,
} from '../domain/types';

/** Columns shared by every table, required by the future synchronization. Times are epoch ms. */
const commonColumns = () => ({
  id: text('id').primaryKey(),
  createdAt: integer('created_at')
    .notNull()
    .$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at')
    .notNull()
    .$onUpdateFn(() => Date.now()),
  /** Set instead of removing the row, so that deletions can propagate. */
  deletedAt: integer('deleted_at'),
});

const flag = (name: string, defaultValue = false) =>
  integer(name, { mode: 'boolean' }).notNull().default(defaultValue);

// CHECK constraints use raw column names on purpose: table-qualified names break when SQLite
// rebuilds a table during a later migration. `typeof` rejects fractional amounts (rule R9).

export const accounts = sqliteTable(
  'accounts',
  {
    ...commonColumns(),
    name: text('name').notNull(),
    type: text('type', { enum: ACCOUNT_TYPES }).notNull(),
    initialBalance: integer('initial_balance').notNull().default(0),
    currency: text('currency', { enum: CURRENCIES }).notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    archived: flag('archived'),
  },
  () => [check('accounts_integer_balance', sql`typeof(initial_balance) = 'integer'`)],
);

export const envelopes = sqliteTable(
  'envelopes',
  {
    ...commonColumns(),
    name: text('name').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    monthlyTarget: integer('monthly_target').notNull().default(0),
    isLocked: flag('is_locked'),
    goalAmount: integer('goal_amount'),
    /** Local date, `YYYY-MM-DD`. */
    goalDate: text('goal_date'),
    rollover: flag('rollover', true),
    notifyThreshold: flag('notify_threshold', true),
    isSystem: flag('is_system'),
    sortOrder: integer('sort_order').notNull().default(0),
    archived: flag('archived'),
  },
  () => [
    check(
      'envelopes_valid_amounts',
      sql`typeof(monthly_target) = 'integer' AND monthly_target >= 0
        AND (goal_amount IS NULL OR (typeof(goal_amount) = 'integer' AND goal_amount > 0))`,
    ),
  ],
);

export const categories = sqliteTable('categories', {
  ...commonColumns(),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  parentId: text('parent_id').references((): AnySQLiteColumn => categories.id),
});

export const recurringRules = sqliteTable(
  'recurring_rules',
  {
    ...commonColumns(),
    type: text('type', { enum: RECURRING_TYPES }).notNull(),
    amount: integer('amount').notNull(),
    envelopeId: text('envelope_id').references(() => envelopes.id),
    accountId: text('account_id').references(() => accounts.id),
    frequency: text('frequency', { enum: FREQUENCIES }).notNull(),
    interval: integer('interval').notNull().default(1),
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    nextDate: text('next_date').notNull(),
    note: text('note').notNull().default(''),
  },
  () => [
    check('recurring_rules_valid_amount', sql`typeof(amount) = 'integer' AND amount > 0`),
    check('recurring_rules_valid_interval', sql`interval > 0`),
  ],
);

export const plannedExpenses = sqliteTable(
  'planned_expenses',
  {
    ...commonColumns(),
    amount: integer('amount').notNull(),
    envelopeId: text('envelope_id')
      .notNull()
      .references(() => envelopes.id),
    /** Optional until the expense is confirmed. */
    accountId: text('account_id').references(() => accounts.id),
    /** Local date, `YYYY-MM-DD`, so that the due day never shifts with the time zone. */
    dueDate: text('due_date').notNull(),
    note: text('note').notNull().default(''),
    status: text('status', { enum: PLANNED_STATUSES }).notNull().default('pending'),
    recurringId: text('recurring_id').references(() => recurringRules.id),
  },
  (table) => [
    check('planned_expenses_valid_amount', sql`typeof(amount) = 'integer' AND amount > 0`),
    check(
      'planned_expenses_valid_due_date',
      sql`due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    index('planned_expenses_status_due_date_idx').on(table.status, table.dueDate),
    index('planned_expenses_envelope_idx').on(table.envelopeId),
  ],
);

export const transactions = sqliteTable(
  'transactions',
  {
    ...commonColumns(),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    amount: integer('amount').notNull(),
    accountId: text('account_id')
      .notNull()
      .references(() => accounts.id),
    toAccountId: text('to_account_id').references(() => accounts.id),
    envelopeId: text('envelope_id').references(() => envelopes.id),
    categoryId: text('category_id').references(() => categories.id),
    occurredAt: integer('occurred_at').notNull(),
    note: text('note').notNull().default(''),
    plannedId: text('planned_id').references(() => plannedExpenses.id),
    recurringId: text('recurring_id').references(() => recurringRules.id),
  },
  (table) => [
    check('transactions_valid_amount', sql`typeof(amount) = 'integer' AND amount > 0`),
    // A transfer moves money between two accounts and touches no envelope (R8).
    // Everything else belongs to exactly one envelope (R1).
    check(
      'transactions_valid_shape',
      sql`(type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id
          AND envelope_id IS NULL)
        OR (type IN ('expense', 'income', 'adjustment_in', 'adjustment_out')
          AND to_account_id IS NULL AND envelope_id IS NOT NULL)`,
    ),
    index('transactions_occurred_at_idx').on(table.occurredAt),
    index('transactions_envelope_idx').on(table.envelopeId, table.deletedAt),
    index('transactions_account_idx').on(table.accountId, table.deletedAt),
    index('transactions_to_account_idx').on(table.toAccountId),
  ],
);

export const allocations = sqliteTable(
  'allocations',
  {
    ...commonColumns(),
    fromEnvelopeId: text('from_envelope_id')
      .notNull()
      .references(() => envelopes.id),
    toEnvelopeId: text('to_envelope_id')
      .notNull()
      .references(() => envelopes.id),
    amount: integer('amount').notNull(),
    occurredAt: integer('occurred_at').notNull(),
    note: text('note').notNull().default(''),
    /**
     * Set when a transaction caused the allocation (share of an income, cover of an expense):
     * both are then deleted and restored together.
     */
    transactionId: text('transaction_id').references(() => transactions.id),
  },
  (table) => [
    check('allocations_valid_amount', sql`typeof(amount) = 'integer' AND amount > 0`),
    check('allocations_distinct_envelopes', sql`from_envelope_id <> to_envelope_id`),
    index('allocations_from_idx').on(table.fromEnvelopeId, table.deletedAt),
    index('allocations_to_idx').on(table.toEnvelopeId, table.deletedAt),
    index('allocations_occurred_at_idx').on(table.occurredAt),
    index('allocations_transaction_idx').on(table.transactionId),
  ],
);

export const settings = sqliteTable(
  'settings',
  {
    ...commonColumns(),
    key: text('key').notNull(),
    value: text('value').notNull(),
  },
  (table) => [uniqueIndex('settings_key_idx').on(table.key)],
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    ...commonColumns(),
    action: text('action').notNull(),
    entityId: text('entity_id'),
    details: text('details').notNull().default(''),
    occurredAt: integer('occurred_at').notNull(),
  },
  (table) => [index('audit_log_occurred_at_idx').on(table.occurredAt)],
);

import { eq, getTableColumns } from 'drizzle-orm';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';

import { readSettings } from '@/db/repositories/settings';
import {
  accounts,
  allocations,
  auditLog,
  categories,
  envelopes,
  plannedExpenses,
  recurringRules,
  settings,
  transactions,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { RuleError } from '@/domain/rules';
import { CURRENCIES } from '@/domain/types';

import { settleArchivedEnvelopes } from './archived';
import { atomically, type ServiceContext } from './context';

const FORMAT = 'wallet-app';
const VERSION = 1;

/** In an order where each table only points to itself or to the ones before. */
const tables = {
  accounts,
  envelopes,
  categories,
  recurring_rules: recurringRules,
  planned_expenses: plannedExpenses,
  transactions,
  allocations,
  settings,
  audit_log: auditLog,
};

type TableName = keyof typeof tables;
const tableNames = Object.keys(tables) as TableName[];

/** About this phone, not about the budget. */
const LOCAL_SETTINGS = ['notifications_enabled', 'notifications_offered', 'notification_state'];

/** A row as the application reads it (camelCase), and as the file stores it (snake_case). */
type Row = Record<string, unknown> & { id: string };
type FileRow = Record<string, unknown>;

export type Backup = {
  format: typeof FORMAT;
  version: number;
  exported_at: string;
  currency: (typeof CURRENCIES)[number];
} & Record<TableName, FileRow[]>;

const columnsOf = (table: SQLiteTable) => Object.entries(getTableColumns(table));

const toFile = (table: SQLiteTable, row: Row): FileRow =>
  Object.fromEntries(columnsOf(table).map(([key, column]) => [column.name, row[key]]));

const fromFile = (table: SQLiteTable, row: FileRow): Row =>
  Object.fromEntries(columnsOf(table).map(([key, column]) => [key, row[column.name]])) as Row;

/** The columns of a table that point to another row, with the table they point to. */
function referencesOf(table: SQLiteTable): { column: string; target: TableName }[] {
  return getTableConfig(table).foreignKeys.map((key) => {
    const { columns, foreignTable } = key.reference();
    const target = tableNames.find((name) => tables[name] === foreignTable)!;
    return { column: columns[0].name, target };
  });
}

/** Everything that is not deleted, plus what it still refers to (a removed category). */
export function createBackup(db: AppDatabase, now: number): Backup {
  const referenced = new Map<TableName, Set<unknown>>(tableNames.map((name) => [name, new Set()]));
  const content = {} as Record<TableName, FileRow[]>;

  // Backwards, so that references are known before the table they point to.
  for (const name of [...tableNames].reverse()) {
    const table = tables[name];
    const rows = (db.select().from(table).all() as Row[])
      .filter((row) => row.deletedAt === null || referenced.get(name)!.has(row.id))
      .filter((row) => name !== 'settings' || !LOCAL_SETTINGS.includes(row.key as string))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((row) => toFile(table, row));
    for (const { column, target } of referencesOf(table)) {
      for (const row of rows) referenced.get(target)!.add(row[column]);
    }
    content[name] = rows;
  }

  return {
    format: FORMAT,
    version: VERSION,
    exported_at: new Date(now).toISOString(),
    currency: readSettings(db).currency,
    ...(Object.fromEntries(tableNames.map((name) => [name, content[name]])) as typeof content),
  };
}

/** Built from the database schema, so that a new column cannot be forgotten. */
function rowSchema(table: SQLiteTable) {
  return z.object(
    Object.fromEntries(
      columnsOf(table).map(([, column]) => {
        const value =
          column.dataType === 'boolean'
            ? z.boolean()
            : column.dataType === 'number'
              ? z.int()
              : column.enumValues
                ? z.enum(column.enumValues as [string, ...string[]])
                : z.string();
        return [column.name, column.notNull ? value : value.nullable()];
      }),
    ),
  );
}

const header = z.object({
  format: z.literal(FORMAT),
  version: z.int().positive(),
  exported_at: z.string(),
  currency: z.enum(CURRENCIES),
});

const body = z.object(
  Object.fromEntries(tableNames.map((name) => [name, z.array(rowSchema(tables[name]))])),
);

const invalid = () => new RuleError({ code: 'invalid_backup' });

/** Reads a backup file. Refuses anything that could not be restored as a whole. */
export function parseBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw invalid();
  }
  const head = header.safeParse(json);
  if (!head.success) throw invalid();
  if (head.data.version > VERSION) throw new RuleError({ code: 'newer_backup' });
  const content = body.safeParse(json);
  if (!content.success) throw invalid();
  const rows = content.data as Record<TableName, FileRow[]>;

  const ids = new Map(tableNames.map((name) => [name, new Set(rows[name].map((r) => r.id))]));
  for (const name of tableNames) {
    if (ids.get(name)!.size !== rows[name].length) throw invalid();
    for (const { column, target } of referencesOf(tables[name])) {
      for (const row of rows[name]) {
        if (row[column] !== null && !ids.get(target)!.has(row[column])) throw invalid();
      }
    }
  }
  const keys = new Set(rows.settings.map((row) => row.key));
  const hasSystemEnvelope = rows.envelopes.some(
    (row) => row.id === UNALLOCATED_ENVELOPE_ID && row.is_system && row.deleted_at === null,
  );
  if (keys.size !== rows.settings.length || !hasSystemEnvelope) throw invalid();

  return { ...head.data, ...rows };
}

export type RestoreMode = 'replace' | 'merge';

/** Settings are told apart by their key: two phones give them different ids. */
const identityOf = (name: TableName, row: Row) =>
  name === 'settings' ? (row.key as string) : row.id;

/**
 * `merge` keeps, row by row, whichever side changed last. `replace` makes the data identical to
 * the file: what the file does not know is marked deleted, never erased.
 */
export function restoreBackup(context: ServiceContext, backup: Backup, mode: RestoreMode): void {
  atomically(context, (tx) => {
    const { db, now, createId } = tx;
    if (mode === 'merge' && backup.currency !== readSettings(db).currency) {
      throw new RuleError({ code: 'currency_mismatch' });
    }

    for (const name of tableNames) {
      const table = tables[name];
      const local = new Map(
        (db.select().from(table).all() as Row[]).map((row) => [identityOf(name, row), row]),
      );
      const incoming = backup[name].map((row) => fromFile(table, row));
      // A category before its subcategories.
      incoming.sort((a, b) => Number(Boolean(a.parentId)) - Number(Boolean(b.parentId)));

      for (const row of incoming) {
        const identity = identityOf(name, row);
        const current = local.get(identity);
        local.delete(identity);
        if (!current) {
          db.insert(table).values(row).run();
        } else if (
          mode === 'replace' ||
          (row.updatedAt as number) > (current.updatedAt as number)
        ) {
          db.update(table)
            .set({ ...row, id: current.id })
            .where(eq(table.id, current.id))
            .run();
        }
      }

      // The journal only ever grows.
      if (mode !== 'replace' || name === 'audit_log') continue;
      const timestamp = now();
      for (const [identity, row] of local) {
        if (row.deletedAt !== null) continue;
        if (name === 'settings' && LOCAL_SETTINGS.includes(identity)) continue;
        db.update(table)
          .set({ deletedAt: timestamp, updatedAt: timestamp })
          .where(eq(table.id, row.id))
          .run();
      }
    }

    settleArchivedEnvelopes(tx);

    const timestamp = now();
    db.insert(auditLog)
      .values({
        id: createId(),
        action: 'import',
        details: JSON.stringify({ mode, exportedAt: backup.exported_at }),
        occurredAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
  });
}

import { readSettings } from '@/db/repositories/settings';
import { readTransactions } from '@/db/repositories/transactions';
import type { AppDatabase } from '@/db/types';
import { toCsv } from '@/domain/csv';
import { toDecimalString } from '@/domain/money';
import { toLocalDate } from '@/domain/periods';

const header = [
  'date',
  'type',
  'amount',
  'account',
  'envelope',
  'category',
  'note',
  'id',
  // Without it, a transfer would not say where the money went.
  'to_account',
];

const twoDigits = (value: number) => String(value).padStart(2, '0');

const dateTime = (timestamp: number) => {
  const date = new Date(timestamp);
  return `${toLocalDate(timestamp)} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
};

/** The transactions between two moments, oldest first, for a spreadsheet. */
export function createTransactionsCsv(db: AppDatabase, bounds: { from?: number; to?: number }) {
  const { currency } = readSettings(db);
  const lines = readTransactions(db, bounds, Number.MAX_SAFE_INTEGER).reverse();

  return {
    count: lines.length,
    content: toCsv([
      header,
      ...lines.map((line) => [
        dateTime(line.occurredAt),
        line.type,
        toDecimalString(line.amount, currency),
        line.accountName,
        line.envelopeName ?? '',
        line.categoryName ?? '',
        line.note,
        line.id,
        line.toAccountName ?? '',
      ]),
    ]),
  };
}

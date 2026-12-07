/** Excel needs the byte order mark to read accents. */
const BYTE_ORDER_MARK = '﻿';

const escape = (field: string) =>
  /[",\r\n]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field;

export function toCsv(rows: string[][]): string {
  return BYTE_ORDER_MARK + rows.map((row) => row.map(escape).join(',')).join('\r\n') + '\r\n';
}

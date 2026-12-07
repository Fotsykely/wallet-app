import { eq } from 'drizzle-orm';

import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { fr } from '@/i18n/fr';

import { accounts, categories, envelopes, settings } from './schema';
import type { AppDatabase } from './types';

/**
 * Starter rows keep the same ids on every installation, so restoring a backup never duplicates
 * them. Their `updated_at` is 0: any version edited by the user is newer and wins.
 */
const NEVER_EDITED = 0;

const DEFAULT_CURRENCY = 'MGA';

const starterEnvelopes = [
  {
    id: UNALLOCATED_ENVELOPE_ID,
    name: fr.seed.unallocated,
    icon: 'inbox',
    color: 'emerald',
    isSystem: true,
  },
  {
    id: '731ad52d-2555-41f2-be61-1b217d7bbe6b',
    name: fr.seed.groceries,
    icon: 'shopping-cart',
    color: 'amber',
  },
  {
    id: 'e5043ca3-b563-402f-9477-89e027480224',
    name: fr.seed.transport,
    icon: 'bus',
    color: 'sky',
  },
  {
    id: 'fb7e6002-7706-421b-b09b-f58e97f13386',
    name: fr.seed.leisure,
    icon: 'gamepad-2',
    color: 'violet',
  },
  {
    id: 'ade15a6c-9b93-4632-b3d8-713c05c8f918',
    name: fr.seed.bills,
    icon: 'receipt',
    color: 'rose',
  },
  {
    id: 'd7c636c2-09c6-437a-b7c2-7c3ebc2629f9',
    name: fr.seed.savings,
    icon: 'piggy-bank',
    color: 'blue',
    isLocked: true,
  },
];

const defaultSettings = [
  { id: '824bed24-2476-4e58-ae06-93cf13c2d5d8', key: 'currency', value: DEFAULT_CURRENCY },
  // 1 = Monday.
  { id: '418b31b3-e3b4-4579-bf9b-7231a37734e8', key: 'week_start_day', value: '1' },
  { id: '463340a9-81ce-40d9-9f55-212c06a96f91', key: 'month_start_day', value: '1' },
  { id: 'd1550b42-8292-4c95-a549-9f70e6dbe264', key: 'alert_threshold_percent', value: '80' },
  { id: '093c7a73-09c2-4817-bea4-610418f2f794', key: 'soft_mode', value: 'false' },
];

/**
 * Fills an empty database once. The system envelope cannot be deleted, so its presence means the
 * seed already ran: later launches never bring back something the user removed.
 */
export function seedDatabase(db: AppDatabase): void {
  db.transaction((tx) => {
    const alreadySeeded = tx
      .select({ id: envelopes.id })
      .from(envelopes)
      .where(eq(envelopes.id, UNALLOCATED_ENVELOPE_ID))
      .get();
    if (alreadySeeded) return;

    tx.insert(accounts)
      .values({
        id: '3b9caaf7-75e6-42a6-ab4a-5e4358c4d986',
        name: fr.seed.cashAccount,
        type: 'cash',
        currency: DEFAULT_CURRENCY,
        icon: 'banknote',
        color: 'emerald',
        updatedAt: NEVER_EDITED,
      })
      .run();

    tx.insert(envelopes)
      .values(
        starterEnvelopes.map((envelope, sortOrder) => ({
          ...envelope,
          sortOrder,
          updatedAt: NEVER_EDITED,
        })),
      )
      .run();

    tx.insert(categories)
      .values({
        id: '30d3a144-ecd5-4cd4-bcf6-85fa931e6ed7',
        name: fr.seed.feesCategory,
        icon: 'percent',
        updatedAt: NEVER_EDITED,
      })
      .run();

    tx.insert(settings)
      .values(defaultSettings.map((setting) => ({ ...setting, updatedAt: NEVER_EDITED })))
      .run();
  });
}

import { eq } from 'drizzle-orm';

import { listCategories } from '@/db/repositories/references';
import { categories } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { cleanName } from '@/domain/rules';

import { atomically, type ServiceContext } from './context';

export const getCategories = (db: AppDatabase) => listCategories(db);

export function createCategory(context: ServiceContext, name: string): string {
  return atomically(context, ({ db, now, createId }) => {
    const id = createId();
    const timestamp = now();
    db.insert(categories)
      .values({
        id,
        name: cleanName(
          name,
          listCategories(db).map((category) => category.name),
        ),
        icon: 'tag',
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    return id;
  });
}

/** Past transactions keep showing the name; it is simply not offered any more. */
export function deleteCategory(context: ServiceContext, id: string): void {
  atomically(context, ({ db, now }) => {
    const timestamp = now();
    db.update(categories)
      .set({ deletedAt: timestamp, updatedAt: timestamp })
      .where(eq(categories.id, id))
      .run();
  });
}

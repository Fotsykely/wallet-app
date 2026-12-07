import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';

import type { ServiceContext } from './context';

/** Composition root: the only place where use cases meet the phone. */
export const appContext: ServiceContext = { db, now: Date.now, createId: randomUUID };

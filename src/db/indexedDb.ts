import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OutboxMutation, SyncConflict, SyncRecord } from '../types/finance';

const DB_NAME = 'campussave_db';
const DB_VERSION = 1;

interface CampusSaveDB extends DBSchema {
  entities: {
    key: string;
    value: SyncRecord;
    indexes: {
      'by-collection': string;
      'by-sync-status': string;
    };
  };
  outbox: {
    key: string;
    value: OutboxMutation;
  };
  conflicts: {
    key: string;
    value: SyncConflict;
  };
  meta: {
    key: string;
    value: {
      key: string;
      value: string | number | boolean | null;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<CampusSaveDB>> | null = null;

export function getCampusSaveDB(): Promise<IDBPDatabase<CampusSaveDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CampusSaveDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('entities')) {
          const store = db.createObjectStore('entities', { keyPath: 'key' });
          store.createIndex('by-collection', 'collection');
          store.createIndex('by-sync-status', 'syncStatus');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('conflicts')) {
          db.createObjectStore('conflicts', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function readAllIndexedDbState(): Promise<{
  records: SyncRecord[];
  outbox: OutboxMutation[];
  conflicts: SyncConflict[];
  lastSyncedAt: string | null;
  seeded: boolean;
}> {
  const db = await getCampusSaveDB();
  const tx = db.transaction(['entities', 'outbox', 'conflicts', 'meta'], 'readonly');
  const [records, outbox, conflicts, lastSyncMeta, seededMeta] = await Promise.all([
    tx.objectStore('entities').getAll(),
    tx.objectStore('outbox').getAll(),
    tx.objectStore('conflicts').getAll(),
    tx.objectStore('meta').get('lastSyncedAt'),
    tx.objectStore('meta').get('seeded'),
  ]);
  await tx.done;

  return {
    records,
    outbox,
    conflicts,
    lastSyncedAt: typeof lastSyncMeta?.value === 'string' ? lastSyncMeta.value : null,
    seeded: Boolean(seededMeta?.value),
  };
}

export async function putEntityAndOutbox(
  record: SyncRecord,
  mutation?: OutboxMutation
): Promise<void> {
  const db = await getCampusSaveDB();
  const tx = db.transaction(['entities', 'outbox'], 'readwrite');
  await tx.objectStore('entities').put(record);
  if (mutation) {
    await tx.objectStore('outbox').put(mutation);
  }
  await tx.done;
}

export async function putEntitiesBatch(
  records: SyncRecord[],
  mutations: OutboxMutation[],
  options?: { clearAllFirst?: boolean; markSeeded?: boolean }
): Promise<void> {
  const db = await getCampusSaveDB();
  const tx = db.transaction(['entities', 'outbox', 'conflicts', 'meta'], 'readwrite');
  if (options?.clearAllFirst) {
    await tx.objectStore('entities').clear();
    await tx.objectStore('outbox').clear();
    await tx.objectStore('conflicts').clear();
  }
  for (const record of records) {
    await tx.objectStore('entities').put(record);
  }
  for (const mutation of mutations) {
    await tx.objectStore('outbox').put(mutation);
  }
  if (options?.markSeeded) {
    await tx.objectStore('meta').put({ key: 'seeded', value: true });
  }
  await tx.done;
}

export async function removeFromOutbox(key: string): Promise<void> {
  const db = await getCampusSaveDB();
  await db.delete('outbox', key);
}

export async function putConflict(conflict: SyncConflict): Promise<void> {
  const db = await getCampusSaveDB();
  await db.put('conflicts', conflict);
}

export async function deleteConflict(id: string): Promise<void> {
  const db = await getCampusSaveDB();
  await db.delete('conflicts', id);
}

export async function setMetaValue(key: string, value: string | number | boolean | null): Promise<void> {
  const db = await getCampusSaveDB();
  await db.put('meta', { key, value });
}

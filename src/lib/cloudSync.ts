import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteConflict,
  putConflict,
  putEntityAndOutbox,
  readAllIndexedDbState,
  removeFromOutbox,
  setMetaValue,
} from '../db/indexedDb';
import type { OutboxMutation, SyncCollection, SyncRecord } from '../types/finance';
import {
  type RemoteSyncDocument,
  buildSyncKey,
  computeRetryDelayMs,
  reconcileRemoteRecord,
  toFirestoreDocId,
} from '../utils/syncEngine';
import { OperationType, db, handleFirestoreError } from './firebase';

function sanitizeFirestoreMap(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (v === undefined || k === 'syncStatus') continue;
    if (Array.isArray(v)) {
      out[k] = v.filter((item) => item !== undefined);
    } else if (v && typeof v === 'object') {
      out[k] = sanitizeFirestoreMap(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function ensureUserProfile(user: User, lastSyncedAt?: string): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const email = user.email ?? `${user.uid}@users.campussave.app`;
  const displayName = user.displayName?.trim().slice(0, 100);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        ...(displayName ? { displayName } : {}),
        ...(lastSyncedAt ? { lastSyncedAt } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...(displayName ? { displayName } : {}),
        ...(lastSyncedAt ? { lastSyncedAt } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncWithCloud(
  user: User,
  options: { forceRetryFailed?: boolean } = {}
): Promise<{
  pushed: number;
  pulled: number;
  conflictsDetected: number;
  failedKeys: string[];
  lastSyncedAt: string | null;
}> {
  const now = Date.now();
  const nowISO = new Date(now).toISOString();
  await ensureUserProfile(user);

  const initialDb = await readAllIndexedDbState();
  const recordMap = new Map<string, SyncRecord>(initialDb.records.map((r) => [r.key, r]));
  const collectionPath = `users/${user.uid}/syncRecords`;

  // 1. Pull remote records first to detect multi-device edits before pushing
  let pulled = 0;
  let conflictsDetected = 0;

  try {
    const q = query(collection(db, collectionPath), where('ownerId', '==', user.uid));
    const snap = await getDocs(q);
    for (const remoteDoc of snap.docs) {
      const raw = remoteDoc.data() as Partial<RemoteSyncDocument>;
      if (!raw.collection || !raw.recordId || typeof raw.version !== 'number') continue;

      const remote: RemoteSyncDocument = {
        recordId: String(raw.recordId),
        collection: raw.collection as SyncCollection,
        deleted: Boolean(raw.deleted),
        version: raw.version,
        clientUpdatedAt: String(raw.clientUpdatedAt ?? nowISO),
        data: (raw.data as Record<string, unknown>) ?? {},
      };

      const itemId = String(remote.data?.id ?? remote.data?.weekStart ?? remote.recordId);
      const localKey = buildSyncKey(remote.collection, itemId);
      const localRec = recordMap.get(localKey);
      const decision = reconcileRemoteRecord(localRec, remote, nowISO);

      if (decision.action === 'apply_remote') {
        await putEntityAndOutbox(decision.record);
        await removeFromOutbox(decision.record.key);
        await deleteConflict(decision.record.key);
        recordMap.set(decision.record.key, decision.record);
        pulled += 1;
      } else if (decision.action === 'conflict') {
        await putConflict(decision.conflict);
        // Remove conflicting mutation from automatic outbox until user picks resolution
        await removeFromOutbox(localKey);
        conflictsDetected += 1;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }

  // 2. Push pending outbox mutations safely (skipping conflicts)
  const refreshedDb = await readAllIndexedDbState();
  const conflictIds = new Set(refreshedDb.conflicts.map((c) => c.id));
  const pendingOutbox: OutboxMutation[] = refreshedDb.outbox.filter((item) => {
    if (conflictIds.has(item.key)) return false;
    if (options.forceRetryFailed) return true;
    return !item.nextRetryAt || item.nextRetryAt <= now;
  });

  let pushed = 0;
  const failedKeys: string[] = [];

  for (const mutation of pendingOutbox) {
    const localRec = refreshedDb.records.find((r) => r.key === mutation.key);
    if (!localRec) {
      await removeFromOutbox(mutation.key);
      continue;
    }

    const docId = toFirestoreDocId(localRec.collection, localRec.id);
    const docPath = `${collectionPath}/${docId}`;
    const docRef = doc(db, collectionPath, docId);

    try {
      const existingSnap = await getDoc(docRef);
      const nextVersion = Math.max(localRec.version, (existingSnap.data()?.version as number | undefined ?? 0) + 1);
      const cleanData = sanitizeFirestoreMap(localRec.data);

      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          recordId: docId,
          ownerId: user.uid,
          collection: localRec.collection,
          deleted: localRec.deleted,
          version: nextVersion,
          clientUpdatedAt: localRec.updatedAt,
          data: cleanData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, {
          deleted: localRec.deleted,
          version: nextVersion,
          clientUpdatedAt: localRec.updatedAt,
          data: cleanData,
          updatedAt: serverTimestamp(),
        });
      }

      const syncedRecord: SyncRecord = {
        ...localRec,
        version: nextVersion,
        baseVersion: nextVersion,
        syncStatus: 'synced',
        lastError: undefined,
      };
      await putEntityAndOutbox(syncedRecord);
      await removeFromOutbox(mutation.key);
      pushed += 1;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      const nextAttempts = mutation.attempts + 1;
      const failedMutation: OutboxMutation = {
        ...mutation,
        attempts: nextAttempts,
        nextRetryAt: Date.now() + computeRetryDelayMs(nextAttempts),
        lastError: errMessage,
      };
      const failedRecord: SyncRecord = {
        ...localRec,
        syncStatus: 'failed',
        lastError: errMessage,
      };
      await putEntityAndOutbox(failedRecord, failedMutation);
      failedKeys.push(mutation.key);
      if (errMessage.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    }
  }

  let lastSyncedAt = refreshedDb.lastSyncedAt;
  if (failedKeys.length === 0 && conflictsDetected === 0) {
    lastSyncedAt = new Date().toISOString();
    await setMetaValue('lastSyncedAt', lastSyncedAt);
    await ensureUserProfile(user, lastSyncedAt);
  }

  return {
    pushed,
    pulled,
    conflictsDetected,
    failedKeys,
    lastSyncedAt,
  };
}

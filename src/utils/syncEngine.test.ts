import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../data/seedData';
import type { Transaction } from '../types/finance';
import {
  buildStateFromRecords,
  computeRetryDelayMs,
  computeSyncCounts,
  createBackupSnapshot,
  extractInitialSyncRecords,
  parseBackupSnapshot,
  prepareLocalDeleteRecord,
  prepareLocalUpsertRecord,
  reconcileRemoteRecord,
  resolveConflictChoice,
} from './syncEngine';

test('extractInitialSyncRecords and buildStateFromRecords round-trip state and exclude deletion tombstones', () => {
  const seed = createSeedData(new Date(2026, 11, 4));
  const records = extractInitialSyncRecords(seed, '2026-12-04T10:00:00Z');
  assert.ok(records.length > 10);

  const txTarget = records.find((r) => r.collection === 'transactions' && r.id === 'tx-105')!;
  const deleted = prepareLocalDeleteRecord(txTarget, 'transactions', 'tx-105', '2026-12-04T11:00:00Z');

  const updatedRecords = records.map((r) => (r.key === deleted.record.key ? deleted.record : r));
  const rebuilt = buildStateFromRecords(updatedRecords, seed);

  assert.equal(rebuilt.transactions.some((t) => t.id === 'tx-105'), false);
  assert.equal(rebuilt.transactions.length, seed.transactions.length - 1);
});

test('prepareLocalUpsertRecord marks offline changes as pending and increments version', () => {
  const tx: Transaction = {
    id: 'tx-offline-1',
    type: 'expense',
    amount: 75,
    merchant: 'Chai & Poha',
    category: 'Food and snacks',
    accountId: 'acc-upi',
    date: '2026-12-04',
    createdAt: '2026-12-04T09:00:00Z',
  };

  const { record, mutation } = prepareLocalUpsertRecord(undefined, 'transactions', tx.id, tx, '2026-12-04T09:00:00Z');
  assert.equal(record.syncStatus, 'pending');
  assert.equal(record.version, 1);
  assert.equal(record.deleted, false);
  assert.equal(mutation.operation, 'upsert');

  const { record: edited } = prepareLocalUpsertRecord(
    record,
    'transactions',
    tx.id,
    { ...tx, amount: 90 },
    '2026-12-04T09:05:00Z'
  );
  assert.equal(edited.version, 2);
  assert.equal((edited.data as Transaction).amount, 90);
});

test('reconcileRemoteRecord detects multi-device conflict without overwriting offline edits', () => {
  const { record: localPending } = prepareLocalUpsertRecord(
    {
      key: 'transactions:tx-1',
      collection: 'transactions',
      id: 'tx-1',
      data: { id: 'tx-1', merchant: 'Bus Pass', amount: 750 },
      deleted: false,
      version: 1,
      baseVersion: 1,
      syncStatus: 'synced',
      updatedAt: '2026-12-04T08:00:00Z',
    },
    'transactions',
    'tx-1',
    { id: 'tx-1', merchant: 'Bus Pass', amount: 780 },
    '2026-12-04T08:30:00Z'
  );

  // Another device bumped cloud version to 2 with amount 800
  const result = reconcileRemoteRecord(
    localPending,
    {
      recordId: 'tx-1',
      collection: 'transactions',
      deleted: false,
      version: 2,
      clientUpdatedAt: '2026-12-04T08:25:00Z',
      data: { id: 'tx-1', merchant: 'Bus Pass', amount: 800 },
    },
    '2026-12-04T08:35:00Z'
  );

  assert.equal(result.action, 'conflict');
  if (result.action === 'conflict') {
    const both = resolveConflictChoice(result.conflict, localPending, 'keep_both', '2026-12-04T08:36:00Z', 'abcd');
    assert.equal(both.primaryRecord.syncStatus, 'synced');
    assert.equal((both.primaryRecord.data as { amount: number }).amount, 800);
    assert.ok(both.forkedRecord);
    assert.equal(both.forkedRecord.syncStatus, 'pending');
    assert.equal((both.forkedRecord.data as { amount: number }).amount, 780);
  }
});

test('reconcileRemoteRecord prevents resurrection of locally deleted tombstones and handles remote tombstones', () => {
  const syncedLocal = {
    key: 'transactions:tx-9',
    collection: 'transactions' as const,
    id: 'tx-9',
    data: { id: 'tx-9', merchant: 'Snack', amount: 25 },
    deleted: false,
    version: 2,
    baseVersion: 2,
    syncStatus: 'synced' as const,
    updatedAt: '2026-12-04T08:00:00Z',
  };

  // Remote deleted by another device while local had no pending changes -> applies tombstone cleanly
  const remoteDelete = reconcileRemoteRecord(
    syncedLocal,
    {
      recordId: 'tx-9',
      collection: 'transactions',
      deleted: true,
      version: 3,
      clientUpdatedAt: '2026-12-04T08:10:00Z',
      data: { id: 'tx-9' },
    },
    '2026-12-04T08:15:00Z'
  );
  assert.equal(remoteDelete.action, 'apply_remote');
  if (remoteDelete.action === 'apply_remote') {
    assert.equal(remoteDelete.record.deleted, true);
  }

  // Local offline deletion ahead of remote version -> keeps local pending tombstone
  const localDeleted = prepareLocalDeleteRecord(syncedLocal, 'transactions', 'tx-9', '2026-12-04T08:12:00Z').record;
  const keepDeleted = reconcileRemoteRecord(
    localDeleted,
    {
      recordId: 'tx-9',
      collection: 'transactions',
      deleted: false,
      version: 2,
      clientUpdatedAt: '2026-12-04T08:00:00Z',
      data: { id: 'tx-9', merchant: 'Snack', amount: 25 },
    },
    '2026-12-04T08:15:00Z'
  );
  assert.equal(keepDeleted.action, 'keep_local');
});

test('computeRetryDelayMs, computeSyncCounts, and backup snapshot round-trip work accurately', () => {
  assert.equal(computeRetryDelayMs(0), 1500);
  assert.equal(computeRetryDelayMs(2), 6000);
  assert.equal(computeRetryDelayMs(20), 60000);

  const seed = createSeedData(new Date(2026, 11, 4));
  const snapshot = createBackupSnapshot(seed, 'student@college.edu', '2026-12-04T10:00:00Z');
  const parsed = parseBackupSnapshot(JSON.stringify(snapshot));
  assert.equal(parsed.valid, true);

  const records = extractInitialSyncRecords(seed, '2026-12-04T10:00:00Z');
  records[0].syncStatus = 'failed';
  const counts = computeSyncCounts(records, [], []);
  assert.equal(counts.failedCount, 1);
  assert.equal(counts.pendingCount, records.length - 1);
});

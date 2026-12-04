import type {
  CategoryBudget,
  FinanceState,
  MoneyChallenge,
  OutboxMutation,
  RecurringBill,
  SavingsGoal,
  SavingsTransfer,
  SyncCollection,
  SyncConflict,
  SyncRecord,
  Transaction,
  WeeklyBudget,
} from '../types/finance';

export interface RemoteSyncDocument {
  recordId: string;
  collection: SyncCollection;
  deleted: boolean;
  version: number;
  clientUpdatedAt: string;
  data: Record<string, unknown>;
}

export function buildSyncKey(collection: SyncCollection, id: string): string {
  return `${collection}:${id}`;
}

export function toFirestoreDocId(collection: SyncCollection, id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${collection}__${safeId}`.slice(0, 128);
}

export function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined && k !== 'syncStatus')
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

export function stripSyncMeta<T>(data: T): T {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
  const clone = { ...(data as Record<string, unknown>) };
  delete clone.syncStatus;
  return clone as T;
}

export function extractInitialSyncRecords(state: FinanceState, nowISO: string): SyncRecord[] {
  const records: SyncRecord[] = [];
  const pushRecord = <T>(collection: SyncCollection, id: string, data: T) => {
    records.push({
      key: buildSyncKey(collection, id),
      collection,
      id,
      data: stripSyncMeta(data),
      deleted: false,
      version: 1,
      baseVersion: 0,
      syncStatus: 'pending',
      updatedAt: nowISO,
    });
  };

  for (const tx of state.transactions) {
    pushRecord('transactions', tx.id, tx);
  }
  for (const goal of state.savingsGoals) {
    pushRecord('savingsGoals', goal.id, goal);
  }
  for (const transfer of state.savingsTransfers) {
    pushRecord('savingsTransfers', transfer.id, transfer);
  }
  for (const budget of state.budgets) {
    pushRecord('budgets', budget.id, budget);
  }
  for (const weekly of state.weeklyBudgets) {
    pushRecord('weeklyBudgets', weekly.weekStart, weekly);
  }
  for (const challenge of state.challenges) {
    pushRecord('challenges', challenge.id, challenge);
  }
  for (const bill of state.recurringBills) {
    pushRecord('recurringBills', bill.id, bill);
  }
  pushRecord('preferences', 'expenseCategories', {
    id: 'expenseCategories',
    items: state.expenseCategories,
  });

  return records;
}

export function buildStateFromRecords(records: SyncRecord[], defaults: FinanceState): FinanceState {
  const transactions: Transaction[] = [];
  const savingsGoals: SavingsGoal[] = [];
  const savingsTransfers: SavingsTransfer[] = [];
  const budgets: CategoryBudget[] = [];
  const weeklyBudgets: WeeklyBudget[] = [];
  const challenges: MoneyChallenge[] = [];
  const recurringBills: RecurringBill[] = [];
  let expenseCategories = [...defaults.expenseCategories];

  for (const rec of records) {
    if (rec.deleted) continue;
    switch (rec.collection) {
      case 'transactions':
        transactions.push({
          ...(rec.data as Transaction),
          syncStatus: rec.syncStatus,
        });
        break;
      case 'savingsGoals':
        savingsGoals.push(rec.data as SavingsGoal);
        break;
      case 'savingsTransfers':
        savingsTransfers.push(rec.data as SavingsTransfer);
        break;
      case 'budgets':
        budgets.push(rec.data as CategoryBudget);
        break;
      case 'weeklyBudgets':
        weeklyBudgets.push(rec.data as WeeklyBudget);
        break;
      case 'challenges':
        challenges.push(rec.data as MoneyChallenge);
        break;
      case 'recurringBills':
        recurringBills.push(rec.data as RecurringBill);
        break;
      case 'preferences': {
        if (rec.id === 'expenseCategories') {
          const pref = rec.data as { items?: unknown };
          if (Array.isArray(pref.items)) {
            expenseCategories = pref.items.filter((x): x is string => typeof x === 'string');
          }
        }
        break;
      }
    }
  }

  transactions.sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt)));
  savingsTransfers.sort((a, b) =>
    b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt)
  );

  return {
    accounts: defaults.accounts,
    expenseCategories,
    transactions,
    budgets,
    weeklyBudgets,
    savingsGoals,
    savingsTransfers,
    challenges,
    recurringBills,
  };
}

export function prepareLocalUpsertRecord<T>(
  existing: SyncRecord<T> | undefined,
  collection: SyncCollection,
  id: string,
  data: T,
  nowISO: string
): { record: SyncRecord<T>; mutation: OutboxMutation } {
  const key = buildSyncKey(collection, id);
  const record: SyncRecord<T> = {
    key,
    collection,
    id,
    data: stripSyncMeta(data),
    deleted: false,
    version: (existing?.version ?? 0) + 1,
    baseVersion: existing?.baseVersion ?? 0,
    syncStatus: 'pending',
    updatedAt: nowISO,
  };

  const mutation: OutboxMutation = {
    key,
    collection,
    id,
    operation: 'upsert',
    attempts: 0,
    nextRetryAt: 0,
    queuedAt: nowISO,
  };

  return { record, mutation };
}

export function prepareLocalDeleteRecord<T>(
  existing: SyncRecord<T> | undefined,
  collection: SyncCollection,
  id: string,
  nowISO: string
): { record: SyncRecord<T>; mutation: OutboxMutation } {
  const key = buildSyncKey(collection, id);
  const record: SyncRecord<T> = {
    key,
    collection,
    id,
    data: existing?.data ?? ({ id } as T),
    deleted: true,
    deletedAt: nowISO,
    version: (existing?.version ?? 0) + 1,
    baseVersion: existing?.baseVersion ?? 0,
    syncStatus: 'pending',
    updatedAt: nowISO,
  };

  const mutation: OutboxMutation = {
    key,
    collection,
    id,
    operation: 'delete',
    attempts: 0,
    nextRetryAt: 0,
    queuedAt: nowISO,
  };

  return { record, mutation };
}

export function describeRecordLabel(collection: SyncCollection, localData: unknown, remoteData: unknown): string {
  const source = (localData ?? remoteData ?? {}) as Record<string, unknown>;
  switch (collection) {
    case 'transactions':
      return `${String(source.merchant ?? 'Transaction')} (₹${String(source.amount ?? '0')})`;
    case 'savingsGoals':
      return `Savings goal: ${String(source.name ?? 'Goal')}`;
    case 'savingsTransfers':
      return `Savings transfer: ₹${String(source.amount ?? '0')}`;
    case 'budgets':
      return `Category budget: ${String(source.category ?? 'Category')}`;
    case 'weeklyBudgets':
      return `Weekly budget (${String(source.weekStart ?? '')})`;
    case 'challenges':
      return `Challenge: ${String(source.title ?? 'Challenge')}`;
    case 'recurringBills':
      return `Recurring bill: ${String(source.name ?? 'Bill')}`;
    case 'preferences':
      return 'Expense categories list';
  }
}

export type ReconcileResult =
  | { action: 'apply_remote'; record: SyncRecord }
  | { action: 'keep_local' }
  | { action: 'conflict'; conflict: SyncConflict };

export function reconcileRemoteRecord(
  localRecord: SyncRecord | undefined,
  remote: RemoteSyncDocument,
  nowISO: string
): ReconcileResult {
  const id = String(remote.data?.id ?? remote.data?.weekStart ?? remote.recordId);
  const key = buildSyncKey(remote.collection, id);

  const remoteAsSynced: SyncRecord = {
    key,
    collection: remote.collection,
    id,
    data: stripSyncMeta(remote.data),
    deleted: remote.deleted,
    deletedAt: remote.deleted ? remote.clientUpdatedAt : undefined,
    version: remote.version,
    baseVersion: remote.version,
    syncStatus: 'synced',
    updatedAt: remote.clientUpdatedAt,
  };

  if (!localRecord) {
    return { action: 'apply_remote', record: remoteAsSynced };
  }

  if (localRecord.syncStatus === 'synced') {
    return { action: 'apply_remote', record: remoteAsSynced };
  }

  const sameState =
    localRecord.deleted === remote.deleted &&
    stableSerialize(localRecord.data) === stableSerialize(remote.data);

  if (sameState) {
    return { action: 'apply_remote', record: remoteAsSynced };
  }

  // If remote changed since our last synced base version, trigger explicit conflict resolution
  if (remote.version > localRecord.baseVersion) {
    return {
      action: 'conflict',
      conflict: {
        id: key,
        collection: remote.collection,
        recordId: id,
        label: describeRecordLabel(remote.collection, localRecord.data, remote.data),
        localData: localRecord.data,
        remoteData: remote.data,
        localDeleted: localRecord.deleted,
        remoteDeleted: remote.deleted,
        localUpdatedAt: localRecord.updatedAt,
        remoteUpdatedAt: remote.clientUpdatedAt,
        remoteVersion: remote.version,
        detectedAt: nowISO,
      },
    };
  }

  return { action: 'keep_local' };
}

export function resolveConflictChoice(
  conflict: SyncConflict,
  localRecord: SyncRecord | undefined,
  strategy: 'keep_local' | 'keep_remote' | 'keep_both',
  nowISO: string,
  uniqueSuffix: string = Math.random().toString(36).slice(2, 6)
): {
  primaryRecord: SyncRecord;
  primaryMutation?: OutboxMutation;
  forkedRecord?: SyncRecord;
  forkedMutation?: OutboxMutation;
} {
  const key = buildSyncKey(conflict.collection, conflict.recordId);

  if (strategy === 'keep_local') {
    const record: SyncRecord = {
      key,
      collection: conflict.collection,
      id: conflict.recordId,
      data: localRecord?.data ?? conflict.localData,
      deleted: conflict.localDeleted,
      deletedAt: conflict.localDeleted ? nowISO : undefined,
      version: Math.max(localRecord?.version ?? 1, conflict.remoteVersion) + 1,
      baseVersion: conflict.remoteVersion,
      syncStatus: 'pending',
      updatedAt: nowISO,
    };
    return {
      primaryRecord: record,
      primaryMutation: {
        key,
        collection: conflict.collection,
        id: conflict.recordId,
        operation: record.deleted ? 'delete' : 'upsert',
        attempts: 0,
        nextRetryAt: 0,
        queuedAt: nowISO,
      },
    };
  }

  const remoteAsSynced: SyncRecord = {
    key,
    collection: conflict.collection,
    id: conflict.recordId,
    data: stripSyncMeta(conflict.remoteData),
    deleted: conflict.remoteDeleted,
    deletedAt: conflict.remoteDeleted ? conflict.remoteUpdatedAt : undefined,
    version: conflict.remoteVersion,
    baseVersion: conflict.remoteVersion,
    syncStatus: 'synced',
    updatedAt: conflict.remoteUpdatedAt,
  };

  if (strategy === 'keep_remote' || conflict.localDeleted) {
    return { primaryRecord: remoteAsSynced };
  }

  // keep_both: apply cloud on original key AND fork local copy under a brand new unique ID
  const newId = `${conflict.recordId}_copy_${uniqueSuffix}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const forkedKey = buildSyncKey(conflict.collection, newId);
  const localObj =
    conflict.localData && typeof conflict.localData === 'object'
      ? { ...(conflict.localData as Record<string, unknown>), id: newId }
      : conflict.localData;

  const forkedRecord: SyncRecord = {
    key: forkedKey,
    collection: conflict.collection,
    id: newId,
    data: stripSyncMeta(localObj),
    deleted: false,
    version: 1,
    baseVersion: 0,
    syncStatus: 'pending',
    updatedAt: nowISO,
  };

  return {
    primaryRecord: remoteAsSynced,
    forkedRecord,
    forkedMutation: {
      key: forkedKey,
      collection: conflict.collection,
      id: newId,
      operation: 'upsert',
      attempts: 0,
      nextRetryAt: 0,
      queuedAt: nowISO,
    },
  };
}

export function computeRetryDelayMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.min(attempts, 10));
  return Math.min(60_000, 1500 * 2 ** safeAttempts);
}

export interface SyncCounts {
  pendingCount: number;
  failedCount: number;
  syncedCount: number;
  conflictCount: number;
}

export function computeSyncCounts(
  records: SyncRecord[],
  outbox: OutboxMutation[],
  conflicts: SyncConflict[]
): SyncCounts {
  const activeOrPending = records.filter((r) => !r.deleted || r.syncStatus !== 'synced');
  let pendingCount = 0;
  let failedCount = 0;
  let syncedCount = 0;

  for (const rec of activeOrPending) {
    if (rec.syncStatus === 'failed') failedCount += 1;
    else if (rec.syncStatus === 'pending') pendingCount += 1;
    else syncedCount += 1;
  }

  return {
    pendingCount: Math.max(pendingCount, outbox.filter((o) => !o.lastError).length),
    failedCount,
    syncedCount,
    conflictCount: conflicts.length,
  };
}

export interface BackupPayload {
  app: 'CampusSave';
  version: 1;
  exportedAt: string;
  ownerEmail: string | null;
  state: FinanceState;
}

export function createBackupSnapshot(state: FinanceState, ownerEmail: string | null, nowISO: string): BackupPayload {
  return {
    app: 'CampusSave',
    version: 1,
    exportedAt: nowISO,
    ownerEmail,
    state: {
      ...state,
      transactions: state.transactions.map((tx) => stripSyncMeta(tx)),
    },
  };
}

export function parseBackupSnapshot(rawJson: string): { valid: true; state: FinanceState } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    const candidateState = (parsed?.state ?? parsed) as Partial<FinanceState>;
    if (
      !candidateState ||
      !Array.isArray(candidateState.transactions) ||
      !Array.isArray(candidateState.budgets) ||
      !Array.isArray(candidateState.savingsGoals) ||
      !Array.isArray(candidateState.savingsTransfers)
    ) {
      return { valid: false, error: 'Backup file is missing required CampusSave financial collections.' };
    }
    return { valid: true, state: candidateState as FinanceState };
  } catch {
    return { valid: false, error: 'Selected file is not valid JSON.' };
  }
}

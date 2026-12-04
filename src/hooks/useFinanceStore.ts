import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedData } from '../data/seedData';
import {
  deleteConflict,
  putEntitiesBatch,
  putEntityAndOutbox,
  readAllIndexedDbState,
  removeFromOutbox,
  setMetaValue,
} from '../db/indexedDb';
import { syncWithCloud } from '../lib/cloudSync';
import { auth, signInWithGooglePopup, signOutCloudAccount } from '../lib/firebase';
import type {
  CategoryBudget,
  CloudUserSummary,
  ConnectivityMode,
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
  TransactionInput,
  WeeklyBudget,
} from '../types/finance';
import { getLocalTodayISO, roundMoney } from '../utils/financeMath';
import {
  buildStateFromRecords,
  buildSyncKey,
  computeSyncCounts,
  createBackupSnapshot,
  extractInitialSyncRecords,
  parseBackupSnapshot,
  prepareLocalDeleteRecord,
  prepareLocalUpsertRecord,
  resolveConflictChoice,
} from '../utils/syncEngine';

const LEGACY_LOCALSTORAGE_KEY = 'campussave_student_finance_v1';

export function useFinanceStore() {
  const defaults = useMemo(() => createSeedData(), []);
  const [records, setRecords] = useState<SyncRecord[]>(() =>
    extractInitialSyncRecords(defaults, new Date().toISOString())
  );
  const [outbox, setOutbox] = useState<OutboxMutation[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cloudUser, setCloudUser] = useState<CloudUserSummary | null>(null);
  const firebaseUserRef = useRef<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingLockRef = useRef(false);
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const state: FinanceState = useMemo(() => buildStateFromRecords(records, defaults), [records, defaults]);
  const syncCounts = useMemo(
    () => computeSyncCounts(records, outbox, conflicts),
    [records, outbox, conflicts]
  );

  const refreshFromIndexedDb = useCallback(async () => {
    const dbState = await readAllIndexedDbState();
    setRecords(dbState.records);
    setOutbox(dbState.outbox);
    setConflicts(dbState.conflicts);
    setLastSyncedAt(dbState.lastSyncedAt);
  }, []);

  // Hydrate persistently from IndexedDB on boot (migrating any legacy localStorage state once)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const dbState = await readAllIndexedDbState();
        if (!active) return;

        if (dbState.seeded || dbState.records.length > 0) {
          setRecords(dbState.records);
          setOutbox(dbState.outbox);
          setConflicts(dbState.conflicts);
          setLastSyncedAt(dbState.lastSyncedAt);
          setHydrated(true);
          return;
        }

        let initialSeed = defaults;
        try {
          const legacyRaw = window.localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
          if (legacyRaw) {
            const parsed = JSON.parse(legacyRaw) as Partial<FinanceState>;
            if (Array.isArray(parsed.transactions) && Array.isArray(parsed.budgets)) {
              initialSeed = {
                ...defaults,
                ...(parsed as FinanceState),
              };
            }
            window.localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
          }
        } catch {
          // Ignore legacy localStorage migration issues
        }

        const nowISO = new Date().toISOString();
        const seedRecords = extractInitialSyncRecords(initialSeed, nowISO);
        const seedMutations: OutboxMutation[] = seedRecords.map((r) => ({
          key: r.key,
          collection: r.collection,
          id: r.id,
          operation: 'upsert',
          attempts: 0,
          nextRetryAt: 0,
          queuedAt: nowISO,
        }));
        await putEntitiesBatch(seedRecords, seedMutations, { clearAllFirst: true, markSeeded: true });
        if (!active) return;
        setRecords(seedRecords);
        setOutbox(seedMutations);
        setHydrated(true);
      } catch {
        setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [defaults]);

  // Network connectivity listener
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cloud synchronization trigger
  const syncNow = useCallback(
    async (options: { forceRetryFailed?: boolean } = {}) => {
      const user = firebaseUserRef.current;
      if (!user || !isOnline || syncingLockRef.current) return;

      syncingLockRef.current = true;
      setIsSyncing(true);
      setSyncError(null);

      try {
        const result = await syncWithCloud(user, options);
        await refreshFromIndexedDb();
        if (result.lastSyncedAt) {
          setLastSyncedAt(result.lastSyncedAt);
        }
        if (result.failedKeys.length > 0) {
          setSyncError(`${result.failedKeys.length} item(s) could not sync. Retry when connection stabilizes.`);
        } else if (result.conflictsDetected > 0) {
          setSyncError(`${result.conflictsDetected} multi-device edit conflict(s) need your choice.`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud sync encountered an error.';
        setSyncError(msg.startsWith('{') ? 'Permission or network check failed during sync.' : msg);
      } finally {
        syncingLockRef.current = false;
        setIsSyncing(false);
      }
    },
    [isOnline, refreshFromIndexedDb]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      firebaseUserRef.current = user;
      if (user) {
        setCloudUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        });
      } else {
        setCloudUser(null);
      }
    });
    return () => unsub();
  }, []);

  // Automatic sync whenever hydrated + online + signed in + pending queue exists (or on initial sign-in)
  useEffect(() => {
    if (!hydrated || !isOnline || !cloudUser) return;
    if (outbox.length > 0 || !lastSyncedAt) {
      void syncNow();
    }
  }, [hydrated, isOnline, cloudUser, outbox.length, lastSyncedAt, syncNow]);

  // Local-first IndexedDB mutation helper
  const saveLocalUpsert = useCallback(
    async <T,>(collection: SyncCollection, id: string, data: T) => {
      const nowISO = new Date().toISOString();
      const key = buildSyncKey(collection, id);
      const existing = recordsRef.current.find((r) => r.key === key) as SyncRecord<T> | undefined;
      const { record, mutation } = prepareLocalUpsertRecord(existing, collection, id, data, nowISO);

      setRecords((prev) => {
        const exists = prev.some((r) => r.key === key);
        return exists ? prev.map((r) => (r.key === key ? (record as SyncRecord) : r)) : [record as SyncRecord, ...prev];
      });
      setOutbox((prev) => [...prev.filter((m) => m.key !== key), mutation]);

      await putEntityAndOutbox(record as SyncRecord, mutation);
    },
    []
  );

  const saveLocalDelete = useCallback(async (collection: SyncCollection, id: string) => {
    const nowISO = new Date().toISOString();
    const key = buildSyncKey(collection, id);
    const existing = recordsRef.current.find((r) => r.key === key);
    const { record, mutation } = prepareLocalDeleteRecord(existing, collection, id, nowISO);

    setRecords((prev) => {
      const exists = prev.some((r) => r.key === key);
      return exists ? prev.map((r) => (r.key === key ? record : r)) : [record, ...prev];
    });
    setOutbox((prev) => [...prev.filter((m) => m.key !== key), mutation]);

    await putEntityAndOutbox(record, mutation);
  }, []);

  // Transaction actions
  const addTransaction = useCallback(
    (input: TransactionInput, parsedAmount: number) => {
      const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newTx: Transaction = {
        id,
        type: input.type,
        amount: roundMoney(parsedAmount),
        merchant: input.merchant.trim(),
        category: input.category,
        accountId: input.accountId,
        date: input.date,
        notes: input.notes?.trim() || undefined,
        source: input.source?.trim() || undefined,
        isAllowance: input.isAllowance || input.category === 'Parent Allowance',
        daysCovered:
          input.daysCovered && Number.isFinite(input.daysCovered) && input.daysCovered > 0
            ? Math.round(input.daysCovered)
            : undefined,
        createdAt: new Date().toISOString(),
      };
      void saveLocalUpsert('transactions', id, newTx);
    },
    [saveLocalUpsert]
  );

  const updateTransaction = useCallback(
    (id: string, input: TransactionInput, parsedAmount: number) => {
      const existingTx = state.transactions.find((t) => t.id === id);
      if (!existingTx) return;
      const updated: Transaction = {
        ...existingTx,
        type: input.type,
        amount: roundMoney(parsedAmount),
        merchant: input.merchant.trim(),
        category: input.category,
        accountId: input.accountId,
        date: input.date,
        notes: input.notes?.trim() || undefined,
        source: input.source?.trim() || undefined,
        isAllowance: input.isAllowance ?? (input.category === 'Parent Allowance' || existingTx.isAllowance),
        daysCovered:
          input.daysCovered && Number.isFinite(input.daysCovered) && input.daysCovered > 0
            ? Math.round(input.daysCovered)
            : undefined,
      };
      void saveLocalUpsert('transactions', id, updated);
    },
    [saveLocalUpsert, state.transactions]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      void saveLocalDelete('transactions', id);
    },
    [saveLocalDelete]
  );

  // Category & Weekly Budgets
  const upsertBudget = useCallback(
    (category: string, monthlyLimit: number) => {
      const cleanLimit = roundMoney(Math.max(0, monthlyLimit));
      const existing = state.budgets.find((b) => b.category === category);
      const id = existing?.id ?? `bdg-${Date.now()}`;
      const payload: CategoryBudget = {
        id,
        category,
        monthlyLimit: cleanLimit,
      };
      void saveLocalUpsert('budgets', id, payload);
    },
    [saveLocalUpsert, state.budgets]
  );

  const deleteBudget = useCallback(
    (id: string) => {
      void saveLocalDelete('budgets', id);
    },
    [saveLocalDelete]
  );

  const upsertWeeklyBudget = useCallback(
    (weekStart: string, baseAmount: number, carryForward: boolean) => {
      const payload: WeeklyBudget = {
        weekStart,
        baseAmount: roundMoney(Math.max(0, baseAmount)),
        carryForward,
      };
      void saveLocalUpsert('weeklyBudgets', weekStart, payload);
    },
    [saveLocalUpsert]
  );

  // Editable Student Expense Categories
  const addExpenseCategory = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      if (state.expenseCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) return;
      const next = [...state.expenseCategories, clean];
      void saveLocalUpsert('preferences', 'expenseCategories', { id: 'expenseCategories', items: next });
    },
    [saveLocalUpsert, state.expenseCategories]
  );

  const renameExpenseCategory = useCallback(
    (oldName: string, newName: string) => {
      const clean = newName.trim();
      if (!clean || clean === oldName) return;
      if (state.expenseCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) return;
      const nextCats = state.expenseCategories.map((c) => (c === oldName ? clean : c));
      void saveLocalUpsert('preferences', 'expenseCategories', { id: 'expenseCategories', items: nextCats });
      for (const b of state.budgets) {
        if (b.category === oldName) void saveLocalUpsert('budgets', b.id, { ...b, category: clean });
      }
      for (const tx of state.transactions) {
        if (tx.category === oldName) void saveLocalUpsert('transactions', tx.id, { ...tx, category: clean });
      }
      for (const bill of state.recurringBills) {
        if (bill.category === oldName) void saveLocalUpsert('recurringBills', bill.id, { ...bill, category: clean });
      }
    },
    [saveLocalUpsert, state.budgets, state.expenseCategories, state.recurringBills, state.transactions]
  );

  const deleteExpenseCategory = useCallback(
    (name: string) => {
      if (state.expenseCategories.length <= 1) return;
      const next = state.expenseCategories.filter((c) => c !== name);
      void saveLocalUpsert('preferences', 'expenseCategories', { id: 'expenseCategories', items: next });
    },
    [saveLocalUpsert, state.expenseCategories]
  );

  // Savings Pocket
  const addSavingsGoal = useCallback(
    (name: string, targetAmount: number, initialDeposit: number, targetDate?: string) => {
      const goalId = `goal-${Date.now()}`;
      const goal: SavingsGoal = {
        id: goalId,
        name: name.trim(),
        targetAmount: roundMoney(targetAmount),
        targetDate: targetDate || undefined,
      };
      void saveLocalUpsert('savingsGoals', goalId, goal);
      if (initialDeposit > 0) {
        const transferId = `st-${Date.now()}`;
        const transfer: SavingsTransfer = {
          id: transferId,
          goalId,
          type: 'deposit',
          amount: roundMoney(initialDeposit),
          date: getLocalTodayISO(),
          notes: 'Initial goal deposit',
          createdAt: new Date().toISOString(),
        };
        void saveLocalUpsert('savingsTransfers', transferId, transfer);
      }
    },
    [saveLocalUpsert]
  );

  const transferSavings = useCallback(
    (goalId: string, type: 'deposit' | 'withdraw', amount: number, date?: string, notes?: string) => {
      const cleanAmount = roundMoney(amount);
      if (cleanAmount <= 0) return;
      const id = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const transfer: SavingsTransfer = {
        id,
        goalId,
        type,
        amount: cleanAmount,
        date: date || getLocalTodayISO(),
        notes: notes?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      void saveLocalUpsert('savingsTransfers', id, transfer);
    },
    [saveLocalUpsert]
  );

  const deleteSavingsGoal = useCallback(
    (goalId: string) => {
      void saveLocalDelete('savingsGoals', goalId);
      for (const tr of state.savingsTransfers) {
        if (tr.goalId === goalId) {
          void saveLocalDelete('savingsTransfers', tr.id);
        }
      }
    },
    [saveLocalDelete, state.savingsTransfers]
  );

  // Challenges
  const completeChallenge = useCallback(
    (challengeId: string, dateKey: string, linkedGoalId?: string) => {
      const challenge = state.challenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.completedDates.includes(dateKey)) return;

      const updated: MoneyChallenge = {
        ...challenge,
        completedDates: [dateKey, ...challenge.completedDates],
      };
      void saveLocalUpsert('challenges', challengeId, updated);

      if (challenge.targetAmount > 0 && linkedGoalId) {
        const trId = `st-chl-${Date.now()}`;
        const transfer: SavingsTransfer = {
          id: trId,
          goalId: linkedGoalId,
          type: 'deposit',
          amount: roundMoney(challenge.targetAmount),
          date: getLocalTodayISO(),
          notes: `Challenge: ${challenge.title}`,
          createdAt: new Date().toISOString(),
        };
        void saveLocalUpsert('savingsTransfers', trId, transfer);
      }
    },
    [saveLocalUpsert, state.challenges]
  );

  const addChallenge = useCallback(
    (title: string, targetAmount: number, frequency: 'daily' | 'weekly') => {
      const id = `chl-${Date.now()}`;
      const newChallenge: MoneyChallenge = {
        id,
        title: title.trim(),
        kind: 'custom',
        targetAmount: roundMoney(Math.max(0, targetAmount)),
        frequency,
        completedDates: [],
      };
      void saveLocalUpsert('challenges', id, newChallenge);
    },
    [saveLocalUpsert]
  );

  const deleteChallenge = useCallback(
    (id: string) => {
      void saveLocalDelete('challenges', id);
    },
    [saveLocalDelete]
  );

  // Recurring Bills
  const markBillPaid = useCallback(
    (bill: RecurringBill, monthKey: string) => {
      const todayISO = getLocalTodayISO();
      const txDate = todayISO.startsWith(monthKey)
        ? todayISO
        : `${monthKey}-${String(Math.min(28, bill.dueDay)).padStart(2, '0')}`;
      const txId = `tx-bill-${Date.now()}`;
      const newTx: Transaction = {
        id: txId,
        type: 'expense',
        amount: roundMoney(bill.amount),
        merchant: bill.name,
        category: bill.category,
        accountId: bill.accountId,
        date: txDate,
        notes: 'Recurring bill payment',
        createdAt: new Date().toISOString(),
      };
      void saveLocalUpsert('transactions', txId, newTx);
      void saveLocalUpsert('recurringBills', bill.id, { ...bill, lastPaidMonth: monthKey });
    },
    [saveLocalUpsert]
  );

  const addRecurringBill = useCallback(
    (name: string, amount: number, category: string, accountId: string, dueDay: number) => {
      const id = `bill-${Date.now()}`;
      const newBill: RecurringBill = {
        id,
        name: name.trim(),
        amount: roundMoney(amount),
        category,
        accountId,
        dueDay: Math.max(1, Math.min(31, Math.round(dueDay))),
      };
      void saveLocalUpsert('recurringBills', id, newBill);
    },
    [saveLocalUpsert]
  );

  const deleteRecurringBill = useCallback(
    (id: string) => {
      void saveLocalDelete('recurringBills', id);
    },
    [saveLocalDelete]
  );

  // Reset / Clear / Backup / Conflict Resolution
  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    const nowISO = new Date().toISOString();
    const freshRecords = extractInitialSyncRecords(fresh, nowISO);
    const freshMutations: OutboxMutation[] = freshRecords.map((r) => ({
      key: r.key,
      collection: r.collection,
      id: r.id,
      operation: 'upsert',
      attempts: 0,
      nextRetryAt: 0,
      queuedAt: nowISO,
    }));
    setRecords(freshRecords);
    setOutbox(freshMutations);
    setConflicts([]);
    void putEntitiesBatch(freshRecords, freshMutations, { clearAllFirst: true, markSeeded: true });
  }, []);

  const clearTransactions = useCallback(() => {
    for (const tx of state.transactions) {
      void saveLocalDelete('transactions', tx.id);
    }
    for (const tr of state.savingsTransfers) {
      void saveLocalDelete('savingsTransfers', tr.id);
    }
  }, [saveLocalDelete, state.savingsTransfers, state.transactions]);

  const resolveConflict = useCallback(
    async (conflictId: string, strategy: 'keep_local' | 'keep_remote' | 'keep_both') => {
      const conflict = conflicts.find((c) => c.id === conflictId);
      if (!conflict) return;
      const localRec = recordsRef.current.find((r) => r.key === conflict.id);
      const nowISO = new Date().toISOString();
      const result = resolveConflictChoice(conflict, localRec, strategy, nowISO);

      await putEntityAndOutbox(result.primaryRecord, result.primaryMutation);
      if (!result.primaryMutation) {
        await removeFromOutbox(result.primaryRecord.key);
      }
      if (result.forkedRecord) {
        await putEntityAndOutbox(result.forkedRecord, result.forkedMutation);
      }
      await deleteConflict(conflictId);
      await refreshFromIndexedDb();
      if (isOnline && firebaseUserRef.current) {
        void syncNow({ forceRetryFailed: true });
      }
    },
    [conflicts, isOnline, refreshFromIndexedDb, syncNow]
  );

  const exportBackupJson = useCallback(() => {
    const payload = createBackupSnapshot(state, cloudUser?.email ?? null, new Date().toISOString());
    return JSON.stringify(payload, null, 2);
  }, [cloudUser?.email, state]);

  const restoreBackupJson = useCallback(
    async (rawJson: string): Promise<{ ok: boolean; error?: string }> => {
      const parsed = parseBackupSnapshot(rawJson);
      if (!parsed.valid) {
        return { ok: false, error: parsed.error };
      }
      const nowISO = new Date().toISOString();
      const restoredRecords = extractInitialSyncRecords(parsed.state, nowISO);
      const restoredMutations: OutboxMutation[] = restoredRecords.map((r) => ({
        key: r.key,
        collection: r.collection,
        id: r.id,
        operation: 'upsert',
        attempts: 0,
        nextRetryAt: 0,
        queuedAt: nowISO,
      }));
      await putEntitiesBatch(restoredRecords, restoredMutations, { clearAllFirst: true, markSeeded: true });
      await setMetaValue('lastBackupAt', nowISO);
      await refreshFromIndexedDb();
      if (isOnline && firebaseUserRef.current) {
        void syncNow({ forceRetryFailed: true });
      }
      return { ok: true };
    },
    [isOnline, refreshFromIndexedDb, syncNow]
  );

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sign-in cancelled or blocked.');
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    await signOutCloudAccount();
    setSyncError(null);
  }, []);

  const connectivityMode: ConnectivityMode = useMemo(() => {
    if (!isOnline) return 'offline';
    if (isSyncing) return 'syncing';
    if (syncError || syncCounts.failedCount > 0 || conflicts.length > 0) return 'error';
    return 'online';
  }, [conflicts.length, isOnline, isSyncing, syncCounts.failedCount, syncError]);

  return {
    state,
    hydrated,
    isOnline,
    connectivityMode,
    isSyncing,
    lastSyncedAt,
    syncError,
    syncCounts,
    conflicts,
    cloudUser,
    syncNow,
    signInWithGoogle,
    signOutAccount,
    resolveConflict,
    exportBackupJson,
    restoreBackupJson,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    upsertWeeklyBudget,
    addExpenseCategory,
    renameExpenseCategory,
    deleteExpenseCategory,
    addSavingsGoal,
    transferSavings,
    deleteSavingsGoal,
    completeChallenge,
    addChallenge,
    deleteChallenge,
    markBillPaid,
    addRecurringBill,
    deleteRecurringBill,
    resetDemoData,
    clearTransactions,
  };
}

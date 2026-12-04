import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { AllowanceView } from './components/AllowanceView';
import { AnalyticsView } from './components/AnalyticsView';
import { BudgetsView } from './components/BudgetsView';
import { CalendarView } from './components/CalendarView';
import { CloudSyncModal } from './components/CloudSyncModal';
import { OverviewView } from './components/OverviewView';
import { SavingsView } from './components/SavingsView';
import { Sidebar } from './components/Sidebar';
import { SwUpdateBanner } from './components/SwUpdateBanner';
import { TopBar } from './components/TopBar';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { useFinanceStore } from './hooks/useFinanceStore';
import type { AccentTheme, Transaction, TransactionInput, TransactionType, ViewTab } from './types/finance';
import { registerAndroidBackHandler, syncSystemBarColor } from './utils/androidBridge';
import {
  computeAllowanceSummary,
  computeBudgetStatuses,
  computeDailySpendingSeries,
  computeMonthlySummary,
  computeSavingsGoalStatuses,
  computeWalletSummary,
  computeWeeklyBudgetStatus,
  filterTransactions,
  generateFinancialInsights,
  getLocalTodayISO,
  getWeekStartISO,
  shiftMonth,
  transactionsToCsv,
} from './utils/financeMath';

const THEME_STORAGE_KEY = 'campussave_theme';
const ACCENT_STORAGE_KEY = 'campussave_accent';

export default function App() {
  const {
    state,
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
  } = useFinanceStore();

  const shouldReduceMotion = useReducedMotion();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'light';
  });

  const [accent, setAccent] = useState<AccentTheme>(() => {
    try {
      const saved = window.localStorage.getItem(ACCENT_STORAGE_KEY);
      if (saved === 'emerald' || saved === 'cobalt' || saved === 'teal' || saved === 'sakura') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'emerald';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    syncSystemBarColor(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
    } catch {
      // Ignore storage errors
    }
  }, [accent]);

  const todayISO = getLocalTodayISO();
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(todayISO.slice(0, 7));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('expense');
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (modalOpen) {
        setModalOpen(false);
        return true;
      }
      if (syncModalOpen) {
        setSyncModalOpen(false);
        return true;
      }
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return true;
      }
      if (activeTab !== 'overview') {
        setActiveTab('overview');
        return true;
      }
      return false;
    });
  }, [activeTab, mobileMenuOpen, modalOpen, syncModalOpen]);

  const walletSummary = useMemo(
    () => computeWalletSummary(state.transactions, state.savingsTransfers),
    [state.transactions, state.savingsTransfers]
  );

  const summary = useMemo(
    () => computeMonthlySummary(state.transactions, selectedMonth, todayISO),
    [state.transactions, selectedMonth, todayISO]
  );

  const currentWeekStart = getWeekStartISO(todayISO);
  const weeklyBudget = useMemo(
    () => computeWeeklyBudgetStatus(state.weeklyBudgets, state.transactions, currentWeekStart),
    [state.weeklyBudgets, state.transactions, currentWeekStart]
  );

  const dailySeries = useMemo(
    () => computeDailySpendingSeries(state.transactions, state.savingsTransfers, selectedMonth),
    [state.transactions, state.savingsTransfers, selectedMonth]
  );

  const budgetStatuses = useMemo(
    () => computeBudgetStatuses(state.budgets, state.transactions, selectedMonth),
    [state.budgets, state.transactions, selectedMonth]
  );

  const savingsData = useMemo(
    () => computeSavingsGoalStatuses(state.savingsGoals, state.savingsTransfers),
    [state.savingsGoals, state.savingsTransfers]
  );

  const insights = useMemo(
    () => generateFinancialInsights(state, selectedMonth, todayISO),
    [state, selectedMonth, todayISO]
  );

  const allowanceSummary = useMemo(
    () => computeAllowanceSummary(state.transactions, todayISO),
    [state.transactions, todayISO]
  );

  const monthTransactions = useMemo(
    () =>
      filterTransactions(state.transactions, {
        search: '',
        type: 'all',
        category: 'all',
        accountId: 'all',
        month: selectedMonth,
      }),
    [state.transactions, selectedMonth]
  );

  const handleOpenAddModal = (defaultType: TransactionType = 'expense', dateISO?: string) => {
    setEditingTx(null);
    setModalDefaultType(defaultType);
    setModalDefaultDate(dateISO);
    setModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setModalDefaultType(tx.type);
    setModalDefaultDate(undefined);
    setModalOpen(true);
  };

  const handleSaveTransaction = (input: TransactionInput, parsedAmount: number, existingId?: string) => {
    if (existingId) {
      updateTransaction(existingId, input, parsedAmount);
    } else {
      addTransaction(input, parsedAmount);
    }
    const txMonth = input.date.slice(0, 7);
    if (txMonth !== selectedMonth) {
      setSelectedMonth(txMonth);
    }
  };

  const handleExportCsv = () => {
    const csv = transactionsToCsv(monthTransactions, state.accounts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campussave-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex text-slate-900 dark:text-slate-100 transition-colors pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        accent={accent}
        onChangeAccent={setAccent}
        availableBalance={walletSummary.availableBalance}
        totalSaved={savingsData.summary.totalSaved}
        todaySpend={summary.todaySpend}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onResetDemo={resetDemoData}
        onClearTransactions={clearTransactions}
        cloudUser={cloudUser}
        connectivityMode={connectivityMode}
        onOpenSyncModal={() => setSyncModalOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          selectedMonth={selectedMonth}
          theme={theme}
          connectivityMode={connectivityMode}
          pendingCount={syncCounts.pendingCount}
          lastSyncedAt={lastSyncedAt}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onPrevMonth={() => setSelectedMonth((m) => shiftMonth(m, -1))}
          onNextMonth={() => setSelectedMonth((m) => shiftMonth(m, 1))}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddModal={(t) => handleOpenAddModal(t)}
          onExportCsv={handleExportCsv}
          canExport={monthTransactions.length > 0}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <motion.div
            key={activeTab}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && (
              <OverviewView
                selectedMonth={selectedMonth}
                walletSummary={walletSummary}
                summary={summary}
                weeklyBudget={weeklyBudget}
                insights={insights}
                savingsSummary={savingsData.summary}
                savingsGoals={savingsData.items}
                dailySeries={dailySeries}
                budgetStatuses={budgetStatuses}
                recentTransactions={monthTransactions}
                accounts={state.accounts}
                latestAllowanceDays={allowanceSummary.latestDaysCovered}
                latestAllowancePerDay={allowanceSummary.latestPerDayRate}
                onOpenAddModal={(t, dateISO) => handleOpenAddModal(t, dateISO)}
                onEditTransaction={handleEditTransaction}
                onDeleteTransaction={deleteTransaction}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'allowance' && (
              <AllowanceView
                transactions={state.transactions}
                accounts={state.accounts}
                onAddAllowance={addTransaction}
                onUpdateAllowance={updateTransaction}
                onDeleteAllowance={deleteTransaction}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                transactions={state.transactions}
                expenseCategories={state.expenseCategories}
                accounts={state.accounts}
                selectedMonth={selectedMonth}
                onOpenAddModal={(t, dateISO) => handleOpenAddModal(t, dateISO)}
                onEditTransaction={handleEditTransaction}
                onDeleteTransaction={deleteTransaction}
                onAddCategory={addExpenseCategory}
                onRenameCategory={renameExpenseCategory}
                onDeleteCategory={deleteExpenseCategory}
              />
            )}

            {activeTab === 'budgets' && (
              <BudgetsView
                selectedMonth={selectedMonth}
                availableBalance={walletSummary.availableBalance}
                expenseCategories={state.expenseCategories}
                budgetStatuses={budgetStatuses}
                weeklyBudgets={state.weeklyBudgets}
                transactions={state.transactions}
                onUpsertBudget={upsertBudget}
                onDeleteBudget={deleteBudget}
                onUpsertWeeklyBudget={upsertWeeklyBudget}
              />
            )}

            {activeTab === 'savings' && (
              <SavingsView
                selectedMonth={selectedMonth}
                availableBalance={walletSummary.availableBalance}
                expenseCategories={state.expenseCategories}
                transactions={state.transactions}
                savingsGoals={savingsData.items}
                savingsSummary={savingsData.summary}
                savingsTransfers={state.savingsTransfers}
                challenges={state.challenges}
                recurringBills={state.recurringBills}
                accounts={state.accounts}
                onAddSavingsGoal={addSavingsGoal}
                onTransferSavings={transferSavings}
                onDeleteSavingsGoal={deleteSavingsGoal}
                onCompleteChallenge={completeChallenge}
                onAddChallenge={addChallenge}
                onDeleteChallenge={deleteChallenge}
                onMarkBillPaid={markBillPaid}
                onAddRecurringBill={addRecurringBill}
                onDeleteRecurringBill={deleteRecurringBill}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsView
                selectedMonth={selectedMonth}
                transactions={state.transactions}
                savingsTransfers={state.savingsTransfers}
                dailySeries={dailySeries}
                summary={summary}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                selectedMonth={selectedMonth}
                transactions={state.transactions}
                savingsTransfers={state.savingsTransfers}
                savingsGoals={state.savingsGoals}
                accounts={state.accounts}
                onQuickAddForDate={(t, dateISO) => handleOpenAddModal(t, dateISO)}
              />
            )}
          </motion.div>
        </main>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        defaultType={modalDefaultType}
        defaultDate={modalDefaultDate}
        editingTransaction={editingTx}
        existingTransactions={state.transactions}
        expenseCategories={state.expenseCategories}
        accounts={state.accounts}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      <CloudSyncModal
        isOpen={syncModalOpen}
        connectivityMode={connectivityMode}
        isOnline={isOnline}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        syncCounts={syncCounts}
        conflicts={conflicts}
        cloudUser={cloudUser}
        onClose={() => setSyncModalOpen(false)}
        onSignIn={signInWithGoogle}
        onSignOut={signOutAccount}
        onSyncNow={(force) => syncNow({ forceRetryFailed: force })}
        onResolveConflict={resolveConflict}
        onExportBackup={exportBackupJson}
        onRestoreBackup={restoreBackupJson}
        onExportCsv={handleExportCsv}
      />

      <SwUpdateBanner />
    </div>
  );
}

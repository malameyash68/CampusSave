import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  HandCoins,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  Account,
  BudgetStatus,
  DailySeriesPoint,
  FinancialInsight,
  MonthlySummary,
  SavingsGoalStatus,
  SavingsSummary,
  Transaction,
  TransactionType,
  WalletSummary,
  WeeklyBudgetStatus,
} from '../types/finance';
import { formatCurrency, formatDisplayDate, formatShortMonth } from '../utils/financeMath';
import { DailySpendChart } from './DailySpendChart';

interface OverviewViewProps {
  selectedMonth: string;
  walletSummary: WalletSummary;
  summary: MonthlySummary;
  weeklyBudget: WeeklyBudgetStatus;
  insights: FinancialInsight[];
  savingsSummary: SavingsSummary;
  savingsGoals: SavingsGoalStatus[];
  dailySeries: DailySeriesPoint[];
  budgetStatuses: BudgetStatus[];
  recentTransactions: Transaction[];
  accounts: Account[];
  latestAllowanceDays?: number | null;
  latestAllowancePerDay?: number | null;
  onOpenAddModal: (defaultType: TransactionType, dateISO?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigateTab: (tab: 'transactions' | 'budgets' | 'savings' | 'allowance' | 'analytics') => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const HEALTH_LABEL: Record<BudgetStatus['health'], { text: string; className: string; barClass: string }> = {
  nominal: {
    text: 'Within plan',
    className: 'accent-text',
    barClass: 'bg-slate-900 dark:accent-bar',
  },
  warning: {
    text: 'Close to target',
    className: 'text-amber-700 dark:text-amber-400',
    barClass: 'bg-amber-600 dark:bg-amber-500',
  },
  exceeded: {
    text: 'Above target',
    className: 'text-amber-800 dark:text-amber-300',
    barClass: 'bg-amber-700 dark:bg-amber-400',
  },
};

const INSIGHT_TONE_TEXT: Record<FinancialInsight['tone'], string> = {
  positive: 'accent-text',
  warning: 'text-amber-700 dark:text-amber-400',
  neutral: 'text-slate-700 dark:text-slate-300',
};

export function OverviewView({
  selectedMonth,
  walletSummary,
  summary,
  weeklyBudget,
  insights,
  savingsSummary,
  savingsGoals,
  dailySeries,
  budgetStatuses,
  recentTransactions,
  accounts,
  latestAllowanceDays,
  latestAllowancePerDay,
  onOpenAddModal,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateTab,
}: OverviewViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const monthLabel = formatShortMonth(selectedMonth);
  const weeklyMeta = HEALTH_LABEL[weeklyBudget.health];

  const cardMotion = (delay: number) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.22, delay, ease: EASE_OUT },
        };

  return (
    <div className="space-y-6">
      {/* 4-column Smart Wallet KPI strip — Focal Anchor Available Balance */}
      <section aria-label="Smart wallet summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          {...cardMotion(0)}
          className="relative overflow-hidden rounded-xl border border-slate-900 dark:border-slate-700 bg-slate-900 p-5 text-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 text-white/10"
          >
            <path
              d="M20 0v120M50 0v120M80 0v120M0 20h120M0 50h120M0 80h120"
              stroke="currentColor"
              strokeWidth="1"
              fill="none"
            />
          </svg>
          <div className="relative flex items-center justify-between">
            <p className="text-xs font-medium text-slate-300">Available Balance</p>
            <Wallet className="h-4 w-4 accent-text" aria-hidden="true" />
          </div>
          <p
            className={`relative mt-2.5 font-mono text-2xl font-semibold tabular-nums ${
              walletSummary.availableBalance >= 0 ? 'text-white' : 'text-amber-300'
            }`}
          >
            {formatCurrency(walletSummary.availableBalance)}
          </p>
          <p className="relative mt-1.5 text-xs text-slate-400 tabular-nums">
            Income minus expenses &amp; savings
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(0.03)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Income</p>
            <ArrowDownLeft className="h-4 w-4 accent-text" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold accent-text tabular-nums">
            {formatCurrency(walletSummary.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {latestAllowanceDays && latestAllowancePerDay
              ? `${latestAllowanceDays}-day pace: ${formatCurrency(latestAllowancePerDay)}/day`
              : `${monthLabel}: ${formatCurrency(summary.income)}`}
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(0.06)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Expenses · Per Day</p>
            <Receipt className="h-4 w-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(walletSummary.totalExpenses)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Today {formatCurrency(summary.todaySpend)} · Avg {formatCurrency(summary.dailyAverageSpend)}/day
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(0.09)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Savings</p>
            <PiggyBank className="h-4 w-4 accent-text" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold accent-text tabular-nums">
            {formatCurrency(walletSummary.totalSavingsTransfers)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {savingsSummary.overallPercent.toFixed(0)}% of {formatCurrency(savingsSummary.totalTarget)} goal
          </p>
        </motion.div>
      </section>

      {/* 4 Student Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <motion.button
          type="button"
          onClick={() => onNavigateTab('allowance')}
          whileHover={shouldReduceMotion ? undefined : { y: -2 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          transition={{ duration: 0.14, ease: EASE_OUT }}
          className="group flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border accent-soft">
            <HandCoins className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">Add Allowance</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Record money received</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onOpenAddModal('expense')}
          whileHover={shouldReduceMotion ? undefined : { y: -2 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          transition={{ duration: 0.14, ease: EASE_OUT }}
          className="group flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
            <Plus className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">Add Expense</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Record daily spending</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onNavigateTab('savings')}
          whileHover={shouldReduceMotion ? undefined : { y: -2 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          transition={{ duration: 0.14, ease: EASE_OUT }}
          className="group flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-400">
            <PiggyBank className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">My Savings</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Manage savings goals</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onNavigateTab('analytics')}
          whileHover={shouldReduceMotion ? undefined : { y: -2 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          transition={{ duration: 0.14, ease: EASE_OUT }}
          className="group flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">Analytics</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Understand spending</p>
          </div>
        </motion.button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left 2 columns: Daily Chart + Weekly Budget + Recent Transactions */}
        <div className="xl:col-span-2 space-y-6">
          <DailySpendChart
            series={dailySeries}
            monthLabel={monthLabel}
            dailyAverageSpend={summary.dailyAverageSpend}
            onQuickAddExpenseForDate={(dateISO) => onOpenAddModal('expense', dateISO)}
          />

          {/* Flexible Weekly Budget Strip */}
          <section
            aria-label="Weekly budget progress"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  This week&apos;s spending
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {formatDisplayDate(weeklyBudget.weekStart)} – {formatDisplayDate(weeklyBudget.weekEnd)}
                  {weeklyBudget.carriedForward > 0
                    ? ` · Includes ${formatCurrency(weeklyBudget.carriedForward)} carried forward`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Adjust weekly budget
              </button>
            </div>

            {weeklyBudget.effectiveBudget === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No spending cap set for this week yet. Spent so far:{' '}
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {formatCurrency(weeklyBudget.spent)}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('budgets')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Set Weekly Budget
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className={`font-medium ${weeklyMeta.className}`}>
                    {weeklyMeta.text} · {weeklyBudget.percentUsed.toFixed(0)}% used
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatCurrency(weeklyBudget.spent)} / {formatCurrency(weeklyBudget.effectiveBudget)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${weeklyMeta.barClass}`}
                    style={{ width: `${Math.min(100, weeklyBudget.percentUsed)}%`, transformOrigin: 'left center' }}
                    initial={shouldReduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.38, delay: 0.08, ease: EASE_OUT }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {weeklyBudget.remaining >= 0
                    ? `${formatCurrency(weeklyBudget.remaining)} remaining for the week`
                    : `${formatCurrency(Math.abs(weeklyBudget.remaining))} above this week's target`}
                </p>
              </div>
            )}
          </section>

          <section
            aria-label="Recent daily transactions"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Transactions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Latest entries for {monthLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('transactions')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>View full ledger</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No entries recorded for {monthLabel}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Log a daily purchase, allowance, or stipend to start tracking your wallet.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('income')}
                    className="inline-flex items-center gap-1.5 rounded-lg border accent-soft px-3.5 py-2 text-xs font-medium transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Income</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('expense')}
                    className="inline-flex items-center gap-1.5 rounded-lg accent-bg px-3.5 py-2 text-xs font-medium text-white transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Expense</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pl-5 pr-3 font-medium">Date</th>
                      <th className="py-2.5 px-3 font-medium">Description</th>
                      <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Category &amp; Method</th>
                      <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                      <th className="py-2.5 pl-3 pr-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {recentTransactions.slice(0, 7).map((tx, idx) => {
                      const accountName = accountMap.get(tx.accountId) ?? 'UPI / Bank';
                      return (
                        <motion.tr
                          key={tx.id}
                          initial={shouldReduceMotion ? false : { opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.16), ease: EASE_OUT }}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {formatDisplayDate(tx.date)}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px] sm:max-w-[240px]">
                              {tx.merchant}
                            </p>
                            {tx.notes && (
                              <p className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-[180px] sm:max-w-[240px]">
                                {tx.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 hidden sm:table-cell text-xs text-slate-500 dark:text-slate-400">
                            <span>{tx.category}</span>
                            <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <span>{accountName}</span>
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                              tx.type === 'income' ? 'accent-text' : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {formatCurrency(tx.type === 'income' ? tx.amount : -tx.amount, { showSign: true })}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditTransaction(tx)}
                                aria-label={`Edit ${tx.merchant}`}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                aria-label={`Delete ${tx.merchant}`}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Smart Financial Insights, Savings Goals, & Category Budgets */}
        <div className="space-y-6">
          <section
            aria-label="Smart financial insights"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Financial Insights
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('analytics')}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Analytics
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {insights.map((ins) => (
                <div key={ins.id} className="py-3 first:pt-0 last:pb-0">
                  <p className={`text-xs font-semibold ${INSIGHT_TONE_TEXT[ins.tone]}`}>{ins.title}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{ins.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section
            aria-label="Savings goals progress"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Savings Pocket
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('savings')}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Add savings
              </button>
            </div>

            {savingsGoals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create a savings goal to set money aside each week.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {savingsGoals.slice(0, 4).map((goal, idx) => (
                  <div key={goal.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{goal.name}</span>
                      <span className="font-medium accent-text whitespace-nowrap tabular-nums">
                        {goal.percentComplete.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full accent-bar"
                        style={{ width: `${goal.percentComplete}%`, transformOrigin: 'left center' }}
                        initial={shouldReduceMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.35, delay: 0.08 + idx * 0.04, ease: EASE_OUT }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{formatCurrency(goal.savedAmount)} saved</span>
                      <span>of {formatCurrency(goal.targetAmount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            aria-label="Budget progress"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Category Limits
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Manage
              </button>
            </div>

            {budgetStatuses.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No category budgets configured yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {budgetStatuses.slice(0, 4).map((item, idx) => {
                  const meta = HEALTH_LABEL[item.health];
                  const fillWidth = Math.min(100, item.percentUsed);
                  return (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{item.category}</span>
                        <span className={`font-medium whitespace-nowrap ${meta.className}`}>
                          {meta.text}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${meta.barClass}`}
                          style={{ width: `${fillWidth}%`, transformOrigin: 'left center' }}
                          initial={shouldReduceMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.35, delay: 0.12 + idx * 0.04, ease: EASE_OUT }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>{formatCurrency(item.spent)} spent</span>
                        <span>of {formatCurrency(item.monthlyLimit)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

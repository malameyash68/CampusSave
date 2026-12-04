import { Check, FolderCog, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Account, Transaction, TransactionFilter, TransactionType } from '../types/finance';
import {
  INCOME_CATEGORIES,
  computeDailyExpenseRollups,
  filterTransactions,
  formatCurrency,
  formatDisplayDate,
  formatShortMonth,
} from '../utils/financeMath';

interface TransactionsViewProps {
  transactions: Transaction[];
  expenseCategories: string[];
  accounts: Account[];
  selectedMonth: string;
  onOpenAddModal: (defaultType: TransactionType, dateISO?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onAddCategory: (name: string) => void;
  onRenameCategory: (oldName: string, newName: string) => void;
  onDeleteCategory: (name: string) => void;
}

export function TransactionsView({
  transactions,
  expenseCategories,
  accounts,
  selectedMonth,
  onOpenAddModal,
  onEditTransaction,
  onDeleteTransaction,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: TransactionsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [scopeAllMonths, setScopeAllMonths] = useState(false);
  const [groupByDay, setGroupByDay] = useState(false);

  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const allCategories = useMemo(
    () => Array.from(new Set([...expenseCategories, ...INCOME_CATEGORIES])),
    [expenseCategories]
  );

  const filter: TransactionFilter = {
    search,
    type: typeFilter,
    category: categoryFilter,
    accountId: accountFilter,
    month: scopeAllMonths ? 'all' : selectedMonth,
  };

  const filtered = useMemo(() => filterTransactions(transactions, filter), [transactions, filter]);
  const dailyRollups = useMemo(() => computeDailyExpenseRollups(filtered), [filtered]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  const hasActiveFilters =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    accountFilter !== 'all' ||
    scopeAllMonths;

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setScopeAllMonths(false);
  };

  const handleAddCategorySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    onAddCategory(newCategoryName);
    setNewCategoryName('');
  };

  const handleRenameSubmit = (oldName: string) => {
    if (renameDraft.trim()) {
      onRenameCategory(oldName, renameDraft);
    }
    setRenamingCategory(null);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section
        aria-label="Filter transactions"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <label htmlFor="tx-search" className="sr-only">
              Search transactions
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="tx-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, or notes..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 pl-9 pr-8 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-900 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950 focus:outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
              role="group"
              aria-label="Transaction type filter"
            >
              {(['all', 'expense', 'income'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTypeFilter(opt)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === opt
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt === 'all' ? 'All' : opt === 'expense' ? 'Expenses' : 'Income'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setGroupByDay((prev) => !prev)}
              aria-pressed={groupByDay}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                groupByDay
                  ? 'border-transparent accent-bg text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              Per Day View
            </button>

            <button
              type="button"
              onClick={() => setShowCategoriesPanel((prev) => !prev)}
              aria-expanded={showCategoriesPanel}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showCategoriesPanel
                  ? 'border-transparent accent-bg text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <FolderCog className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Categories</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="tx-category-filter" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Category
              </label>
              <select
                id="tx-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">All categories</option>
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="tx-account-filter" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Method
              </label>
              <select
                id="tx-account-filter"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">All methods</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setScopeAllMonths((prev) => !prev)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                scopeAllMonths
                  ? 'border-transparent accent-bg text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {scopeAllMonths ? 'Showing All Months' : `${formatShortMonth(selectedMonth)} Only`}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
            <span className="accent-text font-medium">+{formatCurrency(totals.income)}</span>
            <span className="text-slate-900 dark:text-slate-200">-{formatCurrency(totals.expense)}</span>
          </div>
        </div>
      </section>

      {/* Editable Student Expense Categories Panel */}
      {showCategoriesPanel && (
        <section
          aria-label="Manage expense categories"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 transition-colors"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Manage Expense Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add custom student categories or rename existing ones across your ledger.
              </p>
            </div>

            <form onSubmit={handleAddCategorySubmit} className="flex items-center gap-2">
              <label htmlFor="new-category-input" className="sr-only">
                New expense category name
              </label>
              <input
                id="new-category-input"
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category (e.g. Hostel Laundry)"
                className="w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg accent-bg px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Category</span>
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {expenseCategories.map((cat) => {
              const isRenaming = renamingCategory === cat;
              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 px-3 py-2 text-xs"
                >
                  {isRenaming ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <label htmlFor={`rename-${cat}`} className="sr-only">
                        Rename {cat}
                      </label>
                      <input
                        id={`rename-${cat}`}
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(cat)}
                        aria-label={`Confirm rename ${cat}`}
                        className="rounded bg-slate-900 dark:bg-emerald-600 p-1 text-white"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingCategory(null)}
                        aria-label={`Cancel rename ${cat}`}
                        className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{cat}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingCategory(cat);
                            setRenameDraft(cat);
                          }}
                          aria-label={`Rename category ${cat}`}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        {expenseCategories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteCategory(cat)}
                            aria-label={`Delete category ${cat}`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ledger Table */}
      <section
        aria-label="Transaction ledger"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
      >
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {transactions.length === 0 ? 'No transactions recorded yet' : 'No matching transactions found'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? 'Start logging daily purchases, allowances, and stipends to build your ledger.'
                : 'Try adjusting your search term, category, or month range.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAddModal('expense')}
                className="inline-flex items-center gap-1.5 rounded-lg accent-bg px-4 py-2 text-xs font-medium text-white transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Expense</span>
              </button>
            </div>
          </div>
        ) : groupByDay ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {dailyRollups.map((dayGroup) => (
              <div key={dayGroup.date} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formatDisplayDate(dayGroup.date)}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      Per-day expenses: {formatCurrency(dayGroup.expenseTotal)} ({dayGroup.expenseCount}{' '}
                      {dayGroup.expenseCount === 1 ? 'item' : 'items'})
                      {dayGroup.incomeTotal > 0 ? ` · Income +${formatCurrency(dayGroup.incomeTotal)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('expense', dayGroup.date)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Expense for Day</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dayGroup.transactions.map((tx) => {
                    const accountName = accountMap.get(tx.accountId) ?? 'UPI / Bank';
                    return (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{tx.merchant}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {tx.category} · {accountName}
                            {tx.notes ? ` · ${tx.notes}` : ''}
                            {tx.syncStatus ? (
                              <span
                                className={`ml-2 ${
                                  tx.syncStatus === 'failed'
                                    ? 'text-red-600 dark:text-red-400'
                                    : tx.syncStatus === 'pending'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                · {tx.syncStatus === 'failed' ? 'Sync failed' : tx.syncStatus === 'pending' ? 'Pending sync' : 'Synced'}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`font-mono text-sm font-medium tabular-nums ${
                              tx.type === 'income' ? 'accent-text' : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {formatCurrency(tx.type === 'income' ? tx.amount : -tx.amount, { showSign: true })}
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.merchant}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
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
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Description &amp; Notes</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium hidden md:table-cell">Method</th>
                  <th className="py-3 px-3 font-medium text-right">Amount</th>
                  <th className="py-3 pl-3 pr-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((tx, idx) => {
                  const accountName = accountMap.get(tx.accountId) ?? 'UPI / Bank';
                  return (
                    <motion.tr
                      key={tx.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.02, 0.14), ease: [0.16, 1, 0.3, 1] }}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{tx.merchant}</p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                          {tx.notes && <span>{tx.notes}</span>}
                          {tx.syncStatus && (
                            <span
                              className={
                                tx.syncStatus === 'failed'
                                  ? 'text-red-600 dark:text-red-400'
                                  : tx.syncStatus === 'pending'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                              }
                            >
                              {tx.syncStatus === 'failed'
                                ? 'Sync failed'
                                : tx.syncStatus === 'pending'
                                  ? 'Pending sync'
                                  : 'Synced'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {accountName}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'accent-text'
                            : 'text-slate-900 dark:text-slate-100'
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
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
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
  );
}

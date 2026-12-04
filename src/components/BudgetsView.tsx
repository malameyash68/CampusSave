import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import type { BudgetStatus, Transaction, WeeklyBudget } from '../types/finance';
import {
  computeWeeklyBudgetStatus,
  formatCurrency,
  formatDisplayDate,
  formatShortMonth,
  getLocalTodayISO,
  getWeekStartISO,
  shiftDateISO,
} from '../utils/financeMath';

interface BudgetsViewProps {
  selectedMonth: string;
  availableBalance: number;
  expenseCategories: string[];
  budgetStatuses: BudgetStatus[];
  weeklyBudgets: WeeklyBudget[];
  transactions: Transaction[];
  onUpsertBudget: (category: string, monthlyLimit: number) => void;
  onDeleteBudget: (id: string) => void;
  onUpsertWeeklyBudget: (weekStart: string, baseAmount: number, carryForward: boolean) => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const HEALTH_STYLES: Record<BudgetStatus['health'], { label: string; textClass: string; barClass: string }> = {
  nominal: {
    label: 'Within plan',
    textClass: 'accent-text',
    barClass: 'bg-slate-900 dark:accent-bar',
  },
  warning: {
    label: 'Close to target',
    textClass: 'text-amber-700 dark:text-amber-400',
    barClass: 'bg-amber-600 dark:bg-amber-500',
  },
  exceeded: {
    label: 'Above target',
    textClass: 'text-amber-800 dark:text-amber-300',
    barClass: 'bg-amber-700 dark:bg-amber-400',
  },
};

export function BudgetsView({
  selectedMonth,
  availableBalance,
  expenseCategories,
  budgetStatuses,
  weeklyBudgets,
  transactions,
  onUpsertBudget,
  onDeleteBudget,
  onUpsertWeeklyBudget,
}: BudgetsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedWeekStart, setSelectedWeekStart] = useState(() => getWeekStartISO(getLocalTodayISO()));
  const weeklyStatus = computeWeeklyBudgetStatus(weeklyBudgets, transactions, selectedWeekStart);

  const [weeklyAmountInput, setWeeklyAmountInput] = useState(
    weeklyStatus.baseAmount > 0 ? String(weeklyStatus.baseAmount) : ''
  );
  const [carryForward, setCarryForward] = useState(weeklyStatus.carryForwardEnabled);
  const [weeklyError, setWeeklyError] = useState('');

  useEffect(() => {
    setWeeklyAmountInput(weeklyStatus.baseAmount > 0 ? String(weeklyStatus.baseAmount) : '');
    setCarryForward(weeklyStatus.carryForwardEnabled);
    setWeeklyError('');
  }, [selectedWeekStart, weeklyStatus.baseAmount, weeklyStatus.carryForwardEnabled]);

  const [newCategory, setNewCategory] = useState<string>(expenseCategories[0] ?? 'Food and snacks');
  const [newLimit, setNewLimit] = useState('');
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLimit, setEditingLimit] = useState('');

  const totalAllocated = budgetStatuses.reduce((sum, b) => sum + b.monthlyLimit, 0);
  const totalSpent = budgetStatuses.reduce((sum, b) => sum + b.spent, 0);
  const totalRemaining = totalAllocated - totalSpent;

  const handleSaveWeeklyBudget = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(weeklyAmountInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setWeeklyError('Enter a weekly budget greater than ₹0.');
      return;
    }
    setWeeklyError('');
    onUpsertWeeklyBudget(selectedWeekStart, numeric, carryForward);
  };

  const handleCreateOrUpdate = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(newLimit);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setFormError('Enter a monthly limit greater than ₹0.');
      return;
    }
    setFormError('');
    onUpsertBudget(newCategory, numeric);
    setNewLimit('');
  };

  const handleSaveInlineEdit = (category: string) => {
    const numeric = Number(editingLimit);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    onUpsertBudget(category, numeric);
    setEditingId(null);
  };

  const weeklyMeta = HEALTH_STYLES[weeklyStatus.health];

  return (
    <div className="space-y-6">
      {/* Flexible Weekly Budget Card */}
      <section
        aria-label="Flexible weekly budget"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Flexible Weekly Budget
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Adjust your spending plan for any week based on available wallet balance ({formatCurrency(availableBalance)}).
            </p>
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSelectedWeekStart((w) => shiftDateISO(w, -7))}
              aria-label="Previous week"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-l-lg transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {formatDisplayDate(weeklyStatus.weekStart)} – {formatDisplayDate(weeklyStatus.weekEnd)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedWeekStart((w) => shiftDateISO(w, 7))}
              aria-label="Next week"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-r-lg transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveWeeklyBudget} className="flex flex-wrap items-end gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="w-48">
            <label htmlFor="weekly-budget-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Base Weekly Budget (₹)
            </label>
            <input
              id="weekly-budget-input"
              type="number"
              step="1"
              min="1"
              value={weeklyAmountInput}
              onChange={(e) => {
                setWeeklyAmountInput(e.target.value);
                if (weeklyError) setWeeklyError('');
              }}
              placeholder="1500"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={carryForward}
              onChange={(e) => setCarryForward(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-slate-900 dark:text-emerald-600 focus:ring-slate-900"
            />
            <span>Carry unused budget forward from previous week</span>
          </label>

          <button
            type="submit"
            className="rounded-lg accent-bg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            Save Weekly Budget
          </button>
        </form>

        {weeklyError && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-400">
            {weeklyError}
          </p>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className={`font-medium ${weeklyMeta.textClass}`}>
              {weeklyStatus.effectiveBudget > 0
                ? `${weeklyMeta.label} · ${weeklyStatus.percentUsed.toFixed(0)}% used`
                : 'No weekly budget configured for this week'}
            </span>
            <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(weeklyStatus.spent)} spent
              {weeklyStatus.effectiveBudget > 0 ? ` / ${formatCurrency(weeklyStatus.effectiveBudget)} total` : ''}
            </span>
          </div>

          {weeklyStatus.effectiveBudget > 0 && (
            <>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  key={weeklyStatus.weekStart}
                  className={`h-full rounded-full ${weeklyMeta.barClass}`}
                  style={{ width: `${Math.min(100, weeklyStatus.percentUsed)}%`, transformOrigin: 'left center' }}
                  initial={shouldReduceMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.36, ease: EASE_OUT }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  {weeklyStatus.remaining >= 0
                    ? `${formatCurrency(weeklyStatus.remaining)} remaining this week`
                    : `${formatCurrency(Math.abs(weeklyStatus.remaining))} above weekly target`}
                </span>
                <span>
                  Base {formatCurrency(weeklyStatus.baseAmount)}
                  {weeklyStatus.carriedForward > 0
                    ? ` + ${formatCurrency(weeklyStatus.carriedForward)} carried forward`
                    : ''}
                </span>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Monthly Category Budget Summary Strip */}
      <section aria-label="Category budget summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Category Limits</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(totalAllocated)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{budgetStatuses.length} tracked categories</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Spent in {formatShortMonth(selectedMonth)}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(totalSpent)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {totalAllocated > 0 ? `${((totalSpent / totalAllocated) * 100).toFixed(1)}% of category limits` : 'No category limits set'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining Category Allowance</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              totalRemaining < 0
                ? 'text-amber-700 dark:text-amber-400'
                : 'accent-text'
            }`}
          >
            {formatCurrency(totalRemaining)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalRemaining < 0 ? 'Above combined category targets' : 'Available across budgeted categories'}
          </p>
        </div>
      </section>

      {/* Add or Set Category Limit */}
      <section
        aria-label="Set category budget"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Set Category Spending Limit
        </h2>
        <form onSubmit={handleCreateOrUpdate} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="budget-category" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="budget-category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
            >
              {expenseCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="w-44">
            <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Monthly Limit (₹)
            </label>
            <input
              id="budget-limit"
              type="number"
              step="0.01"
              min="0"
              value={newLimit}
              onChange={(e) => {
                setNewLimit(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="1500.00"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg accent-bg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Save Budget</span>
          </button>
        </form>
        {formError && (
          <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-400">
            {formError}
          </p>
        )}
      </section>

      {/* Category Budget List */}
      <section
        aria-label="Category budgets list"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 transition-colors"
      >
        {budgetStatuses.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No category limits set yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose a category above to set a monthly spending cap.
            </p>
          </div>
        ) : (
          budgetStatuses.map((item) => {
            const style = HEALTH_STYLES[item.health];
            const isEditing = editingId === item.id;
            const barWidth = Math.min(100, item.percentUsed);

            return (
              <div key={item.id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.category}</h3>
                    <span className={`text-xs font-medium ${style.textClass}`}>
                      {style.label} · {item.percentUsed.toFixed(0)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <label htmlFor={`edit-limit-${item.id}`} className="sr-only">
                          New monthly limit for {item.category}
                        </label>
                        <input
                          id={`edit-limit-${item.id}`}
                          type="number"
                          step="0.01"
                          min="1"
                          value={editingLimit}
                          onChange={(e) => setEditingLimit(e.target.value)}
                          className="w-28 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveInlineEdit(item.category)}
                          aria-label={`Confirm budget for ${item.category}`}
                          className="rounded-md bg-slate-900 dark:bg-emerald-600 p-1.5 text-white hover:bg-slate-800 dark:hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label={`Cancel editing ${item.category}`}
                          className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatCurrency(item.spent)}{' '}
                          <span className="text-slate-400 dark:text-slate-500">/ {formatCurrency(item.monthlyLimit)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingLimit(String(item.monthlyLimit));
                          }}
                          aria-label={`Edit budget limit for ${item.category}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBudget(item.id)}
                          aria-label={`Delete budget for ${item.category}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${style.barClass}`}
                    style={{ width: `${barWidth}%`, transformOrigin: 'left center' }}
                    initial={shouldReduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.34, ease: EASE_OUT }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>
                    {item.remaining >= 0
                      ? `${formatCurrency(item.remaining)} remaining`
                      : `${formatCurrency(Math.abs(item.remaining))} above target`}
                  </span>
                  <span>Limit {formatCurrency(item.monthlyLimit)} / mo</span>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

import { Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Account, SavingsGoal, SavingsTransfer, Transaction, TransactionType } from '../types/finance';
import {
  formatCurrency,
  formatDisplayDate,
  formatShortCurrency,
  formatShortMonth,
  getDaysInMonth,
  getLocalTodayISO,
} from '../utils/financeMath';

interface CalendarViewProps {
  selectedMonth: string;
  transactions: Transaction[];
  savingsTransfers: SavingsTransfer[];
  savingsGoals: SavingsGoal[];
  accounts: Account[];
  onQuickAddForDate: (type: TransactionType, dateISO: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarView({
  selectedMonth,
  transactions,
  savingsTransfers,
  savingsGoals,
  accounts,
  onQuickAddForDate,
}: CalendarViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const todayISO = getLocalTodayISO();
  const defaultSelected = todayISO.startsWith(selectedMonth) ? todayISO : `${selectedMonth}-01`;
  const [selectedDate, setSelectedDate] = useState(defaultSelected);

  const activeDate = selectedDate.startsWith(selectedMonth) ? selectedDate : `${selectedMonth}-01`;

  const goalMap = useMemo(() => new Map(savingsGoals.map((g) => [g.id, g.name])), [savingsGoals]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const { leadingBlanks, days } = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1).getDay();
    const mondayBasedOffset = firstDay === 0 ? 6 : firstDay - 1;
    const totalDays = getDaysInMonth(selectedMonth);

    const byDate = new Map<string, { expense: number; income: number; savings: number }>();
    for (const tx of transactions) {
      if (!tx.date.startsWith(selectedMonth)) continue;
      const cur = byDate.get(tx.date) ?? { expense: 0, income: 0, savings: 0 };
      if (tx.type === 'expense') cur.expense += tx.amount;
      else cur.income += tx.amount;
      byDate.set(tx.date, cur);
    }
    for (const tr of savingsTransfers) {
      if (!tr.date.startsWith(selectedMonth) || tr.type !== 'deposit') continue;
      const cur = byDate.get(tr.date) ?? { expense: 0, income: 0, savings: 0 };
      cur.savings += tr.amount;
      byDate.set(tr.date, cur);
    }

    const dayList = Array.from({ length: totalDays }, (_, i) => {
      const dayNum = i + 1;
      const iso = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;
      const metrics = byDate.get(iso) ?? { expense: 0, income: 0, savings: 0 };
      return { dayNum, iso, ...metrics };
    });

    return { leadingBlanks: mondayBasedOffset, days: dayList };
  }, [selectedMonth, transactions, savingsTransfers]);

  const selectedDayTxs = useMemo(
    () => transactions.filter((t) => t.date === activeDate),
    [transactions, activeDate]
  );

  const selectedDaySavings = useMemo(
    () => savingsTransfers.filter((s) => s.date === activeDate),
    [savingsTransfers, activeDate]
  );

  const selectedExpenseTotal = selectedDayTxs
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const selectedIncomeTotal = selectedDayTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
      {/* Calendar Grid */}
      <section
        aria-label="Expense calendar"
        className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {formatShortMonth(selectedMonth)} Calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select any date to inspect expenses, income, and savings transfers.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="text-slate-900 dark:text-slate-200 font-medium">Expense</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">Income</span>
            <span className="text-sky-700 dark:text-sky-400 font-medium">Saved</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1.5">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: leadingBlanks }).map((_, idx) => (
            <div key={`blank-${idx}`} className="min-h-[68px] sm:min-h-[82px] rounded-lg bg-slate-50/50 dark:bg-slate-950/50" />
          ))}

          {days.map((d) => {
            const isSelected = d.iso === activeDate;
            const isToday = d.iso === todayISO;

            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                aria-label={`Select ${formatDisplayDate(d.iso)}`}
                aria-pressed={isSelected}
                className={`min-h-[68px] sm:min-h-[82px] rounded-lg border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'border-transparent accent-bg text-white shadow-xs'
                    : isToday
                      ? 'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isSelected ? 'text-white' : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {d.dayNum}
                </span>

                <div className="space-y-0.5 font-mono text-[10px] leading-tight tabular-nums truncate w-full">
                  {d.income > 0 && (
                    <div className={isSelected ? 'text-emerald-200' : 'text-emerald-700 dark:text-emerald-400'}>
                      +{formatShortCurrency(d.income)}
                    </div>
                  )}
                  {d.expense > 0 && (
                    <div className={isSelected ? 'text-slate-100' : 'text-slate-900 dark:text-slate-200'}>
                      -{formatShortCurrency(d.expense)}
                    </div>
                  )}
                  {d.savings > 0 && (
                    <div className={isSelected ? 'text-sky-200' : 'text-sky-700 dark:text-sky-400'}>
                      S {formatShortCurrency(d.savings)}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Date Detail Panel */}
      <motion.section
        key={activeDate}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Selected day details"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 transition-colors"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {formatDisplayDate(activeDate)}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Per-day expense {formatCurrency(selectedExpenseTotal)} · Received {formatCurrency(selectedIncomeTotal)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAddForDate('expense', activeDate)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg accent-bg px-3 py-2 text-xs font-medium text-white transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAddForDate('income', activeDate)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border accent-soft px-3 py-2 text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Income</span>
          </button>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-3">
          {selectedDayTxs.length === 0 && selectedDaySavings.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No transactions or savings transfers on this date.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDayTxs.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{tx.merchant}</p>
                    <p className="text-slate-400 dark:text-slate-500">
                      {tx.category} · {accountMap.get(tx.accountId) ?? 'UPI / Bank'}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-medium tabular-nums whitespace-nowrap ${
                      tx.type === 'income'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {formatCurrency(tx.type === 'income' ? tx.amount : -tx.amount, { showSign: true })}
                  </span>
                </div>
              ))}

              {selectedDaySavings.map((tr) => (
                <div key={tr.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-sky-800 dark:text-sky-400 truncate">
                      {tr.type === 'deposit' ? 'Saved to' : 'Withdrawn from'}{' '}
                      {goalMap.get(tr.goalId) ?? 'Savings Pocket'}
                    </p>
                    <p className="text-slate-400 dark:text-slate-500">Savings transfer</p>
                  </div>
                  <span className="font-mono font-medium text-sky-700 dark:text-sky-400 tabular-nums whitespace-nowrap">
                    {tr.type === 'deposit' ? '+' : '-'}
                    {formatCurrency(tr.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
}

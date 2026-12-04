import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Account, Transaction, TransactionInput } from '../types/finance';
import {
  ALLOWANCE_SOURCES,
  computeAllowanceSummary,
  formatCurrency,
  formatDisplayDate,
  getLocalTodayISO,
} from '../utils/financeMath';

interface AllowanceViewProps {
  transactions: Transaction[];
  accounts: Account[];
  onAddAllowance: (input: TransactionInput, parsedAmount: number) => void;
  onUpdateAllowance: (id: string, input: TransactionInput, parsedAmount: number) => void;
  onDeleteAllowance: (id: string) => void;
}

export function AllowanceView({
  transactions,
  accounts,
  onAddAllowance,
  onUpdateAllowance,
  onDeleteAllowance,
}: AllowanceViewProps) {
  const todayISO = getLocalTodayISO();
  const allowance = computeAllowanceSummary(transactions, todayISO);
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO);
  const [source, setSource] = useState<string>(ALLOWANCE_SOURCES[0]);
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? 'acc-upi');
  const [daysCovered, setDaysCovered] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setAmount('');
    setDate(todayISO);
    setSource(ALLOWANCE_SOURCES[0]);
    setAccountId(accounts[0]?.id ?? 'acc-upi');
    setDaysCovered('');
    setNotes('');
    setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter an allowance amount greater than ₹0.');
      return;
    }
    if (!source.trim()) {
      setError('Enter who sent the allowance (e.g. Mom, Dad, Scholarship).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Choose a valid date.');
      return;
    }

    const parsedDays = daysCovered.trim() === '' ? undefined : Math.round(Number(daysCovered));
    if (parsedDays !== undefined && (!Number.isFinite(parsedDays) || parsedDays <= 0 || parsedDays > 365)) {
      setError('Days covered must be between 1 and 365.');
      return;
    }

    const input: TransactionInput = {
      type: 'income',
      amount: numeric,
      merchant: `Allowance from ${source.trim()}`,
      category: 'Parent Allowance',
      accountId,
      date,
      source: source.trim(),
      isAllowance: true,
      daysCovered: parsedDays,
      notes: notes.trim() || undefined,
    };

    if (editingId) {
      onUpdateAllowance(editingId, input, numeric);
    } else {
      onAddAllowance(input, numeric);
    }
    resetForm();
  };

  const startEdit = (record: Transaction) => {
    setEditingId(record.id);
    setAmount(String(record.amount));
    setDate(record.date);
    setSource(record.source || record.merchant.replace(/^Allowance from\s+/i, ''));
    setAccountId(record.accountId);
    setDaysCovered(record.daysCovered ? String(record.daysCovered) : '');
    setNotes(record.notes ?? '');
    setError('');
  };

  return (
    <div className="space-y-6">
      {/* Allowance KPI Strip */}
      <section aria-label="Allowance summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Received This Week</p>
          <p className="mt-2 font-mono text-2xl font-semibold accent-text tabular-nums">
            {formatCurrency(allowance.thisWeekTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {allowance.latestDaysCovered && allowance.latestPerDayRate
              ? `${allowance.latestDaysCovered} days · ${formatCurrency(allowance.latestPerDayRate)}/day pace`
              : `${formatDisplayDate(allowance.weekStart)} – ${formatDisplayDate(allowance.weekEnd)}`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Received This Month</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(allowance.thisMonthTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Flexible irregular transfers</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Allowance History</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(allowance.allTimeTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {allowance.records.length} {allowance.records.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Add / Edit Allowance Form */}
        <section
          aria-label={editingId ? 'Edit allowance' : 'Add allowance'}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Allowance' : 'Record Allowance'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Log any amount whenever money arrives from home.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                aria-label="Cancel editing allowance"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div>
              <label htmlFor="allowance-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount Received (₹)
              </label>
              <input
                id="allowance-amount"
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. 1500"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="allowance-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date Received
                </label>
                <input
                  id="allowance-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="allowance-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Received Into
                </label>
                <select
                  id="allowance-method"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="allowance-source" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Source (Mom, Dad, Stipend, etc.)
              </label>
              <input
                id="allowance-source"
                type="text"
                list="allowance-source-options"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. Mom"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
              />
              <datalist id="allowance-source-options">
                {ALLOWANCE_SOURCES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="allowance-days" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Days Covered (optional)
                </label>
                <input
                  id="allowance-days"
                  type="number"
                  min="1"
                  max="365"
                  value={daysCovered}
                  onChange={(e) => {
                    setDaysCovered(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g. 5"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
                {Number(amount) > 0 && Number(daysCovered) > 0 && (
                  <p className="mt-1 text-xs accent-text font-mono tabular-nums">
                    Pace: {formatCurrency(Number(amount) / Number(daysCovered))}/day
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="allowance-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes (optional)
                </label>
                <input
                  id="allowance-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. 5 days pocket money"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg accent-bg px-4 py-2.5 text-sm font-medium text-white transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingId ? 'Save Allowance Changes' : 'Add Allowance'}</span>
            </button>
          </form>
        </section>

        {/* Allowance History Table */}
        <section
          aria-label="Allowance history"
          className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Allowance History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Every record updates your available wallet balance automatically.
            </p>
          </div>

          {allowance.records.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No allowances recorded yet</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Use the form to add pocket money or parent transfers as they arrive.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Source &amp; Notes</th>
                    <th className="py-3 px-3 font-medium hidden sm:table-cell">Method</th>
                    <th className="py-3 px-3 font-medium text-right">Amount</th>
                    <th className="py-3 pl-3 pr-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {allowance.records.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(item.date)}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {item.source || item.merchant}
                          {item.daysCovered && item.daysCovered > 0 ? (
                            <span className="ml-2 font-mono text-xs font-normal accent-text tabular-nums">
                              ({item.daysCovered} days · {formatCurrency(item.amount / item.daysCovered)}/day)
                            </span>
                          ) : null}
                        </p>
                        {item.notes && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{item.notes}</p>}
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {accountMap.get(item.accountId) ?? 'UPI / Bank'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-sm font-medium accent-text tabular-nums whitespace-nowrap">
                        {formatCurrency(item.amount, { showSign: true })}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            aria-label={`Edit allowance ${item.merchant}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAllowance(item.id)}
                            aria-label={`Delete allowance ${item.merchant}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

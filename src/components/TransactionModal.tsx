import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Account, Transaction, TransactionInput, TransactionType } from '../types/finance';
import {
  INCOME_CATEGORIES,
  getLocalTodayISO,
  isDuplicateTransaction,
  validateTransactionInput,
} from '../utils/financeMath';

interface TransactionModalProps {
  isOpen: boolean;
  defaultType?: TransactionType;
  defaultDate?: string;
  editingTransaction: Transaction | null;
  existingTransactions: Transaction[];
  expenseCategories: string[];
  accounts: Account[];
  onClose: () => void;
  onSave: (input: TransactionInput, parsedAmount: number, existingId?: string) => void;
}

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function TransactionModal({
  isOpen,
  defaultType = 'expense',
  defaultDate,
  editingTransaction,
  existingTransactions,
  expenseCategories,
  accounts,
  onClose,
  onSave,
}: TransactionModalProps) {
  const shouldReduceMotion = useReducedMotion();
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>(expenseCategories[0] ?? 'Food and snacks');
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? 'acc-upi');
  const [date, setDate] = useState(getLocalTodayISO());
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof TransactionInput, string>>>({});
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setMerchant(editingTransaction.merchant);
      setCategory(editingTransaction.category);
      setAccountId(editingTransaction.accountId);
      setDate(editingTransaction.date);
      setNotes(editingTransaction.notes ?? '');
    } else {
      setType(defaultType);
      setAmount('');
      setMerchant('');
      setCategory(
        defaultType === 'expense' ? expenseCategories[0] ?? 'Food and snacks' : INCOME_CATEGORIES[0]
      );
      setAccountId(accounts[0]?.id ?? 'acc-upi');
      setDate(defaultDate || getLocalTodayISO());
      setNotes('');
    }
    setErrors({});
    setDuplicateWarning(false);
  }, [isOpen, defaultType, defaultDate, editingTransaction, expenseCategories, accounts]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const categories = type === 'expense' ? expenseCategories : [...INCOME_CATEGORIES];

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setDuplicateWarning(false);
    const nextList = nextType === 'expense' ? expenseCategories : [...INCOME_CATEGORIES];
    if (!nextList.includes(category)) {
      setCategory(nextList[0] ?? 'Other expenses');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const input: TransactionInput = {
      type,
      amount,
      merchant,
      category,
      accountId,
      date,
      notes,
      isAllowance: type === 'income' && category === 'Parent Allowance',
    };

    const result = validateTransactionInput(input);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    const isDup = isDuplicateTransaction(existingTransactions, {
      type,
      amount: result.parsedAmount,
      merchant,
      date,
      excludeId: editingTransaction?.id,
    });

    if (isDup && !duplicateWarning) {
      setDuplicateWarning(true);
      return;
    }

    onSave(input, result.parsedAmount, editingTransaction?.id);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: MODAL_EASE }}
            className="relative z-10 w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 id="tx-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingTransaction ? 'Edit Transaction' : type === 'income' ? 'Add Income' : 'Add Expense'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
              <div
                className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
                role="group"
                aria-label="Transaction type"
              >
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('expense')}
                  className={`rounded-md py-2 text-xs font-medium transition-colors ${
                    type === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('income')}
                  className={`rounded-md py-2 text-xs font-medium transition-colors ${
                    type === 'income'
                      ? 'bg-white dark:bg-slate-900 accent-text shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Income
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setDuplicateWarning(false);
                      if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                    }}
                    placeholder="0.00"
                    autoFocus
                    aria-invalid={Boolean(errors.amount)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                  {errors.amount && (
                    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {errors.amount}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setDuplicateWarning(false);
                      if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                    }}
                    aria-invalid={Boolean(errors.date)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                  {errors.date && (
                    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {errors.date}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="tx-merchant" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Merchant or Description
                </label>
                <input
                  id="tx-merchant"
                  type="text"
                  value={merchant}
                  onChange={(e) => {
                    setMerchant(e.target.value);
                    setDuplicateWarning(false);
                    if (errors.merchant) setErrors((prev) => ({ ...prev, merchant: undefined }));
                  }}
                  placeholder={type === 'expense' ? 'e.g. Campus Canteen Lunch' : 'e.g. Allowance from Mom'}
                  aria-invalid={Boolean(errors.merchant)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
                {errors.merchant && (
                  <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {errors.merchant}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    id="tx-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="tx-account" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    id="tx-account"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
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
                <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes (optional)
                </label>
                <input
                  id="tx-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional note"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              {duplicateWarning && (
                <p
                  role="alert"
                  className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
                >
                  A matching entry with this exact amount and description already exists on {date}. Click{' '}
                  <span className="font-semibold">Save Anyway</span> to record it.
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg accent-bg px-4 py-2 text-sm font-medium text-white transition-colors"
                >
                  {duplicateWarning
                    ? 'Save Anyway'
                    : editingTransaction
                      ? 'Save Changes'
                      : type === 'income'
                        ? 'Save Income'
                        : 'Save Expense'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

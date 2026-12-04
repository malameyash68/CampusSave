import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import type {
  Account,
  MoneyChallenge,
  RecurringBill,
  SavingsGoalStatus,
  SavingsSummary,
  SavingsTransfer,
  Transaction,
} from '../types/finance';
import {
  computeSavingsStreak,
  formatCurrency,
  formatDisplayDate,
  formatShortMonth,
  getLocalTodayISO,
  getWeekStartISO,
  validateSavingsGoalInput,
} from '../utils/financeMath';

interface SavingsViewProps {
  selectedMonth: string;
  availableBalance: number;
  expenseCategories: string[];
  transactions: Transaction[];
  savingsGoals: SavingsGoalStatus[];
  savingsSummary: SavingsSummary;
  savingsTransfers: SavingsTransfer[];
  challenges: MoneyChallenge[];
  recurringBills: RecurringBill[];
  accounts: Account[];
  onAddSavingsGoal: (name: string, targetAmount: number, initialDeposit: number, targetDate?: string) => void;
  onTransferSavings: (goalId: string, type: 'deposit' | 'withdraw', amount: number, date?: string, notes?: string) => void;
  onDeleteSavingsGoal: (goalId: string) => void;
  onCompleteChallenge: (challengeId: string, dateKey: string, linkedGoalId?: string) => void;
  onAddChallenge: (title: string, targetAmount: number, frequency: 'daily' | 'weekly') => void;
  onDeleteChallenge: (id: string) => void;
  onMarkBillPaid: (bill: RecurringBill, monthKey: string) => void;
  onAddRecurringBill: (name: string, amount: number, category: string, accountId: string, dueDay: number) => void;
  onDeleteRecurringBill: (id: string) => void;
}

export function SavingsView({
  selectedMonth,
  availableBalance,
  expenseCategories,
  transactions,
  savingsGoals,
  savingsSummary,
  savingsTransfers,
  challenges,
  recurringBills,
  accounts,
  onAddSavingsGoal,
  onTransferSavings,
  onDeleteSavingsGoal,
  onCompleteChallenge,
  onAddChallenge,
  onDeleteChallenge,
  onMarkBillPaid,
  onAddRecurringBill,
  onDeleteRecurringBill,
}: SavingsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const todayISO = getLocalTodayISO();
  const weekStartISO = getWeekStartISO(todayISO);

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitial, setGoalInitial] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [goalError, setGoalError] = useState('');

  const [transferInputs, setTransferInputs] = useState<Record<string, string>>({});
  const [transferErrors, setTransferErrors] = useState<Record<string, string>>({});

  const [challengeGoalId, setChallengeGoalId] = useState<string>(savingsGoals[0]?.id ?? '');
  const [challengeFeedback, setChallengeFeedback] = useState<Record<string, string>>({});
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengeAmount, setNewChallengeAmount] = useState('20');
  const [newChallengeFreq, setNewChallengeFreq] = useState<'daily' | 'weekly'>('daily');
  const [challengeFormError, setChallengeFormError] = useState('');

  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState<string>(expenseCategories[4] ?? expenseCategories[0] ?? 'Other expenses');
  const [billAccountId, setBillAccountId] = useState<string>(accounts[0]?.id ?? 'acc-upi');
  const [billDueDay, setBillDueDay] = useState('15');
  const [billError, setBillError] = useState('');

  const goalMap = new Map(savingsGoals.map((g) => [g.id, g.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  const todayExpenseTotal = transactions
    .filter((t) => t.type === 'expense' && t.date === todayISO)
    .reduce((sum, t) => sum + t.amount, 0);

  const allCompletedDailyDates = Array.from(
    new Set(challenges.filter((c) => c.frequency === 'daily').flatMap((c) => c.completedDates))
  );
  const personalStreak = computeSavingsStreak(allCompletedDailyDates, todayISO);

  const handleCreateGoal = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateSavingsGoalInput({
      name: goalName,
      targetAmount: goalTarget,
      initialDeposit: goalInitial,
    });
    if (!validation.valid) {
      setGoalError(validation.error);
      return;
    }
    setGoalError('');
    onAddSavingsGoal(goalName, validation.parsedTarget, validation.parsedInitial, goalDate || undefined);
    setGoalName('');
    setGoalTarget('');
    setGoalInitial('');
    setGoalDate('');
  };

  const handleGoalTransfer = (goal: SavingsGoalStatus, type: 'deposit' | 'withdraw') => {
    const raw = transferInputs[goal.id] ?? '';
    const numeric = Number(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setTransferErrors((prev) => ({ ...prev, [goal.id]: 'Enter an amount greater than ₹0.' }));
      return;
    }
    if (type === 'withdraw' && numeric > goal.savedAmount) {
      setTransferErrors((prev) => ({
        ...prev,
        [goal.id]: `Cannot withdraw more than ${formatCurrency(goal.savedAmount)} saved in this goal.`,
      }));
      return;
    }
    setTransferErrors((prev) => ({ ...prev, [goal.id]: '' }));
    onTransferSavings(goal.id, type, numeric, todayISO);
    setTransferInputs((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const handleCompleteChallenge = (challenge: MoneyChallenge) => {
    const key = challenge.frequency === 'weekly' ? weekStartISO : todayISO;
    if (challenge.completedDates.includes(key)) return;

    if (challenge.kind === 'no_spend' && todayExpenseTotal > 0) {
      setChallengeFeedback((prev) => ({
        ...prev,
        [challenge.id]: `You had ${formatCurrency(todayExpenseTotal)} in expenses today — no stress, every balanced day counts.`,
      }));
      return;
    }

    const activeGoalId = challengeGoalId || savingsGoals[0]?.id;
    if (challenge.targetAmount > 0 && !activeGoalId) {
      setChallengeFeedback((prev) => ({
        ...prev,
        [challenge.id]: 'Create a savings goal first to store challenge savings.',
      }));
      return;
    }

    setChallengeFeedback((prev) => ({ ...prev, [challenge.id]: '' }));
    onCompleteChallenge(challenge.id, key, activeGoalId);
  };

  const handleCreateChallenge = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(newChallengeAmount);
    if (!newChallengeTitle.trim()) {
      setChallengeFormError('Enter a challenge title.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric < 0) {
      setChallengeFormError('Target amount cannot be negative.');
      return;
    }
    setChallengeFormError('');
    onAddChallenge(newChallengeTitle, numeric, newChallengeFreq);
    setNewChallengeTitle('');
  };

  const handleCreateBill = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(billAmount);
    const day = Number(billDueDay);
    if (!billName.trim()) {
      setBillError('Enter a bill name.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setBillError('Enter a positive bill amount.');
      return;
    }
    if (!Number.isFinite(day) || day < 1 || day > 31) {
      setBillError('Due day must be between 1 and 31.');
      return;
    }
    setBillError('');
    onAddRecurringBill(billName, numeric, billCategory, billAccountId, day);
    setBillName('');
    setBillAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Savings Pocket Summary Strip */}
      <section aria-label="Savings pocket summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saved in Pocket</p>
          <p className="mt-2 font-mono text-2xl font-semibold accent-text tabular-nums">
            {formatCurrency(savingsSummary.totalSaved)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {savingsSummary.overallPercent.toFixed(1)}% of {formatCurrency(savingsSummary.totalTarget)} goal target
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Available Wallet Balance</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              availableBalance >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {formatCurrency(availableBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Ready to transfer into goals</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Personal Savings Streak</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums flex items-center gap-2">
            <span>
              {personalStreak} {personalStreak === 1 ? 'day' : 'days'}
            </span>
            <Flame className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {allCompletedDailyDates.length} total challenge days completed
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left: Smart Savings Pocket */}
        <div className="space-y-5">
          <section
            aria-label="Create savings goal"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              New Savings Goal
            </h2>
            <form onSubmit={handleCreateGoal} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="goal-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Goal Name
                </label>
                <input
                  id="goal-name"
                  type="text"
                  value={goalName}
                  onChange={(e) => {
                    setGoalName(e.target.value);
                    if (goalError) setGoalError('');
                  }}
                  placeholder="e.g. New laptop, College expenses, Emergency fund"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="goal-target" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Amount (₹)
                </label>
                <input
                  id="goal-target"
                  type="number"
                  step="1"
                  min="1"
                  value={goalTarget}
                  onChange={(e) => {
                    setGoalTarget(e.target.value);
                    if (goalError) setGoalError('');
                  }}
                  placeholder="25000"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="goal-initial" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Initial Deposit (₹, optional)
                </label>
                <input
                  id="goal-initial"
                  type="number"
                  step="1"
                  min="0"
                  value={goalInitial}
                  onChange={(e) => setGoalInitial(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="goal-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Deadline (optional)
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg accent-bg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Create Goal</span>
                </button>
              </div>
            </form>
            {goalError && (
              <p role="alert" className="mt-2.5 text-xs text-red-700 dark:text-red-400">
                {goalError}
              </p>
            )}
          </section>

          <section
            aria-label="Savings goals list"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 transition-colors"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Smart Savings Pocket
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Save even ₹10 or ₹20 anytime, or withdraw back to your wallet without affecting expenses.
              </p>
            </div>

            {savingsGoals.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No savings goals yet</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a target above to start saving toward your goals.
                </p>
              </div>
            ) : (
              savingsGoals.map((goal) => (
                <div key={goal.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-baseline gap-2.5">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{goal.name}</h3>
                        <span
                          className={`text-xs font-medium ${
                            goal.completed
                              ? 'accent-text'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {goal.completed ? 'Goal reached' : `${goal.percentComplete.toFixed(0)}% complete`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatCurrency(goal.savedAmount)} saved of {formatCurrency(goal.targetAmount)}
                        {goal.targetDate ? ` · Due ${formatDisplayDate(goal.targetDate)}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteSavingsGoal(goal.id)}
                      aria-label={`Delete ${goal.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full accent-bar"
                      style={{ width: `${goal.percentComplete}%`, transformOrigin: 'left center' }}
                      initial={shouldReduceMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      {[10, 20, 50, 100].map((preset) => (
                        <motion.button
                          key={preset}
                          type="button"
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                          onClick={() => onTransferSavings(goal.id, 'deposit', preset, todayISO)}
                          aria-label={`Add ₹${preset} to ${goal.name}`}
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-mono text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors tabular-nums"
                        >
                          +₹{preset}
                        </motion.button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`transfer-${goal.id}`} className="sr-only">
                        Transfer amount for {goal.name}
                      </label>
                      <input
                        id={`transfer-${goal.id}`}
                        type="number"
                        step="1"
                        min="1"
                        value={transferInputs[goal.id] ?? ''}
                        onChange={(e) => {
                          setTransferInputs((prev) => ({ ...prev, [goal.id]: e.target.value }));
                          if (transferErrors[goal.id]) {
                            setTransferErrors((prev) => ({ ...prev, [goal.id]: '' }));
                          }
                        }}
                        placeholder="₹ Amount"
                        className="w-24 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleGoalTransfer(goal, 'deposit')}
                        aria-label={`Deposit to ${goal.name}`}
                        className="rounded-md accent-bg px-2.5 py-1 text-xs font-medium text-white transition-colors whitespace-nowrap"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGoalTransfer(goal, 'withdraw')}
                        disabled={goal.savedAmount <= 0}
                        aria-label={`Withdraw from ${goal.name}`}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        Withdraw
                      </button>
                    </div>
                  </div>
                  {transferErrors[goal.id] && (
                    <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                      {transferErrors[goal.id]}
                    </p>
                  )}
                </div>
              ))
            )}
          </section>

          {/* Savings Transfer History */}
          <section
            aria-label="Savings history"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Savings History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Recent deposits and withdrawals</p>
            </div>

            {savingsTransfers.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No savings transfers recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {savingsTransfers.slice(0, 8).map((tr) => (
                  <div key={tr.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {tr.type === 'deposit' ? 'Saved to' : 'Withdrawn from'}{' '}
                        {goalMap.get(tr.goalId) ?? 'Savings Goal'}
                      </p>
                      <p className="text-slate-400 dark:text-slate-500 mt-0.5">
                        {formatDisplayDate(tr.date)}
                        {tr.notes ? ` · ${tr.notes}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                        tr.type === 'deposit'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {tr.type === 'deposit' ? '+' : '-'}
                      {formatCurrency(tr.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Student Money Challenges + Recurring Student Bills */}
        <div className="space-y-5">
          <section
            aria-label="Student money challenges"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 transition-colors"
          >
            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Student Money Challenges
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Build daily saving habits and deposit straight into a goal.
                  </p>
                </div>

                {savingsGoals.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="challenge-goal-select" className="text-xs text-slate-500 dark:text-slate-400">
                      Save into
                    </label>
                    <select
                      id="challenge-goal-select"
                      value={challengeGoalId || savingsGoals[0]?.id}
                      onChange={(e) => setChallengeGoalId(e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                    >
                      {savingsGoals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {challenges.map((chl) => {
              const key = chl.frequency === 'weekly' ? weekStartISO : todayISO;
              const doneToday = chl.completedDates.includes(key);
              const feedback = challengeFeedback[chl.id];

              return (
                <div key={chl.id} className="p-4 sm:px-5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{chl.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {chl.frequency === 'weekly' ? 'Weekly' : 'Daily'} ·{' '}
                        {chl.targetAmount > 0 ? `Save ${formatCurrency(chl.targetAmount)}` : 'Zero-spend target'} ·{' '}
                        {chl.completedDates.length} {chl.completedDates.length === 1 ? 'completion' : 'completions'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {doneToday ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium accent-text px-2 py-1">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCompleteChallenge(chl)}
                          aria-label={`Complete ${chl.title}`}
                          className="rounded-lg accent-bg px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
                        >
                          {chl.targetAmount > 0 ? `Save ₹${chl.targetAmount}` : 'Check No-Spend'}
                        </button>
                      )}

                      {chl.kind === 'custom' && (
                        <button
                          type="button"
                          onClick={() => onDeleteChallenge(chl.id)}
                          aria-label={`Delete ${chl.title}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {feedback && (
                    <p role="alert" className="text-xs text-amber-700 dark:text-amber-400">
                      {feedback}
                    </p>
                  )}
                </div>
              );
            })}

            <form onSubmit={handleCreateChallenge} className="p-5 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Create Custom Challenge</p>
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="flex-1 min-w-[160px]">
                  <label htmlFor="custom-chl-title" className="sr-only">
                    Challenge title
                  </label>
                  <input
                    id="custom-chl-title"
                    type="text"
                    value={newChallengeTitle}
                    onChange={(e) => {
                      setNewChallengeTitle(e.target.value);
                      if (challengeFormError) setChallengeFormError('');
                    }}
                    placeholder="e.g. Skip delivery food & save ₹50"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="w-24">
                  <label htmlFor="custom-chl-amount" className="sr-only">
                    Challenge target rupees
                  </label>
                  <input
                    id="custom-chl-amount"
                    type="number"
                    min="0"
                    step="1"
                    value={newChallengeAmount}
                    onChange={(e) => setNewChallengeAmount(e.target.value)}
                    placeholder="₹50"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Challenge frequency"
                  value={newChallengeFreq}
                  onChange={(e) => setNewChallengeFreq(e.target.value as 'daily' | 'weekly')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-slate-900 dark:focus:border-emerald-500 focus:outline-none"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  Add Challenge
                </button>
              </div>
              {challengeFormError && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                  {challengeFormError}
                </p>
              )}
            </form>
          </section>

          {/* Recurring Student Bills */}
          <section
            aria-label="Recurring monthly bills"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 transition-colors"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Recurring Bills ({formatShortMonth(selectedMonth)})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track mobile recharge, subscriptions, and hostel/transit passes.
              </p>
            </div>

            {recurringBills.map((bill) => {
              const isPaid = bill.lastPaidMonth === selectedMonth;
              const methodName = accountMap.get(bill.accountId) ?? 'UPI / Bank';

              return (
                <div key={bill.id} className="p-4 sm:px-5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{bill.name}</h3>
                      <span
                        className={`text-xs font-medium whitespace-nowrap ${
                          isPaid
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isPaid ? 'Paid' : `Due day ${bill.dueDay}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {bill.category} · {methodName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatCurrency(bill.amount)}
                    </span>
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 px-2 py-1">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Logged</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkBillPaid(bill, selectedMonth)}
                        aria-label={`Log payment for ${bill.name}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                      >
                        Log Payment
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteRecurringBill(bill.id)}
                      aria-label={`Delete ${bill.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <form onSubmit={handleCreateBill} className="p-5 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Add Recurring Bill</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  aria-label="Bill name"
                  value={billName}
                  onChange={(e) => {
                    setBillName(e.target.value);
                    if (billError) setBillError('');
                  }}
                  placeholder="Bill name (e.g. Wi-Fi)"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    aria-label="Bill amount in rupees"
                    min="1"
                    step="0.01"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="₹ Amount"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="number"
                    aria-label="Due day of month"
                    min="1"
                    max="31"
                    value={billDueDay}
                    onChange={(e) => setBillDueDay(e.target.value)}
                    className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <select
                  aria-label="Bill category"
                  value={billCategory}
                  onChange={(e) => setBillCategory(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  {expenseCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    aria-label="Bill payment method"
                    value={billAccountId}
                    onChange={(e) => setBillAccountId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg accent-bg px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors"
                  >
                    Add Bill
                  </button>
                </div>
              </div>
              {billError && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                  {billError}
                </p>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

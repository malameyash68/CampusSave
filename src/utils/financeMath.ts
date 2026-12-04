import type {
  Account,
  BudgetHealth,
  BudgetStatus,
  CategoryBreakdownItem,
  CategoryBudget,
  DailySeriesPoint,
  FinancialInsight,
  FinanceState,
  MonthlySummary,
  PeriodComparisonPoint,
  SavingsGoal,
  SavingsGoalStatus,
  SavingsGrowthPoint,
  SavingsSummary,
  SavingsTransfer,
  Transaction,
  TransactionFilter,
  TransactionInput,
  WalletSummary,
  WeeklyBudget,
  WeeklyBudgetStatus,
} from '../types/finance';

export const DEFAULT_STUDENT_EXPENSE_CATEGORIES = [
  'Food and snacks',
  'Transportation',
  'College expenses',
  'Stationery and books',
  'Mobile recharge',
  'Shopping',
  'Entertainment',
  'Subscriptions',
  'Personal expenses',
  'Other expenses',
] as const;

export const INCOME_CATEGORIES = [
  'Parent Allowance',
  'Scholarship & Stipend',
  'Part-time & Freelance',
  'Refunds & Cashback',
  'Other Income',
] as const;

export const ALLOWANCE_SOURCES = [
  'Mom',
  'Dad',
  'Parents',
  'Family',
  'Scholarship',
  'Hostel Stipend',
] as const;

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, options?: { showSign?: boolean }): string {
  const rounded = roundMoney(amount);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rounded));

  if (options?.showSign) {
    if (rounded > 0) return `+${absFormatted}`;
    if (rounded < 0) return `-${absFormatted}`;
    return absFormatted;
  }

  return rounded < 0 ? `-${absFormatted}` : absFormatted;
}

export function formatShortCurrency(amount: number): string {
  const rounded = roundMoney(amount);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-${absFormatted}` : absFormatted;
}

export function formatShortMonth(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(date);
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function shiftMonth(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftDateISO(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d + deltaDays);
  return getLocalTodayISO(date);
}

export function getDaysInMonth(monthKey: string): number {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  return new Date(year, month, 0).getDate();
}

export function getLocalTodayISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Returns the Monday (YYYY-MM-DD) of the week containing isoDate. */
export function getWeekStartISO(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return getLocalTodayISO(date);
}

export function getWeekEndISO(weekStartISO: string): string {
  return shiftDateISO(weekStartISO, 6);
}

export function validateTransactionInput(
  input: TransactionInput
): { valid: true; parsedAmount: number } | { valid: false; errors: Partial<Record<keyof TransactionInput, string>> } {
  const errors: Partial<Record<keyof TransactionInput, string>> = {};
  const numericAmount = typeof input.amount === 'number' ? input.amount : Number(String(input.amount).trim());

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    errors.amount = 'Enter a positive amount greater than ₹0.00.';
  } else if (numericAmount > 10_000_000) {
    errors.amount = 'Amount cannot exceed ₹1,00,00,000.00.';
  }

  const trimmedMerchant = input.merchant.trim();
  if (!trimmedMerchant) {
    errors.merchant = 'Enter a description or merchant.';
  } else if (trimmedMerchant.length > 80) {
    errors.merchant = 'Description must be 80 characters or fewer.';
  }

  if (!input.category.trim()) {
    errors.category = 'Select a category.';
  }

  if (!input.accountId.trim()) {
    errors.accountId = 'Select a payment method.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = 'Choose a valid date.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, parsedAmount: roundMoney(numericAmount) };
}

export function isDuplicateTransaction(
  existing: Transaction[],
  candidate: { type: 'expense' | 'income'; amount: number; merchant: string; date: string; excludeId?: string }
): boolean {
  const normalizedMerchant = candidate.merchant.trim().toLowerCase();
  const roundedAmount = roundMoney(candidate.amount);
  return existing.some(
    (tx) =>
      tx.id !== candidate.excludeId &&
      tx.type === candidate.type &&
      tx.date === candidate.date &&
      roundMoney(tx.amount) === roundedAmount &&
      tx.merchant.trim().toLowerCase() === normalizedMerchant
  );
}

export function validateSavingsGoalInput(input: {
  name: string;
  targetAmount: string | number;
  initialDeposit?: string | number;
}): { valid: true; parsedTarget: number; parsedInitial: number } | { valid: false; error: string } {
  const name = input.name.trim();
  if (!name) {
    return { valid: false, error: 'Enter a name for your savings goal.' };
  }
  const target = Number(input.targetAmount);
  if (!Number.isFinite(target) || target <= 0) {
    return { valid: false, error: 'Target amount must be greater than ₹0.' };
  }
  const initial =
    input.initialDeposit === undefined || input.initialDeposit === '' ? 0 : Number(input.initialDeposit);
  if (!Number.isFinite(initial) || initial < 0) {
    return { valid: false, error: 'Initial deposit cannot be negative.' };
  }
  return { valid: true, parsedTarget: roundMoney(target), parsedInitial: roundMoney(initial) };
}

/**
 * Available Balance = Total Income - Total Expenses - Net Savings Transfers
 * Savings transfers are tracked separately from expenses so they are never double-counted.
 */
export function computeWalletSummary(
  transactions: Transaction[],
  savingsTransfers: SavingsTransfer[]
): WalletSummary {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome = roundMoney(totalIncome + tx.amount);
    } else {
      totalExpenses = roundMoney(totalExpenses + tx.amount);
    }
  }

  let totalSavingsTransfers = 0;
  for (const transfer of savingsTransfers) {
    if (transfer.type === 'deposit') {
      totalSavingsTransfers = roundMoney(totalSavingsTransfers + transfer.amount);
    } else {
      totalSavingsTransfers = roundMoney(totalSavingsTransfers - transfer.amount);
    }
  }

  const availableBalance = roundMoney(totalIncome - totalExpenses - totalSavingsTransfers);

  return {
    totalIncome,
    totalExpenses,
    totalSavingsTransfers,
    availableBalance,
  };
}

export function computeSavingsGoalStatuses(
  goals: SavingsGoal[],
  transfers: SavingsTransfer[]
): {
  items: SavingsGoalStatus[];
  summary: SavingsSummary;
} {
  const savedByGoal = new Map<string, number>();
  for (const t of transfers) {
    const prev = savedByGoal.get(t.goalId) ?? 0;
    const next = t.type === 'deposit' ? prev + t.amount : prev - t.amount;
    savedByGoal.set(t.goalId, roundMoney(Math.max(0, next)));
  }

  let totalSaved = 0;
  let totalTarget = 0;
  let completedCount = 0;

  const items: SavingsGoalStatus[] = goals.map((goal) => {
    const savedAmount = savedByGoal.get(goal.id) ?? 0;
    const remainingAmount = roundMoney(Math.max(0, goal.targetAmount - savedAmount));
    const percentComplete =
      goal.targetAmount > 0 ? roundMoney(Math.min(100, (savedAmount / goal.targetAmount) * 100)) : 0;
    const completed = savedAmount >= goal.targetAmount && goal.targetAmount > 0;

    totalSaved = roundMoney(totalSaved + savedAmount);
    totalTarget = roundMoney(totalTarget + goal.targetAmount);
    if (completed) completedCount += 1;

    return {
      ...goal,
      savedAmount,
      remainingAmount,
      percentComplete,
      completed,
    };
  });

  const overallPercent = totalTarget > 0 ? roundMoney(Math.min(100, (totalSaved / totalTarget) * 100)) : 0;

  return {
    items,
    summary: {
      totalSaved,
      totalTarget,
      overallPercent,
      completedCount,
    },
  };
}

export function computeAllowanceSummary(transactions: Transaction[], todayISO: string) {
  const weekStart = getWeekStartISO(todayISO);
  const weekEnd = getWeekEndISO(weekStart);
  const monthKey = todayISO.slice(0, 7);

  const allowanceRecords = transactions
    .filter((tx) => tx.type === 'income' && (tx.isAllowance || tx.category === 'Parent Allowance'))
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt)));

  let thisWeekTotal = 0;
  let thisMonthTotal = 0;
  let allTimeTotal = 0;

  for (const item of allowanceRecords) {
    allTimeTotal = roundMoney(allTimeTotal + item.amount);
    if (item.date >= weekStart && item.date <= weekEnd) {
      thisWeekTotal = roundMoney(thisWeekTotal + item.amount);
    }
    if (item.date.startsWith(monthKey)) {
      thisMonthTotal = roundMoney(thisMonthTotal + item.amount);
    }
  }

  const latestWithDays = allowanceRecords.find((r) => r.daysCovered && r.daysCovered > 0);
  const latestDaysCovered = latestWithDays?.daysCovered ?? null;
  const latestPerDayRate =
    latestWithDays && latestWithDays.daysCovered
      ? roundMoney(latestWithDays.amount / latestWithDays.daysCovered)
      : null;

  return {
    records: allowanceRecords,
    thisWeekTotal,
    thisMonthTotal,
    allTimeTotal,
    weekStart,
    weekEnd,
    latestDaysCovered,
    latestPerDayRate,
  };
}

export function computeWeeklyBudgetStatus(
  weeklyBudgets: WeeklyBudget[],
  transactions: Transaction[],
  weekStart: string
): WeeklyBudgetStatus {
  const weekEnd = getWeekEndISO(weekStart);
  const currentConfig = weeklyBudgets.find((w) => w.weekStart === weekStart);
  const prevWeekStart = shiftDateISO(weekStart, -7);
  const prevWeekEnd = getWeekEndISO(prevWeekStart);
  const prevConfig = weeklyBudgets.find((w) => w.weekStart === prevWeekStart);

  const sumExpensesInRange = (start: string, end: string) => {
    let total = 0;
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date >= start && tx.date <= end) {
        total = roundMoney(total + tx.amount);
      }
    }
    return total;
  };

  let carriedForward = 0;
  if (currentConfig?.carryForward && prevConfig) {
    const prevSpent = sumExpensesInRange(prevWeekStart, prevWeekEnd);
    carriedForward = roundMoney(Math.max(0, prevConfig.baseAmount - prevSpent));
  }

  const baseAmount = currentConfig?.baseAmount ?? 0;
  const effectiveBudget = roundMoney(baseAmount + carriedForward);
  const spent = sumExpensesInRange(weekStart, weekEnd);
  const remaining = roundMoney(effectiveBudget - spent);
  const percentUsed = effectiveBudget > 0 ? roundMoney((spent / effectiveBudget) * 100) : 0;

  let health: BudgetHealth = 'nominal';
  if (effectiveBudget > 0 && percentUsed > 100) {
    health = 'exceeded';
  } else if (effectiveBudget > 0 && percentUsed >= 80) {
    health = 'warning';
  }

  return {
    weekStart,
    weekEnd,
    baseAmount,
    carriedForward,
    effectiveBudget,
    spent,
    remaining,
    percentUsed,
    carryForwardEnabled: currentConfig?.carryForward ?? true,
    hasExplicitBudget: Boolean(currentConfig),
    health,
  };
}

export function computeMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
  todayISO: string
): MonthlySummary {
  const monthTxs = transactions.filter((t) => t.date.startsWith(monthKey));

  let income = 0;
  let expenses = 0;
  let todaySpend = 0;

  for (const tx of monthTxs) {
    if (tx.type === 'income') {
      income = roundMoney(income + tx.amount);
    } else {
      expenses = roundMoney(expenses + tx.amount);
      if (tx.date === todayISO) {
        todaySpend = roundMoney(todaySpend + tx.amount);
      }
    }
  }

  const netCashflow = roundMoney(income - expenses);
  const savingsRate = income > 0 ? roundMoney(Math.max(-100, ((income - expenses) / income) * 100)) : 0;

  const currentMonth = todayISO.slice(0, 7);
  const elapsedDays =
    monthKey === currentMonth ? Math.max(1, Number(todayISO.slice(8, 10))) : getDaysInMonth(monthKey);
  const dailyAverageSpend = roundMoney(expenses / elapsedDays);

  return {
    month: monthKey,
    income,
    expenses,
    netCashflow,
    savingsRate,
    dailyAverageSpend,
    todaySpend,
    transactionCount: monthTxs.length,
  };
}

export function computeDailySpendingSeries(
  transactions: Transaction[],
  savingsTransfers: SavingsTransfer[],
  monthKey: string
): DailySeriesPoint[] {
  const totalDays = getDaysInMonth(monthKey);
  const byDate = new Map<string, { expense: number; income: number; savings: number }>();

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    const entry = byDate.get(tx.date) ?? { expense: 0, income: 0, savings: 0 };
    if (tx.type === 'expense') {
      entry.expense = roundMoney(entry.expense + tx.amount);
    } else {
      entry.income = roundMoney(entry.income + tx.amount);
    }
    byDate.set(tx.date, entry);
  }

  for (const tr of savingsTransfers) {
    if (!tr.date.startsWith(monthKey) || tr.type !== 'deposit') continue;
    const entry = byDate.get(tr.date) ?? { expense: 0, income: 0, savings: 0 };
    entry.savings = roundMoney(entry.savings + tr.amount);
    byDate.set(tr.date, entry);
  }

  const series: DailySeriesPoint[] = [];
  for (let day = 1; day <= totalDays; day++) {
    const dayStr = String(day).padStart(2, '0');
    const date = `${monthKey}-${dayStr}`;
    const entry = byDate.get(date) ?? { expense: 0, income: 0, savings: 0 };
    series.push({
      date,
      dayLabel: String(day),
      expense: entry.expense,
      income: entry.income,
      savings: entry.savings,
    });
  }

  return series;
}

export function computeWeeklyComparisonSeries(
  transactions: Transaction[],
  todayISO: string,
  weeksCount: number = 6
): PeriodComparisonPoint[] {
  const currentWeekStart = getWeekStartISO(todayISO);
  const points: PeriodComparisonPoint[] = [];

  for (let i = weeksCount - 1; i >= 0; i--) {
    const start = shiftDateISO(currentWeekStart, -7 * i);
    const end = getWeekEndISO(start);
    let expenses = 0;
    let income = 0;
    for (const tx of transactions) {
      if (tx.date >= start && tx.date <= end) {
        if (tx.type === 'expense') expenses = roundMoney(expenses + tx.amount);
        else income = roundMoney(income + tx.amount);
      }
    }
    const label = `${start.slice(5, 7)}/${start.slice(8, 10)}`;
    points.push({ label, expenses, income });
  }
  return points;
}

export function computeMonthlyComparisonSeries(
  transactions: Transaction[],
  selectedMonth: string,
  monthsCount: number = 6
): PeriodComparisonPoint[] {
  const points: PeriodComparisonPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const mKey = shiftMonth(selectedMonth, -i);
    let expenses = 0;
    let income = 0;
    for (const tx of transactions) {
      if (tx.date.startsWith(mKey)) {
        if (tx.type === 'expense') expenses = roundMoney(expenses + tx.amount);
        else income = roundMoney(income + tx.amount);
      }
    }
    points.push({ label: formatShortMonth(mKey).split(' ')[0], expenses, income });
  }
  return points;
}

export function computeSavingsGrowthSeries(transfers: SavingsTransfer[]): SavingsGrowthPoint[] {
  if (transfers.length === 0) return [];
  const sorted = transfers
    .slice()
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt.localeCompare(b.createdAt)));

  const byDate = new Map<string, number>();
  let running = 0;
  for (const t of sorted) {
    running = roundMoney(Math.max(0, t.type === 'deposit' ? running + t.amount : running - t.amount));
    byDate.set(t.date, running);
  }

  return Array.from(byDate.entries()).map(([date, cumulativeSaved]) => ({
    date,
    cumulativeSaved,
  }));
}

export function computeCategoryBreakdown(transactions: Transaction[], monthKey: string): CategoryBreakdownItem[] {
  const totals = new Map<string, { spent: number; count: number }>();
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(monthKey)) continue;
    totalExpenses = roundMoney(totalExpenses + tx.amount);
    const prev = totals.get(tx.category) ?? { spent: 0, count: 0 };
    totals.set(tx.category, {
      spent: roundMoney(prev.spent + tx.amount),
      count: prev.count + 1,
    });
  }

  return Array.from(totals.entries())
    .map(([category, info]) => ({
      category,
      spent: info.spent,
      sharePercent: totalExpenses > 0 ? roundMoney((info.spent / totalExpenses) * 100) : 0,
      transactionCount: info.count,
    }))
    .sort((a, b) => b.spent - a.spent);
}

export function computeBudgetStatuses(
  budgets: CategoryBudget[],
  transactions: Transaction[],
  monthKey: string
): BudgetStatus[] {
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(monthKey)) continue;
    spentByCategory.set(tx.category, roundMoney((spentByCategory.get(tx.category) ?? 0) + tx.amount));
  }

  return budgets
    .map((budget) => {
      const spent = spentByCategory.get(budget.category) ?? 0;
      const remaining = roundMoney(budget.monthlyLimit - spent);
      const percentUsed = budget.monthlyLimit > 0 ? roundMoney((spent / budget.monthlyLimit) * 100) : 0;

      let health: BudgetHealth = 'nominal';
      if (percentUsed > 100) {
        health = 'exceeded';
      } else if (percentUsed >= 80) {
        health = 'warning';
      }

      return {
        id: budget.id,
        category: budget.category,
        monthlyLimit: budget.monthlyLimit,
        spent,
        remaining,
        percentUsed,
        health,
      };
    })
    .sort((a, b) => b.percentUsed - a.percentUsed);
}

export function computeSavingsStreak(completedDates: string[], todayISO: string): number {
  if (completedDates.length === 0) return 0;
  const uniqueSet = new Set(completedDates);
  let streak = 0;
  let cursor = uniqueSet.has(todayISO) ? todayISO : shiftDateISO(todayISO, -1);

  while (uniqueSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateISO(cursor, -1);
  }
  return streak;
}

export function generateFinancialInsights(
  state: FinanceState,
  monthKey: string,
  todayISO: string
): FinancialInsight[] {
  const insights: FinancialInsight[] = [];
  const wallet = computeWalletSummary(state.transactions, state.savingsTransfers);
  const categoryBreakdown = computeCategoryBreakdown(state.transactions, monthKey);

  // 1. Highest spending category in selected month
  if (categoryBreakdown.length > 0) {
    const top = categoryBreakdown[0];
    insights.push({
      id: 'ins-top-cat',
      tone: 'neutral',
      title: `${top.category} is your highest spending category`,
      detail: `You spent ${formatCurrency(top.spent)} (${top.sharePercent.toFixed(0)}% of expenses) across ${top.transactionCount} ${
        top.transactionCount === 1 ? 'entry' : 'entries'
      } in ${formatShortMonth(monthKey)}.`,
    });
  }

  // 2. Week-over-week comparison for top current-week category
  const thisWeekStart = getWeekStartISO(todayISO);
  const thisWeekEnd = getWeekEndISO(thisWeekStart);
  const lastWeekStart = shiftDateISO(thisWeekStart, -7);
  const lastWeekEnd = getWeekEndISO(lastWeekStart);

  const thisWeekByCat = new Map<string, number>();
  const lastWeekByCat = new Map<string, number>();

  for (const tx of state.transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date >= thisWeekStart && tx.date <= thisWeekEnd) {
      thisWeekByCat.set(tx.category, roundMoney((thisWeekByCat.get(tx.category) ?? 0) + tx.amount));
    } else if (tx.date >= lastWeekStart && tx.date <= lastWeekEnd) {
      lastWeekByCat.set(tx.category, roundMoney((lastWeekByCat.get(tx.category) ?? 0) + tx.amount));
    }
  }

  let bestDeltaCat: string | null = null;
  let bestDeltaAbs = 0;
  let bestDeltaSigned = 0;
  const allCats = new Set([...thisWeekByCat.keys(), ...lastWeekByCat.keys()]);
  for (const cat of allCats) {
    const cur = thisWeekByCat.get(cat) ?? 0;
    const prev = lastWeekByCat.get(cat) ?? 0;
    const diff = roundMoney(cur - prev);
    if (prev > 0 && Math.abs(diff) > bestDeltaAbs) {
      bestDeltaAbs = Math.abs(diff);
      bestDeltaSigned = diff;
      bestDeltaCat = cat;
    }
  }

  if (bestDeltaCat && bestDeltaAbs > 0) {
    insights.push({
      id: 'ins-wow',
      tone: bestDeltaSigned > 0 ? 'neutral' : 'positive',
      title:
        bestDeltaSigned > 0
          ? `${bestDeltaCat} spending shifted up vs. last week`
          : `${bestDeltaCat} spending dipped vs. last week`,
      detail:
        bestDeltaSigned > 0
          ? `Up by ${formatCurrency(bestDeltaSigned)} compared to last week.`
          : `Down by ${formatCurrency(Math.abs(bestDeltaSigned))} compared to last week — extra room in your wallet.`,
    });
  }

  // 3. Month-over-month savings comparison
  const prevMonthKey = shiftMonth(monthKey, -1);
  let thisMonthSaved = 0;
  let prevMonthSaved = 0;
  for (const tr of state.savingsTransfers) {
    const delta = tr.type === 'deposit' ? tr.amount : -tr.amount;
    if (tr.date.startsWith(monthKey)) thisMonthSaved = roundMoney(thisMonthSaved + delta);
    if (tr.date.startsWith(prevMonthKey)) prevMonthSaved = roundMoney(prevMonthSaved + delta);
  }
  if (thisMonthSaved !== prevMonthSaved && (thisMonthSaved > 0 || prevMonthSaved > 0)) {
    const diff = roundMoney(thisMonthSaved - prevMonthSaved);
    if (diff > 0) {
      insights.push({
        id: 'ins-savings-mom',
        tone: 'positive',
        title: `You saved more money in ${formatShortMonth(monthKey)}`,
        detail: `Net savings transfers are ${formatCurrency(thisMonthSaved)}, up ${formatCurrency(diff)} from ${formatShortMonth(prevMonthKey)}.`,
      });
    } else if (diff < 0) {
      insights.push({
        id: 'ins-savings-mom',
        tone: 'neutral',
        title: `Savings pace in ${formatShortMonth(monthKey)}`,
        detail: `You put aside ${formatCurrency(thisMonthSaved)} so far this month (${formatCurrency(prevMonthSaved)} in ${formatShortMonth(prevMonthKey)}). Even small transfers add up.`,
      });
    }
  }

  // 4. Wallet surplus recommendation toward active goal
  const { items: goalStatuses } = computeSavingsGoalStatuses(state.savingsGoals, state.savingsTransfers);
  const openGoal = goalStatuses.find((g) => !g.completed);
  if (wallet.availableBalance >= 100 && openGoal) {
    insights.push({
      id: 'ins-surplus-goal',
      tone: 'positive',
      title: `Available balance ready for ${openGoal.name}`,
      detail: `You have ${formatCurrency(wallet.availableBalance)} available in your wallet — you can comfortably put ₹20 or ₹100 toward ${openGoal.name}.`,
    });
  }

  // 5. Supportive budget pacing note if a category is near or above target
  const budgets = computeBudgetStatuses(state.budgets, state.transactions, monthKey);
  const alertBudget = budgets.find((b) => b.health === 'exceeded' || b.health === 'warning');
  if (alertBudget) {
    insights.push({
      id: 'ins-budget-alert',
      tone: 'warning',
      title:
        alertBudget.health === 'exceeded'
          ? `${alertBudget.category} moved above your monthly target`
          : `${alertBudget.category} is close to your monthly target`,
      detail: `${formatCurrency(alertBudget.spent)} spent out of ${formatCurrency(alertBudget.monthlyLimit)} (${alertBudget.percentUsed.toFixed(0)}%). Adjust your target anytime if your week changed.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'ins-empty',
      tone: 'neutral',
      title: 'Log daily expenses and allowances',
      detail: 'Add a few transactions or savings deposits to see personalized spending trends and comparisons.',
    });
  }

  return insights.slice(0, 4);
}

export function filterTransactions(transactions: Transaction[], filter: TransactionFilter): Transaction[] {
  const q = filter.search.trim().toLowerCase();

  return transactions
    .filter((tx) => {
      if (filter.month !== 'all' && !tx.date.startsWith(filter.month)) return false;
      if (filter.type !== 'all' && tx.type !== filter.type) return false;
      if (filter.category !== 'all' && tx.category !== filter.category) return false;
      if (filter.accountId !== 'all' && tx.accountId !== filter.accountId) return false;
      if (q) {
        const haystack = `${tx.merchant} ${tx.category} ${tx.source ?? ''} ${tx.notes ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function transactionsToCsv(transactions: Transaction[], accounts: Account[]): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const header = ['Date', 'Type', 'Merchant', 'Category', 'Payment Method', 'Amount (INR)', 'Notes'].join(',');
  const rows = transactions.map((tx) => {
    const signedAmount = tx.type === 'expense' ? (-tx.amount).toFixed(2) : tx.amount.toFixed(2);
    return [
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.type),
      escapeCsvCell(tx.merchant),
      escapeCsvCell(tx.category),
      escapeCsvCell(accountMap.get(tx.accountId) ?? tx.accountId),
      signedAmount,
      escapeCsvCell(tx.notes ?? ''),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export interface DayExpenseRollup {
  date: string;
  expenseTotal: number;
  incomeTotal: number;
  expenseCount: number;
  transactions: Transaction[];
}

export function computeDailyExpenseRollups(transactions: Transaction[]): DayExpenseRollup[] {
  const byDate = new Map<string, DayExpenseRollup>();

  for (const tx of transactions) {
    let group = byDate.get(tx.date);
    if (!group) {
      group = {
        date: tx.date,
        expenseTotal: 0,
        incomeTotal: 0,
        expenseCount: 0,
        transactions: [],
      };
      byDate.set(tx.date, group);
    }
    if (tx.type === 'expense') {
      group.expenseTotal = roundMoney(group.expenseTotal + tx.amount);
      group.expenseCount += 1;
    } else {
      group.incomeTotal = roundMoney(group.incomeTotal + tx.amount);
    }
    group.transactions.push(tx);
  }

  return Array.from(byDate.values())
    .map((group) => ({
      ...group,
      transactions: group.transactions
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}


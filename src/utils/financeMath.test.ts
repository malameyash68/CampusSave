import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAllowanceSummary,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeDailyExpenseRollups,
  computeDailySpendingSeries,
  computeMonthlySummary,
  computeSavingsGoalStatuses,
  computeSavingsGrowthSeries,
  computeSavingsStreak,
  computeWalletSummary,
  computeWeeklyBudgetStatus,
  filterTransactions,
  formatCurrency,
  generateFinancialInsights,
  getWeekStartISO,
  isDuplicateTransaction,
  transactionsToCsv,
  validateSavingsGoalInput,
  validateTransactionInput,
} from './financeMath';
import { createSeedData } from '../data/seedData';
import type { CategoryBudget, SavingsGoal, SavingsTransfer, Transaction, WeeklyBudget } from '../types/finance';

const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    type: 'income',
    amount: 3000,
    merchant: 'Allowance from Mom',
    category: 'Parent Allowance',
    accountId: 'acc-upi',
    date: '2026-12-01',
    source: 'Mom',
    isAllowance: true,
    createdAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 't2',
    type: 'expense',
    amount: 150,
    merchant: 'Canteen Lunch',
    category: 'Food and snacks',
    accountId: 'acc-upi',
    date: '2026-12-04',
    createdAt: '2026-12-04T12:00:00Z',
  },
  {
    id: 't3',
    type: 'expense',
    amount: 50,
    merchant: 'Metro Ride',
    category: 'Transportation',
    accountId: 'acc-upi',
    date: '2026-12-04',
    createdAt: '2026-12-04T15:00:00Z',
  },
  {
    id: 't4',
    type: 'expense',
    amount: 800,
    merchant: 'Prev Week Books',
    category: 'Stationery and books',
    accountId: 'acc-cash',
    date: '2026-11-25',
    createdAt: '2026-11-25T10:00:00Z',
  },
];

const sampleTransfers: SavingsTransfer[] = [
  {
    id: 's1',
    goalId: 'g1',
    type: 'deposit',
    amount: 500,
    date: '2026-12-02',
    createdAt: '2026-12-02T10:00:00Z',
  },
  {
    id: 's2',
    goalId: 'g1',
    type: 'withdraw',
    amount: 100,
    date: '2026-12-03',
    createdAt: '2026-12-03T10:00:00Z',
  },
];

test('formatCurrency uses INR symbol and formatting', () => {
  assert.match(formatCurrency(1250.5), /₹\s?1,250\.50/);
  assert.match(formatCurrency(-45), /-₹\s?45\.00/);
  assert.match(formatCurrency(200, { showSign: true }), /\+₹\s?200\.00/);
});

test('computeWalletSummary calculates Available Balance = Income - Expenses - Net Savings Transfers without double counting', () => {
  const wallet = computeWalletSummary(sampleTransactions, sampleTransfers);
  assert.equal(wallet.totalIncome, 3000);
  assert.equal(wallet.totalExpenses, 1000);
  assert.equal(wallet.totalSavingsTransfers, 400);
  assert.equal(wallet.availableBalance, 1600);
});

test('computeWeeklyBudgetStatus carries unused previous week budget forward', () => {
  // Dec 4, 2026 is a Friday; Monday of that week is 2026-11-30; prev week Monday is 2026-11-23
  const weekStart = getWeekStartISO('2026-12-04');
  assert.equal(weekStart, '2026-11-30');

  const weeklyBudgets: WeeklyBudget[] = [
    { weekStart: '2026-11-23', baseAmount: 1000, carryForward: true },
    { weekStart: '2026-11-30', baseAmount: 1200, carryForward: true },
  ];

  // Prev week had ₹800 spent -> ₹200 unused carried forward -> effective ₹1400; current week ₹200 spent -> ₹1200 left
  const status = computeWeeklyBudgetStatus(weeklyBudgets, sampleTransactions, weekStart);
  assert.equal(status.carriedForward, 200);
  assert.equal(status.effectiveBudget, 1400);
  assert.equal(status.spent, 200);
  assert.equal(status.remaining, 1200);
  assert.equal(status.health, 'nominal');
});

test('computeAllowanceSummary sums irregular allowances for current week and month', () => {
  const summary = computeAllowanceSummary(sampleTransactions, '2026-12-04');
  assert.equal(summary.records.length, 1);
  assert.equal(summary.thisWeekTotal, 3000);
  assert.equal(summary.thisMonthTotal, 3000);
});

test('validateTransactionInput and isDuplicateTransaction catch invalid inputs and duplicates', () => {
  const invalid = validateTransactionInput({
    type: 'expense',
    amount: '0',
    merchant: ' ',
    category: 'Food and snacks',
    accountId: 'acc-upi',
    date: '2026-12-04',
  });
  assert.equal(invalid.valid, false);

  assert.equal(
    isDuplicateTransaction(sampleTransactions, {
      type: 'expense',
      amount: 150,
      merchant: 'canteen lunch',
      date: '2026-12-04',
    }),
    true
  );
  assert.equal(
    isDuplicateTransaction(sampleTransactions, {
      type: 'expense',
      amount: 160,
      merchant: 'canteen lunch',
      date: '2026-12-04',
    }),
    false
  );
});

test('validateSavingsGoalInput, computeSavingsGoalStatuses, and computeSavingsGrowthSeries track deposits and withdrawals', () => {
  const ok = validateSavingsGoalInput({ name: 'New laptop', targetAmount: '50000', initialDeposit: '10' });
  assert.equal(ok.valid, true);

  const goals: SavingsGoal[] = [{ id: 'g1', name: 'New laptop', targetAmount: 1000 }];
  const result = computeSavingsGoalStatuses(goals, sampleTransfers);
  assert.equal(result.summary.totalSaved, 400);
  assert.equal(result.items[0].percentComplete, 40);

  const growth = computeSavingsGrowthSeries(sampleTransfers);
  assert.deepEqual(growth, [
    { date: '2026-12-02', cumulativeSaved: 500 },
    { date: '2026-12-03', cumulativeSaved: 400 },
  ]);
});

test('computeBudgetStatuses identifies nominal, warning, and exceeded health states', () => {
  const budgets: CategoryBudget[] = [
    { id: 'b1', category: 'Food and snacks', monthlyLimit: 100 },
    { id: 'b2', category: 'Transportation', monthlyLimit: 60 },
  ];
  const statuses = computeBudgetStatuses(budgets, sampleTransactions, '2026-12');
  assert.equal(statuses.find((s) => s.category === 'Food and snacks')!.health, 'exceeded');
  assert.equal(statuses.find((s) => s.category === 'Transportation')!.health, 'warning');
});

test('computeMonthlySummary, computeDailySpendingSeries, computeCategoryBreakdown, and computeSavingsStreak work accurately', () => {
  const summary = computeMonthlySummary(sampleTransactions, '2026-12', '2026-12-04');
  assert.equal(summary.income, 3000);
  assert.equal(summary.expenses, 200);

  const series = computeDailySpendingSeries(sampleTransactions, sampleTransfers, '2026-12');
  assert.equal(series.length, 31);
  assert.equal(series[1].savings, 500);
  assert.equal(series[3].expense, 200);

  const breakdown = computeCategoryBreakdown(sampleTransactions, '2026-12');
  assert.equal(breakdown[0].category, 'Food and snacks');

  assert.equal(computeSavingsStreak(['2026-12-02', '2026-12-03', '2026-12-04'], '2026-12-04'), 3);
  assert.equal(computeSavingsStreak(['2026-12-01', '2026-12-03'], '2026-12-04'), 1);
});

test('generateFinancialInsights produces truthful insights derived from real state', () => {
  const seed = createSeedData(new Date(2026, 11, 4));
  const insights = generateFinancialInsights(seed, '2026-12', '2026-12-04');
  assert.ok(insights.length >= 2);
  assert.ok(insights.some((i) => i.title.includes('highest spending category')));
});

test('filterTransactions and transactionsToCsv handle search and INR headers', () => {
  const filtered = filterTransactions(sampleTransactions, {
    search: 'mom',
    type: 'all',
    category: 'all',
    accountId: 'all',
    month: '2026-12',
  });
  assert.equal(filtered.length, 1);

  const csv = transactionsToCsv(filtered, [{ id: 'acc-upi', name: 'UPI / Bank', type: 'checking', institution: 'UPI', openingBalance: 0 }]);
  assert.match(csv, /Amount \(INR\)/);
  assert.match(csv, /Allowance from Mom/);
});

test('computeDailyExpenseRollups groups transactions by day with per-day expense totals', () => {
  const rollups = computeDailyExpenseRollups(sampleTransactions);
  assert.equal(rollups[0].date, '2026-12-04');
  assert.equal(rollups[0].expenseTotal, 200);
  assert.equal(rollups[0].expenseCount, 2);
  assert.equal(rollups[1].date, '2026-12-01');
  assert.equal(rollups[1].incomeTotal, 3000);
});

test('createSeedData models ₹1,000 for 5 days allowance and ₹750 Monthly Bus Pass', () => {
  const seed = createSeedData(new Date(2026, 11, 4));
  const summary = computeAllowanceSummary(seed.transactions, '2026-12-04');
  assert.equal(summary.latestDaysCovered, 5);
  assert.equal(summary.latestPerDayRate, 200);

  const busPassBill = seed.recurringBills.find((b) => b.name === 'Monthly Bus Pass');
  assert.ok(busPassBill);
  assert.equal(busPassBill.amount, 750);
  assert.equal(busPassBill.category, 'Transportation');

  const busPassTx = seed.transactions.find((t) => t.merchant === 'Monthly Bus Pass' && t.date.startsWith('2026-12'));
  assert.ok(busPassTx);
  assert.equal(busPassTx.amount, 750);
});



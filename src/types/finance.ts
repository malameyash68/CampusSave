export type ViewTab =
  | 'overview'
  | 'allowance'
  | 'transactions'
  | 'budgets'
  | 'savings'
  | 'analytics'
  | 'calendar';

export type AccentTheme = 'emerald' | 'cobalt' | 'teal' | 'sakura';

export type SyncStatus = 'synced' | 'pending' | 'failed';

export type ConnectivityMode = 'online' | 'offline' | 'syncing' | 'error';

export type SyncCollection =
  | 'transactions'
  | 'savingsGoals'
  | 'savingsTransfers'
  | 'budgets'
  | 'weeklyBudgets'
  | 'challenges'
  | 'recurringBills'
  | 'preferences';

export interface SyncRecord<T = unknown> {
  key: string;
  collection: SyncCollection;
  id: string;
  data: T;
  deleted: boolean;
  deletedAt?: string;
  version: number;
  baseVersion: number;
  syncStatus: SyncStatus;
  lastError?: string;
  updatedAt: string;
}

export interface OutboxMutation {
  key: string;
  collection: SyncCollection;
  id: string;
  operation: 'upsert' | 'delete';
  attempts: number;
  nextRetryAt: number;
  lastError?: string;
  queuedAt: string;
}

export interface SyncConflict {
  id: string;
  collection: SyncCollection;
  recordId: string;
  label: string;
  localData: unknown;
  remoteData: unknown;
  localDeleted: boolean;
  remoteDeleted: boolean;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  remoteVersion: number;
  detectedAt: string;
}

export interface CloudUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

export type TransactionType = 'expense' | 'income';

export type AccountType = 'checking' | 'savings' | 'credit' | 'cash';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  openingBalance: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  merchant: string;
  category: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  source?: string; // e.g. Mom, Dad, Parents for irregular allowance
  isAllowance?: boolean;
  daysCovered?: number; // e.g. 1000 rupee for 5 days => 200/day pace
  createdAt: string;
  syncStatus?: SyncStatus;
}

export interface CategoryBudget {
  id: string;
  category: string;
  monthlyLimit: number;
}

export interface WeeklyBudget {
  weekStart: string; // Monday YYYY-MM-DD
  baseAmount: number;
  carryForward: boolean;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate?: string; // YYYY-MM-DD
}

export interface SavingsTransfer {
  id: string;
  goalId: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface MoneyChallenge {
  id: string;
  title: string;
  kind: 'no_spend' | 'daily_save' | 'weekly_save' | 'custom';
  targetAmount: number;
  frequency: 'daily' | 'weekly';
  completedDates: string[]; // YYYY-MM-DD
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  category: string;
  accountId: string;
  dueDay: number; // 1-31
  lastPaidMonth?: string; // YYYY-MM
}

export interface FinanceState {
  transactions: Transaction[];
  budgets: CategoryBudget[];
  weeklyBudgets: WeeklyBudget[];
  expenseCategories: string[];
  accounts: Account[];
  savingsGoals: SavingsGoal[];
  savingsTransfers: SavingsTransfer[];
  challenges: MoneyChallenge[];
  recurringBills: RecurringBill[];
}

export interface TransactionInput {
  type: TransactionType;
  amount: string | number;
  merchant: string;
  category: string;
  accountId: string;
  date: string;
  notes?: string;
  source?: string;
  isAllowance?: boolean;
  daysCovered?: number;
}

export interface TransactionFilter {
  search: string;
  type: 'all' | TransactionType;
  category: string;
  accountId: string;
  month: string; // 'all' or YYYY-MM
}

export interface WalletSummary {
  totalIncome: number;
  totalExpenses: number;
  totalSavingsTransfers: number;
  availableBalance: number;
}

export interface MonthlySummary {
  month: string;
  income: number;
  expenses: number;
  netCashflow: number;
  savingsRate: number;
  dailyAverageSpend: number;
  todaySpend: number;
  transactionCount: number;
}

export interface WeeklyBudgetStatus {
  weekStart: string;
  weekEnd: string;
  baseAmount: number;
  carriedForward: number;
  effectiveBudget: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  carryForwardEnabled: boolean;
  hasExplicitBudget: boolean;
  health: BudgetHealth;
}

export interface DailySeriesPoint {
  date: string;
  dayLabel: string;
  expense: number;
  income: number;
  savings: number;
}

export type BudgetHealth = 'nominal' | 'warning' | 'exceeded';

export interface BudgetStatus {
  id: string;
  category: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  health: BudgetHealth;
}

export interface CategoryBreakdownItem {
  category: string;
  spent: number;
  sharePercent: number;
  transactionCount: number;
}

export interface SavingsGoalStatus extends SavingsGoal {
  savedAmount: number;
  remainingAmount: number;
  percentComplete: number;
  completed: boolean;
}

export interface SavingsSummary {
  totalSaved: number;
  totalTarget: number;
  overallPercent: number;
  completedCount: number;
}

export interface PeriodComparisonPoint {
  label: string;
  expenses: number;
  income: number;
}

export interface SavingsGrowthPoint {
  date: string;
  cumulativeSaved: number;
}

export interface FinancialInsight {
  id: string;
  tone: 'positive' | 'warning' | 'neutral';
  title: string;
  detail: string;
}

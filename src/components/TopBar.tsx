import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  Menu,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Wifi,
} from 'lucide-react';
import type { ConnectivityMode, TransactionType, ViewTab } from '../types/finance';
import { formatShortMonth } from '../utils/financeMath';

interface TopBarProps {
  activeTab: ViewTab;
  selectedMonth: string;
  theme: 'light' | 'dark';
  connectivityMode: ConnectivityMode;
  pendingCount: number;
  lastSyncedAt: string | null;
  onOpenSyncModal: () => void;
  onToggleTheme: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenMobileMenu: () => void;
  onOpenAddModal: (defaultType: TransactionType) => void;
  onExportCsv: () => void;
  canExport: boolean;
}

const VIEW_TITLES: Record<ViewTab, string> = {
  overview: 'Overview',
  allowance: 'Allowance',
  transactions: 'Transactions',
  budgets: 'Budgets',
  savings: 'Savings',
  analytics: 'Analytics',
  calendar: 'Calendar',
};

export function TopBar({
  activeTab,
  selectedMonth,
  theme,
  connectivityMode,
  pendingCount,
  lastSyncedAt,
  onOpenSyncModal,
  onToggleTheme,
  onPrevMonth,
  onNextMonth,
  onOpenMobileMenu,
  onOpenAddModal,
  onExportCsv,
  canExport,
}: TopBarProps) {
  const syncLabel =
    connectivityMode === 'offline'
      ? 'Offline'
      : connectivityMode === 'syncing'
        ? 'Syncing'
        : connectivityMode === 'error'
          ? 'Sync failed'
          : pendingCount > 0
            ? `Online (${pendingCount})`
            : 'Online';

  const syncTitle = lastSyncedAt
    ? `Last synced: ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'Open sync & backup status';
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5 transition-colors">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">Finance</span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-sm sm:text-lg font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {VIEW_TITLES[activeTab]}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous month"
              className="p-1 sm:p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-l-lg transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <span className="px-1 sm:px-3 font-mono text-[11px] sm:text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {formatShortMonth(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next month"
              className="p-1 sm:p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-r-lg transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSyncModal}
            title={syncTitle}
            aria-label={`Connectivity status: ${syncLabel}. Click for sync and account controls.`}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              connectivityMode === 'offline'
                ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                : connectivityMode === 'error'
                  ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {connectivityMode === 'offline' ? (
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : connectivityMode === 'error' ? (
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : connectivityMode === 'syncing' ? (
              <RefreshCw className="h-3.5 w-3.5 accent-text animate-spin" aria-hidden="true" />
            ) : (
              <Wifi className="h-3.5 w-3.5 accent-text" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{syncLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 sm:p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={!canExport}
            aria-label="Export CSV"
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddModal('income')}
            aria-label="Add Income"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border accent-soft px-3 py-2 text-xs sm:text-sm font-medium hover:opacity-90 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Income</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddModal('expense')}
            aria-label="Add Expense"
            className="inline-flex items-center gap-1 rounded-lg accent-bg px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Minus className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
            <Plus className="h-4 w-4 hidden sm:inline" aria-hidden="true" />
            <span className="hidden sm:inline">Add Expense</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
}

import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Cloud,
  HandCoins,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { AccentTheme, CloudUserSummary, ConnectivityMode, ViewTab } from '../types/finance';
import { formatCurrency } from '../utils/financeMath';
import { PWAInstallButton } from './PWAInstallButton';

export type { AccentTheme };

interface SidebarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  accent: AccentTheme;
  onChangeAccent: (accent: AccentTheme) => void;
  availableBalance: number;
  totalSaved: number;
  todaySpend: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemo: () => void;
  onClearTransactions: () => void;
  cloudUser: CloudUserSummary | null;
  connectivityMode: ConnectivityMode;
  onOpenSyncModal: () => void;
}

const NAV_ITEMS: { id: ViewTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'allowance', label: 'Allowance', icon: HandCoins },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'savings', label: 'Savings', icon: PiggyBank },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
];

const ACCENT_OPTIONS: { id: AccentTheme; label: string; swatchClass: string }[] = [
  { id: 'emerald', label: 'Emerald theme', swatchClass: 'bg-emerald-700' },
  { id: 'cobalt', label: 'Cobalt theme', swatchClass: 'bg-blue-700' },
  { id: 'teal', label: 'Teal theme', swatchClass: 'bg-teal-700' },
  { id: 'sakura', label: 'Sakura theme', swatchClass: 'bg-pink-700' },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  accent,
  onChangeAccent,
  availableBalance,
  totalSaved,
  todaySpend,
  mobileOpen,
  onCloseMobile,
  onResetDemo,
  onClearTransactions,
  cloudUser,
  connectivityMode,
  onOpenSyncModal,
}: SidebarProps) {
  const shouldReduceMotion = useReducedMotion();

  const renderBody = (layoutPrefix: string) => (
    <div className="flex h-full flex-col justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-r border-slate-200 dark:border-slate-800 px-4 py-5 overflow-y-auto transition-colors">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg accent-bg text-white shrink-0 transition-colors">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              CampusSave
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`${layoutPrefix}-active-nav`}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.15, ease: [0.16, 1, 0.3, 1] }
                    }
                    className="absolute inset-0 rounded-lg accent-bg shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 px-2 space-y-3.5">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Available Wallet</p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                availableBalance < 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatCurrency(availableBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Savings Pocket</p>
            <p className="mt-1 font-mono text-sm font-semibold accent-text tabular-nums">
              {formatCurrency(totalSaved)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Spent Today</p>
            <p className="mt-1 font-mono text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums">
              {formatCurrency(todaySpend)}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 dark:border-slate-800 pt-4 mt-4 space-y-3">
        <div className="flex items-center justify-between px-3">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Accent Theme</span>
          <div className="flex items-center gap-2" role="group" aria-label="Accent color theme">
            {ACCENT_OPTIONS.map((opt) => {
              const selected = accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAccent(opt.id)}
                  aria-label={opt.label}
                  aria-pressed={selected}
                  className={`h-4 w-4 rounded-sm ${opt.swatchClass} transition-transform duration-150 ${
                    selected
                      ? 'scale-110 ring-2 ring-slate-900 dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                      : 'opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => {
              onOpenSyncModal();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Cloud className="h-3.5 w-3.5 shrink-0 accent-text" aria-hidden="true" />
              <span className="truncate">{cloudUser?.email ?? 'Account & Cloud Sync'}</span>
            </span>
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                connectivityMode === 'offline'
                  ? 'bg-amber-500'
                  : connectivityMode === 'error'
                    ? 'bg-red-500'
                    : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Restore Sample Data</span>
          </button>
          <button
            type="button"
            onClick={onClearTransactions}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Clear All Entries</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {renderBody('desktop')}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{renderBody('mobile')}</div>
        </div>
      )}
    </>
  );
}

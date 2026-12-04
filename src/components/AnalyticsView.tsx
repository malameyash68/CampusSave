import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { DailySeriesPoint, MonthlySummary, SavingsTransfer, Transaction } from '../types/finance';
import {
  computeCategoryBreakdown,
  computeMonthlyComparisonSeries,
  computeSavingsGrowthSeries,
  computeWeeklyComparisonSeries,
  formatCurrency,
  formatDisplayDate,
  formatShortMonth,
  getLocalTodayISO,
} from '../utils/financeMath';
import { DailySpendChart } from './DailySpendChart';

interface AnalyticsViewProps {
  selectedMonth: string;
  transactions: Transaction[];
  savingsTransfers: SavingsTransfer[];
  dailySeries: DailySeriesPoint[];
  summary: MonthlySummary;
}

const CHART_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function AnalyticsView({
  selectedMonth,
  transactions,
  savingsTransfers,
  dailySeries,
  summary,
}: AnalyticsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const todayISO = getLocalTodayISO();
  const monthLabel = formatShortMonth(selectedMonth);

  const weeklyComparison = computeWeeklyComparisonSeries(transactions, todayISO, 6);
  const monthlyComparison = computeMonthlyComparisonSeries(transactions, selectedMonth, 6);
  const categoryBreakdown = computeCategoryBreakdown(transactions, selectedMonth);
  const savingsGrowth = computeSavingsGrowthSeries(savingsTransfers);

  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const highestCategory = categoryBreakdown[0] ?? null;

  const maxWeeklySpend = Math.max(100, ...weeklyComparison.map((w) => w.expenses));
  const maxMonthlyFlow = Math.max(100, ...monthlyComparison.flatMap((m) => [m.expenses, m.income]));
  const maxSavings = Math.max(100, ...savingsGrowth.map((p) => p.cumulativeSaved));

  return (
    <div className="space-y-6">
      {/* Top Analytics Highlights */}
      <motion.section
        aria-label="Analytics highlights"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: CHART_EASE }}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Highest Spending Category</p>
          <p className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {highestCategory ? highestCategory.category : 'No expenses yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {highestCategory
              ? `${formatCurrency(highestCategory.spent)} (${highestCategory.sharePercent.toFixed(0)}% of ${monthLabel})`
              : monthLabel}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Daily Spending</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(summary.dailyAverageSpend)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">Across {monthLabel}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Income vs. Expenses ({monthLabel})</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.netCashflow >= 0
                ? 'accent-text'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {formatCurrency(summary.netCashflow, { showSign: summary.netCashflow !== 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            +{formatCurrency(summary.income)} / -{formatCurrency(summary.expenses)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Savings Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {summary.income > 0 ? `${summary.savingsRate.toFixed(1)}%` : '0.0%'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.transactionCount} transactions in {monthLabel}
          </p>
        </div>
      </motion.section>

      {/* Daily Expense Chart */}
      <DailySpendChart
        series={dailySeries}
        monthLabel={monthLabel}
        dailyAverageSpend={summary.dailyAverageSpend}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Weekly Expense Comparison */}
        <motion.section
          aria-label="Weekly expense comparison"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.05, ease: CHART_EASE }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
        >
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Weekly Expense Comparison
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {hoveredWeek !== null
                  ? `Week of ${weeklyComparison[hoveredWeek].label} · Spent ${formatCurrency(weeklyComparison[hoveredWeek].expenses)}`
                  : 'Last 6 weeks total spending'}
              </p>
            </div>
          </div>

          <svg
            viewBox="0 0 420 180"
            className="w-full h-44 select-none"
            role="img"
            aria-label="Weekly expense comparison chart"
          >
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <line
                key={f}
                x1={0}
                x2={420}
                y1={16 + 130 * (1 - f)}
                y2={16 + 130 * (1 - f)}
                className="stroke-slate-100 dark:stroke-slate-800"
              />
            ))}
            <line x1={0} x2={420} y1={146} y2={146} className="stroke-slate-200 dark:stroke-slate-700" />
            {weeklyComparison.map((point, idx) => {
              const slotW = 420 / weeklyComparison.length;
              const barW = 28;
              const cx = idx * slotW + slotW / 2;
              const barH = point.expenses > 0 ? Math.max(4, (point.expenses / maxWeeklySpend) * 130) : 2;
              const y = 146 - barH;
              return (
                <g
                  key={point.label}
                  onMouseEnter={() => setHoveredWeek(idx)}
                  onMouseLeave={() => setHoveredWeek(null)}
                  className="cursor-pointer"
                >
                  <rect x={idx * slotW} y={0} width={slotW} height={180} fill="transparent" />
                  <motion.rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                    initial={shouldReduceMotion ? false : { scaleY: 0, opacity: 0.25 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: 0.36, delay: 0.06 + idx * 0.04, ease: CHART_EASE }}
                    className={
                      point.expenses === 0
                        ? 'fill-slate-200 dark:fill-slate-800'
                        : hoveredWeek === idx
                          ? 'accent-svg-fill transition-colors'
                          : 'fill-slate-900 dark:fill-slate-200 transition-colors'
                    }
                  />
                  <text x={cx} y={168} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </motion.section>

        {/* Monthly Income vs Expenses Comparison */}
        <motion.section
          aria-label="Monthly income versus expenses"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.09, ease: CHART_EASE }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Income vs. Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {hoveredMonth !== null
                  ? `${monthlyComparison[hoveredMonth].label} · Income ${formatCurrency(
                      monthlyComparison[hoveredMonth].income
                    )} · Expenses ${formatCurrency(monthlyComparison[hoveredMonth].expenses)}`
                  : '6-month cashflow comparison'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs accent-bar" aria-hidden="true" />
                <span>Income</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-900 dark:bg-slate-200" aria-hidden="true" />
                <span>Expenses</span>
              </span>
            </div>
          </div>

          <svg
            key={selectedMonth}
            viewBox="0 0 420 180"
            className="w-full h-44 select-none"
            role="img"
            aria-label="Monthly income versus expenses chart"
          >
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <line
                key={f}
                x1={0}
                x2={420}
                y1={16 + 130 * (1 - f)}
                y2={16 + 130 * (1 - f)}
                className="stroke-slate-100 dark:stroke-slate-800"
              />
            ))}
            <line x1={0} x2={420} y1={146} y2={146} className="stroke-slate-200 dark:stroke-slate-700" />
            {monthlyComparison.map((point, idx) => {
              const slotW = 420 / monthlyComparison.length;
              const cx = idx * slotW + slotW / 2;
              const incH = point.income > 0 ? Math.max(4, (point.income / maxMonthlyFlow) * 130) : 2;
              const expH = point.expenses > 0 ? Math.max(4, (point.expenses / maxMonthlyFlow) * 130) : 2;
              return (
                <g
                  key={`${point.label}-${idx}`}
                  onMouseEnter={() => setHoveredMonth(idx)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="cursor-pointer"
                >
                  <rect x={idx * slotW} y={0} width={slotW} height={180} fill="transparent" />
                  <motion.rect
                    x={cx - 15}
                    y={146 - incH}
                    width={13}
                    height={incH}
                    rx={3}
                    style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                    initial={shouldReduceMotion ? false : { scaleY: 0, opacity: 0.25 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: 0.36, delay: 0.08 + idx * 0.04, ease: CHART_EASE }}
                    className={
                      point.income === 0
                        ? 'fill-slate-200 dark:fill-slate-800'
                        : 'accent-svg-fill'
                    }
                  />
                  <motion.rect
                    x={cx + 2}
                    y={146 - expH}
                    width={13}
                    height={expH}
                    rx={3}
                    style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                    initial={shouldReduceMotion ? false : { scaleY: 0, opacity: 0.25 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: 0.36, delay: 0.11 + idx * 0.04, ease: CHART_EASE }}
                    className={
                      point.expenses === 0
                        ? 'fill-slate-200 dark:fill-slate-800'
                        : 'fill-slate-900 dark:fill-slate-200'
                    }
                  />
                  <text x={cx} y={168} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </motion.section>

        {/* Category-Wise Spending Breakdown */}
        <motion.section
          aria-label="Category spending breakdown"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.12, ease: CHART_EASE }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Category Breakdown ({monthLabel})
          </h2>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No expenses logged for {monthLabel}.</p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((cat, idx) => (
                <div key={`${monthLabel}-${cat.category}`} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{cat.category}</span>
                    <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {formatCurrency(cat.spent)} · {cat.sharePercent.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-slate-900 dark:accent-bar"
                      style={{ width: `${Math.min(100, cat.sharePercent)}%`, transformOrigin: 'left center' }}
                      initial={shouldReduceMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.38, delay: 0.1 + idx * 0.04, ease: CHART_EASE }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        {/* Savings Growth Chart */}
        <motion.section
          aria-label="Savings growth chart"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.15, ease: CHART_EASE }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
        >
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Savings Growth</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cumulative balance across all savings deposits and withdrawals
            </p>
          </div>

          {savingsGrowth.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Deposit into your Savings Pocket to plot your savings curve.
            </p>
          ) : (
            <div className="space-y-3">
              <svg viewBox="0 0 420 170" className="w-full h-40 select-none" role="img" aria-label="Savings growth line chart">
                <defs>
                  <linearGradient id="savingsAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-solid)" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="var(--accent-solid)" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75, 1].map((f) => (
                  <line
                    key={f}
                    x1={16}
                    x2={404}
                    y1={16 + 124 * (1 - f)}
                    y2={16 + 124 * (1 - f)}
                    className="stroke-slate-100 dark:stroke-slate-800"
                  />
                ))}
                <line x1={16} x2={404} y1={140} y2={140} className="stroke-slate-200 dark:stroke-slate-700" />
                {(() => {
                  const pts = savingsGrowth.map((p, idx) => {
                    const x =
                      savingsGrowth.length === 1
                        ? 210
                        : 16 + (idx / (savingsGrowth.length - 1)) * 388;
                    const y = 140 - (p.cumulativeSaved / maxSavings) * 124;
                    return { x, y, ...p };
                  });
                  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
                  const areaPoints =
                    pts.length > 1
                      ? `${pts[0].x},140 ${polyline} ${pts[pts.length - 1].x},140`
                      : '';
                  return (
                    <>
                      {pts.length > 1 && (
                        <motion.polygon
                          points={areaPoints}
                          fill="url(#savingsAreaFill)"
                          initial={shouldReduceMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.45, delay: 0.2, ease: CHART_EASE }}
                        />
                      )}
                      {pts.length > 1 && (
                        <motion.polyline
                          fill="none"
                          className="accent-svg-stroke"
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polyline}
                          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0.4 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 0.55, delay: 0.12, ease: CHART_EASE }}
                        />
                      )}
                      {pts.map((p, idx) => (
                        <g key={p.date}>
                          <motion.circle
                            cx={p.x}
                            cy={p.y}
                            r={4}
                            className="accent-svg-fill"
                            style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
                            initial={shouldReduceMotion ? false : { scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.25, delay: 0.18 + idx * 0.045, ease: CHART_EASE }}
                          />
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>Start: {formatDisplayDate(savingsGrowth[0].date)}</span>
                <span className="font-semibold accent-text">
                  Latest: {formatCurrency(savingsGrowth[savingsGrowth.length - 1].cumulativeSaved)}
                </span>
              </div>
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}

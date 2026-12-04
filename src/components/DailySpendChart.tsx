import { Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { DailySeriesPoint } from '../types/finance';
import { formatCurrency, formatDisplayDate } from '../utils/financeMath';

interface DailySpendChartProps {
  series: DailySeriesPoint[];
  monthLabel: string;
  dailyAverageSpend?: number;
  onQuickAddExpenseForDate?: (dateISO: string) => void;
}

const CHART_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function DailySpendChart({
  series,
  monthLabel,
  dailyAverageSpend,
  onQuickAddExpenseForDate,
}: DailySpendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'chart' | 'per_day'>('chart');
  const shouldReduceMotion = useReducedMotion();

  const maxExpense = Math.max(100, ...series.map((d) => d.expense));
  const chartHeight = 196;
  const chartWidth = 680;
  const paddingTop = 24;
  const paddingBottom = 26;
  const plotHeight = chartHeight - paddingTop - paddingBottom;
  const barSlotWidth = chartWidth / Math.max(1, series.length);
  const barWidth = Math.max(8, Math.min(16, barSlotWidth * 0.62));

  const activePoint = hoveredIndex !== null ? series[hoveredIndex] : null;
  const totalMonthSpend = series.reduce((sum, d) => sum + d.expense, 0);
  const peakDay = series.reduce(
    (best, d) => (d.expense > best.expense ? d : best),
    series[0] ?? { date: '', dayLabel: '', expense: 0, income: 0, savings: 0 }
  );

  const activeDays = series
    .filter((d) => d.expense > 0 || d.income > 0 || d.savings > 0)
    .slice()
    .reverse();

  return (
    <motion.section
      aria-label="Daily expense breakdown"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: CHART_EASE }}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Per-Day Expenses
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {activePoint
              ? `${formatDisplayDate(activePoint.date)} · Spent ${formatCurrency(activePoint.expense)}${
                  activePoint.income > 0 ? ` · Income ${formatCurrency(activePoint.income)}` : ''
                }`
              : `${monthLabel} · Total ${formatCurrency(totalMonthSpend)}${
                  dailyAverageSpend !== undefined ? ` · Avg ${formatCurrency(dailyAverageSpend)}/day` : ''
                }${
                  peakDay.expense > 0 ? ` · Peak ${formatDisplayDate(peakDay.date)} (${formatCurrency(peakDay.expense)})` : ''
                }`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'chart' && (
            <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-900 dark:bg-slate-200" aria-hidden="true" />
                <span>Daily Spend</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs accent-bar" aria-hidden="true" />
                <span>Income Day</span>
              </span>
            </div>
          )}

          <div
            className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5"
            role="group"
            aria-label="Daily expenses view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              aria-pressed={viewMode === 'chart'}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'chart'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Chart
            </button>
            <button
              type="button"
              onClick={() => setViewMode('per_day')}
              aria-pressed={viewMode === 'per_day'}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'per_day'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Per Day List
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'chart' ? (
        <div className="w-full">
          <svg
            key={monthLabel}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-44 sm:h-48 select-none"
            role="img"
            aria-label={`Daily spending bar chart for ${monthLabel}`}
          >
            {[0.25, 0.5, 0.75, 1].map((fraction) => {
              const y = paddingTop + plotHeight * (1 - fraction);
              return (
                <line
                  key={fraction}
                  x1={0}
                  x2={chartWidth}
                  y1={y}
                  y2={y}
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth={1}
                />
              );
            })}

            <line
              x1={0}
              x2={chartWidth}
              y1={paddingTop + plotHeight}
              y2={paddingTop + plotHeight}
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={1}
            />

            {series.map((point, index) => {
              const xCenter = index * barSlotWidth + barSlotWidth / 2;
              const barHeight = point.expense > 0 ? Math.max(4, (point.expense / maxExpense) * plotHeight) : 2;
              const y = paddingTop + plotHeight - barHeight;
              const isHovered = hoveredIndex === index;
              const showTick = index === 0 || (index + 1) % 5 === 0 || index === series.length - 1;
              const stagger = Math.min(index * 0.011, 0.24);

              return (
                <g
                  key={point.date}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => onQuickAddExpenseForDate?.(point.date)}
                  className="cursor-pointer"
                >
                  <rect x={index * barSlotWidth} y={0} width={barSlotWidth} height={chartHeight} fill="transparent" />
                  <motion.rect
                    x={xCenter - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={3}
                    style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                    initial={shouldReduceMotion ? false : { scaleY: 0, opacity: 0.2 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: 0.34, delay: stagger, ease: CHART_EASE }}
                    className={
                      point.expense === 0
                        ? 'fill-slate-200 dark:fill-slate-800'
                        : isHovered
                          ? 'accent-svg-fill transition-colors'
                          : 'fill-slate-900 dark:fill-slate-200 transition-colors'
                    }
                  />
                  {point.income > 0 && (
                    <motion.circle
                      cx={xCenter}
                      cy={10}
                      r={3.5}
                      style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}
                      initial={shouldReduceMotion ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.24, delay: 0.1 + stagger, ease: CHART_EASE }}
                      className="accent-svg-fill"
                    />
                  )}
                  {showTick && (
                    <text
                      x={xCenter}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                    >
                      {point.dayLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      ) : activeDays.length === 0 ? (
        <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No daily expenses or income logged in {monthLabel} yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto pr-1">
          {activeDays.map((day) => (
            <div key={day.date} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatDisplayDate(day.date)}
                </p>
                <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {day.income > 0 ? `+${formatCurrency(day.income)} income` : ''}
                  {day.income > 0 && day.savings > 0 ? ' · ' : ''}
                  {day.savings > 0 ? `${formatCurrency(day.savings)} saved` : ''}
                  {day.income === 0 && day.savings === 0 ? 'Daily expense recorded' : ''}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatCurrency(day.expense)}
                </span>
                {onQuickAddExpenseForDate && (
                  <button
                    type="button"
                    onClick={() => onQuickAddExpenseForDate(day.date)}
                    aria-label={`Add expense for ${formatDisplayDate(day.date)}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.section>
  );
}

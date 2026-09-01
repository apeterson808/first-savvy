import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, Gauge } from 'lucide-react';
import { convertCadence } from '@/utils/cadenceUtils';
import { differenceInCalendarDays, getDaysInMonth, format } from 'date-fns';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCurrencyDetailed(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const DEFAULT_COLORS = [
  '#52A5CE',
  '#AACC96',
  '#EF6F3C',
  '#FF7BAC',
  '#EFCE7B',
  '#D3B6D3',
  '#25533F',
  '#F4BEAE',
  '#876029',
  '#B8CEE8',
  '#6D1F42',
  '#AFAB23',
];

export default function SpendingPaceCard({
  budgets,
  spendingByCategory,
  selectedMonth,
  totalExpenseBudgeted,
  totalExpenseActual,
}) {
  const { paceStatus, expectedSpending, actualSpending, projectedTotal, daysElapsed, daysInMonth, overPaceCategories } = useMemo(() => {
    const referenceDate = selectedMonth || new Date();
    const now = new Date();
    const monthStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
    const daysInMonth = getDaysInMonth(referenceDate);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const refStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
    const isCurrentMonth = today.getFullYear() === referenceDate.getFullYear() && today.getMonth() === referenceDate.getMonth();
    const daysElapsed = isCurrentMonth
      ? differenceInCalendarDays(now, monthStart) + 1
      : daysInMonth;

    const expenseBudgets = budgets.filter(
      (b) => b.chartAccount?.class === 'expense' && b.is_active !== false && b.chartAccount?.is_active !== false
    );

    const totalBudgetedMonthly = expenseBudgets.reduce((sum, b) => {
      return sum + convertCadence(parseFloat(b.allocated_amount || 0), b.cadence || 'monthly', 'monthly');
    }, 0);

    const expectedSpending = totalBudgetedMonthly > 0
      ? (totalBudgetedMonthly / daysInMonth) * daysElapsed
      : 0;

    const actualSpending = expenseBudgets.reduce((sum, b) => {
      return sum + (spendingByCategory[b.chart_account_id] || 0);
    }, 0);

    const dailyRate = daysElapsed > 0 ? actualSpending / daysElapsed : 0;
    const projectedTotal = dailyRate * daysInMonth;

    const overPaceCategories = expenseBudgets
      .filter((b) => {
        const budgeted = convertCadence(parseFloat(b.allocated_amount || 0), b.cadence || 'monthly', 'monthly');
        const spent = spendingByCategory[b.chart_account_id] || 0;
        if (budgeted <= 0 || spent <= 0) return false;
        const expectedForCategory = (budgeted / daysInMonth) * daysElapsed;
        return spent > expectedForCategory;
      })
      .map((b, index) => {
        const budgeted = convertCadence(parseFloat(b.allocated_amount || 0), b.cadence || 'monthly', 'monthly');
        const spent = spendingByCategory[b.chart_account_id] || 0;
        const expectedForCategory = (budgeted / daysInMonth) * daysElapsed;
        const overshoot = spent - expectedForCategory;
        const pctOver = expectedForCategory > 0 ? (overshoot / expectedForCategory) * 100 : 0;
        return {
          id: b.id,
          name: b.chartAccount?.display_name || b.chartAccount?.account_detail || 'Unnamed',
          budgeted,
          spent,
          expected: expectedForCategory,
          overshoot,
          pctOver,
          color: b.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        };
      })
      .sort((a, b) => b.overshoot - a.overshoot)
      .slice(0, 4);

    let paceStatus;
    if (totalBudgetedMonthly === 0) {
      paceStatus = 'none';
    } else if (actualSpending > expectedSpending * 1.05) {
      paceStatus = 'over';
    } else if (actualSpending < expectedSpending * 0.85) {
      paceStatus = 'under';
    } else {
      paceStatus = 'on-track';
    }

    return {
      paceStatus,
      expectedSpending,
      actualSpending,
      projectedTotal,
      daysElapsed,
      daysInMonth,
      overPaceCategories,
    };
  }, [budgets, spendingByCategory, selectedMonth]);

  if (totalExpenseBudgeted === 0) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Spending Pace</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center justify-center h-48 text-sm text-slate-400">
            Add budget categories to see your spending pace
          </div>
        </CardContent>
      </Card>
    );
  }

  const monthProgress = (daysElapsed / daysInMonth) * 100;
  const spendingProgress = expectedSpending > 0 ? (actualSpending / expectedSpending) * 100 : 0;
  const projectedVsBudget = totalExpenseBudgeted > 0 ? ((projectedTotal - totalExpenseBudgeted) / totalExpenseBudgeted) * 100 : 0;

  const statusConfig = {
    'over': {
      icon: TrendingUp,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      barColor: '#ef4444',
      label: 'Spending too fast',
      description: `You're ahead of pace by ${formatCurrency(actualSpending - expectedSpending)}`,
    },
    'under': {
      icon: TrendingDown,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      barColor: '#22c55e',
      label: 'Spending slower than budget',
      description: `You're behind pace by ${formatCurrency(expectedSpending - actualSpending)}`,
    },
    'on-track': {
      icon: Minus,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      barColor: '#52A5CE',
      label: 'On track',
      description: `Your spending pace matches your budget`,
    },
    'none': {
      icon: Gauge,
      color: 'text-slate-400',
      bgColor: 'bg-slate-50',
      barColor: '#94a3b8',
      label: 'No budget set',
      description: 'Set expense budgets to track pace',
    },
  };

  const config = statusConfig[paceStatus];
  const StatusIcon = config.icon;

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Spending Pace</p>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {/* Status badge */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={`flex items-center gap-2 rounded-lg ${config.bgColor} px-3 py-2`}
        >
          <StatusIcon className={`h-4 w-4 ${config.color}`} />
          <span className={`text-xs font-semibold ${config.color}`}>{config.label}</span>
        </motion.div>

        {/* Dual progress bars: month timeline vs spending */}
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
              <span>Month elapsed</span>
              <span className="tabular-nums">{daysElapsed} of {daysInMonth} days</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-slate-300 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${monthProgress}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
              <span>Spending vs expected</span>
              <span className="tabular-nums">
                {formatCurrency(actualSpending)} / {formatCurrency(expectedSpending)}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden relative">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: config.barColor }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(spendingProgress, 100)}%` }}
                transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
              />
              {/* Expected pace marker */}
              <div
                className="absolute top-0 h-full w-0.5 bg-slate-400"
                style={{ left: `${monthProgress}%` }}
                title="Expected pace"
              />
            </div>
          </div>
        </div>

        {/* Projected total */}
        <div className="flex items-center justify-between border-t pt-2.5">
          <div>
            <p className="text-[10px] text-slate-500">Projected month-end spend</p>
            <p className={`text-base font-semibold tabular-nums ${projectedTotal > totalExpenseBudgeted ? 'text-red-600' : 'text-slate-900'}`}>
              {formatCurrency(projectedTotal)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-500">Budget</p>
            <p className="text-base font-semibold tabular-nums text-slate-700">{formatCurrency(totalExpenseBudgeted)}</p>
          </div>
        </div>

        {projectedTotal > totalExpenseBudgeted && (
          <div className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-1.5">
            <span className="text-[11px] text-red-600 font-medium">Projected to exceed by</span>
            <span className="text-xs font-bold tabular-nums text-red-600">
              {formatCurrency(projectedTotal - totalExpenseBudgeted)}
            </span>
          </div>
        )}

        {/* Categories over pace */}
        {overPaceCategories.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Categories ahead of pace</p>
            {overPaceCategories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-slate-700 truncate">{cat.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-500 tabular-nums">
                    {formatCurrency(cat.spent)} / {formatCurrency(cat.budgeted)}
                  </span>
                  <span className="text-red-600 font-medium tabular-nums">
                    +{Math.round(cat.pctOver)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

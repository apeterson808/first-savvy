import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { format } from 'date-fns';

function formatCurrencyDetailed(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function MetricSlot({ label, value, sublabel, valueClassName = 'text-slate-900', icon }) {
  return (
    <div className="flex items-start gap-1.5 min-w-0">
      {icon && <div className="flex-shrink-0 mt-[3px]">{icon}</div>}
      <div className="min-w-0">
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide whitespace-nowrap">{label}</div>
        <div className={`text-base font-bold tabular-nums whitespace-nowrap ${valueClassName}`}>{value}</div>
        <div className="text-[10px] text-slate-500 tabular-nums whitespace-nowrap h-[14px]">{sublabel || ''}</div>
      </div>
    </div>
  );
}

export default function BudgetSummaryBanner({
  hoveredCategory,
  totalIncomeActual,
  totalIncomeBudgeted,
  totalExpenseActual,
  totalExpenseBudgeted,
  monthStart,
  monthEnd,
}) {
  const remaining = hoveredCategory
    ? hoveredCategory.budgeted - hoveredCategory.spent
    : totalExpenseBudgeted - totalExpenseActual;
  const remainingPositive = remaining >= 0;
  const pctUsed = totalExpenseBudgeted > 0
    ? Math.min((totalExpenseActual / totalExpenseBudgeted) * 100, 999.9).toFixed(0)
    : '0';

  return (
    <Card className="shadow-sm border-slate-200 bg-white overflow-hidden">
      <CardContent className="p-3 md:p-4 min-h-[76px]">
        <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-1 items-center">
          {/* Left: title + subtitle (always 2 lines) */}
          <div className="min-w-0 flex items-center gap-2">
            {hoveredCategory && (
              <div className="w-3 h-3 rounded flex-shrink-0" style={{ backgroundColor: hoveredCategory.color }} />
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">
                {hoveredCategory ? hoveredCategory.name : 'Budget Overview'}
              </h3>
              <p className="text-[10px] text-slate-500 whitespace-nowrap h-[14px]">
                {hoveredCategory
                  ? `${((hoveredCategory.spent / hoveredCategory.budgeted) * 100).toFixed(1)}% used`
                  : `${format(monthStart, 'MMM d')} - ${format(monthEnd, 'MMM d, yyyy')}`}
              </p>
            </div>
          </div>

          {/* Right: 3 metric slots, always 3 lines each */}
          <div className="flex items-center justify-end gap-4 md:gap-6 overflow-hidden">
            {hoveredCategory ? (
              <>
                <MetricSlot
                  label="Budgeted"
                  value={formatCurrencyDetailed(hoveredCategory.budgeted)}
                  sublabel="/ month"
                />
                <MetricSlot
                  label="Actual"
                  value={formatCurrencyDetailed(hoveredCategory.spent)}
                  sublabel={`${((hoveredCategory.spent / hoveredCategory.budgeted) * 100).toFixed(1)}% used`}
                />
                <div className="border-l pl-4 md:pl-6">
                  <MetricSlot
                    label="Remaining"
                    value={`${remainingPositive ? '+' : '-'}${formatCurrencyDetailed(Math.abs(remaining))}`}
                    sublabel={remainingPositive ? 'under budget' : 'over budget'}
                    valueClassName={remainingPositive ? 'text-green-600' : 'text-red-600'}
                  />
                </div>
              </>
            ) : (
              <>
                <MetricSlot
                  label="Income"
                  value={formatCurrencyDetailed(totalIncomeActual)}
                  sublabel={`of ${formatCurrencyDetailed(totalIncomeBudgeted)}`}
                  icon={<TrendingUp className="w-3 h-3 text-green-600" />}
                />
                <MetricSlot
                  label="Expenses"
                  value={formatCurrencyDetailed(totalExpenseActual)}
                  sublabel={`of ${formatCurrencyDetailed(totalExpenseBudgeted)}`}
                  icon={<TrendingDown className="w-3 h-3 text-red-600" />}
                />
                <div className="border-l pl-4 md:pl-6">
                  <MetricSlot
                    label="Remaining"
                    value={`${remainingPositive ? '+' : '-'}${formatCurrencyDetailed(Math.abs(remaining))}`}
                    sublabel={`${pctUsed}% of budget used`}
                    valueClassName={remainingPositive ? 'text-green-600' : 'text-red-600'}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

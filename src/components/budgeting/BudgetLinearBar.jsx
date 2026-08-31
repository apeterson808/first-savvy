import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { format } from 'date-fns';
import { convertCadence } from '@/utils/cadenceUtils';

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
  '#AFAB23'
];

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexToTint(hex, amount = 0.88) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const tint = (channel) => Math.round(channel + (255 - channel) * amount).toString(16).padStart(2, '0');
  return `#${tint(r)}${tint(g)}${tint(b)}`;
}

const BAR_HEIGHT = 16;
const BAR_GAP = 2;

export default function BudgetLinearBar({
  budgets,
  spendingByCategory,
  incomeByCategory,
  activeView,
  onHoverChange,
  hoveredCategory,
  totalIncomeActual,
  totalIncomeBudgeted: totalIncomeBudgetedProp,
  totalExpenseActual,
  totalExpenseBudgeted: totalExpenseBudgetedProp,
  monthStart,
  monthEnd,
}) {
  const [activeIndex, setActiveIndex] = useState(null);
  const [activeIncomeIndex, setActiveIncomeIndex] = useState(null);
  const [hoveringOverflow, setHoveringOverflow] = useState(false);
  const [hoveringSurplus, setHoveringSurplus] = useState(false);
  const [hoveringIncomeSliver, setHoveringIncomeSliver] = useState(false);

  const incomeBudgets = budgets.filter(b => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter(b => b.chartAccount?.class === 'expense');

  // Expense segments: size by max(budgeted, actual) so over-budget categories expand
  const expenseChartData = expenseBudgets
    .map((budget, index) => {
      const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
      const spent = spendingByCategory[budget.chart_account_id] || 0;
      const segmentWidth = Math.max(budgeted, spent);
      return {
        name: budget.chartAccount?.display_name || budget.chartAccount?.account_detail || 'Uncategorized',
        budgeted,
        spent,
        segmentWidth,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length]
      };
    })
    .filter(item => item.segmentWidth > 0)
    .sort((a, b) => b.segmentWidth - a.segmentWidth);

  const totalExpenseExpanded = expenseChartData.reduce((sum, item) => sum + item.segmentWidth, 0);

  // Income data
  const incomeChartData = incomeBudgets
    .map((budget, index) => {
      const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
      const earned = incomeByCategory[budget.chart_account_id] || 0;
      return {
        name: budget.chartAccount?.display_name || budget.chartAccount?.account_detail || 'Uncategorized',
        budgeted,
        earned,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length]
      };
    })
    .filter(item => item.budgeted > 0 && item.earned > 0)
    .sort((a, b) => b.earned - a.earned);

  const totalIncomeBudgeted = incomeBudgets.reduce((sum, budget) => {
    const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
    return sum + budgeted;
  }, 0);
  const totalIncomeEarned = incomeChartData.reduce((sum, item) => sum + item.earned, 0);
  const incomeRemaining = Math.max(0, totalIncomeBudgeted - totalIncomeEarned);

  // Shared scale: both bars span the larger of total income budgeted or total expanded expenses
  const totalScale = Math.max(totalIncomeBudgeted, totalExpenseExpanded, 1);

  const incomeBudgetPct = totalScale > 0 ? (totalIncomeBudgeted / totalScale) * 100 : 0;
  const expenseExpandedPct = totalScale > 0 ? (totalExpenseExpanded / totalScale) * 100 : 0;

  const hasOverflow = totalExpenseExpanded > totalIncomeBudgeted && totalExpenseExpanded > 0;
  const overflowAmount = hasOverflow ? totalExpenseExpanded - totalIncomeBudgeted : 0;
  const overflowPct = totalScale > 0 ? (overflowAmount / totalScale) * 100 : 0;

  const hasSurplus = totalIncomeBudgeted > totalExpenseExpanded && totalIncomeBudgeted > 0;
  const surplusAmount = hasSurplus ? totalIncomeBudgeted - totalExpenseExpanded : 0;
  const surplusPct = totalScale > 0 ? (surplusAmount / totalScale) * 100 : 0;

  // Build hover items
  const activeExpenseItem = activeIndex !== null
    ? expenseChartData[activeIndex]
    : null;

  const activeIncomeItem = activeIncomeIndex !== null && activeIncomeIndex !== 'remaining'
    ? { ...incomeChartData[activeIncomeIndex], spent: incomeChartData[activeIncomeIndex]?.earned }
    : activeIncomeIndex === 'remaining'
      ? { name: 'Unearned Income', budgeted: totalIncomeBudgeted, spent: totalIncomeEarned, earned: totalIncomeEarned, color: '#cbd5e1' }
      : null;

  const overflowItem = hoveringOverflow
    ? { name: 'Income Shortfall', budgeted: totalIncomeBudgeted, spent: totalExpenseExpanded, color: '#ef4444', isOverflow: true }
    : null;

  const surplusHoverItem = hoveringSurplus
    ? { name: 'Surplus Income', budgeted: surplusAmount, spent: 0, color: '#86efac', isSurplus: true }
    : null;

  const incomeSliverItem = hoveringIncomeSliver
    ? { name: 'Income', budgeted: totalIncomeBudgeted, spent: totalIncomeEarned, earned: totalIncomeEarned, color: '#22c55e' }
    : null;

  useEffect(() => {
    if (onHoverChange) {
      if (activeExpenseItem) {
        onHoverChange(activeExpenseItem);
      } else if (activeIncomeItem) {
        onHoverChange(activeIncomeItem);
      } else if (overflowItem) {
        onHoverChange(overflowItem);
      } else if (surplusHoverItem) {
        onHoverChange(surplusHoverItem);
      } else if (incomeSliverItem) {
        onHoverChange(incomeSliverItem);
      } else {
        onHoverChange(null);
      }
    }
  }, [activeExpenseItem, activeIncomeItem, overflowItem, surplusHoverItem, incomeSliverItem, onHoverChange]);

  // Empty state: no budgets at all
  if (expenseChartData.length === 0 && totalIncomeBudgeted === 0) {
    return (
      <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
        <div className="p-4">
          <div className="relative flex bg-slate-100 rounded" style={{ height: BAR_HEIGHT, marginBottom: BAR_GAP }} />
          <div className="relative flex bg-slate-100 rounded" style={{ height: BAR_HEIGHT }} />
        </div>
      </Card>
    );
  }

  const totalIncomeForPercentage = totalIncomeBudgeted > 0 ? totalIncomeBudgeted : totalIncomeEarned;

  return (
    <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
      <div className="p-4">
        {/* === INCOME BAR (top) === */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT, marginBottom: BAR_GAP }}>
          {/* Income background zones */}
          <div
            className="absolute top-0 left-0 h-full bg-green-50"
            style={{ width: `${incomeBudgetPct}%` }}
            onMouseEnter={() => setHoveringIncomeSliver(true)}
            onMouseLeave={() => setHoveringIncomeSliver(false)}
          />
          {hasOverflow && (
            <div
              className="absolute top-0 bg-red-100 cursor-pointer"
              style={{ left: `${incomeBudgetPct}%`, width: `${overflowPct}%`, height: '100%' }}
              onMouseEnter={() => setHoveringOverflow(true)}
              onMouseLeave={() => setHoveringOverflow(false)}
            >
              {overflowPct > 6 && (
                <div className="absolute inset-0 flex items-center justify-center text-red-600 text-[10px] font-semibold px-1">
                  <span className="truncate">Shortfall</span>
                </div>
              )}
            </div>
          )}
          {hasSurplus && surplusPct > 0 && (
            <div
              className="absolute top-0 bg-green-100/60 cursor-pointer"
              style={{ left: `${expenseExpandedPct}%`, width: `${surplusPct}%`, height: '100%' }}
              onMouseEnter={() => setHoveringSurplus(true)}
              onMouseLeave={() => setHoveringSurplus(false)}
            >
              {surplusPct > 6 && (
                <div className="absolute inset-0 flex items-center justify-center text-green-700 text-[10px] font-semibold px-1">
                  <span className="truncate">Surplus</span>
                </div>
              )}
            </div>
          )}
          {/* Income category segments */}
          {incomeChartData.length > 0 && (
            <div className="absolute top-0 left-0 flex" style={{ height: '100%', width: `${incomeBudgetPct}%` }}>
              {incomeChartData.map((item, index) => {
                const pct = totalIncomeForPercentage > 0 ? (item.earned / totalIncomeForPercentage) * 100 : 0;
                return (
                  <div
                    key={index}
                    className="relative transition-all duration-200 cursor-pointer"
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor: hexToRgba(item.color, 0.6),
                      opacity: activeIncomeIndex === null || activeIncomeIndex === index ? 1 : 0.4,
                    }}
                    onMouseEnter={() => { setActiveIncomeIndex(index); setHoveringIncomeSliver(false); }}
                    onMouseLeave={() => setActiveIncomeIndex(null)}
                  >
                    {pct > 10 && (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white px-1">
                        <span className="truncate">{item.name}</span>
                      </div>
                    )}
                  </div>
                );
              })}
              {incomeRemaining > 0 && (
                <div
                  className="relative bg-slate-200/60 transition-all duration-200 cursor-pointer"
                  style={{
                    width: `${totalIncomeForPercentage > 0 ? (incomeRemaining / totalIncomeForPercentage) * 100 : 0}%`,
                    height: '100%',
                    opacity: activeIncomeIndex === null || activeIncomeIndex === 'remaining' ? 1 : 0.4,
                  }}
                  onMouseEnter={() => { setActiveIncomeIndex('remaining'); setHoveringIncomeSliver(false); }}
                  onMouseLeave={() => setActiveIncomeIndex(null)}
                />
              )}
            </div>
          )}
        </div>

        {/* === EXPENSE BAR (bottom) === */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT }}>
          {/* Opaque backing */}
          <div
            className="absolute top-0 left-0 bg-white"
            style={{ height: '100%', width: `${expenseExpandedPct}%` }}
          />
          <div className="absolute top-0 left-0 flex gap-0.5" style={{ height: '100%', width: `${expenseExpandedPct}%` }}>
            {expenseChartData.map((item, index) => {
              const pctOfExpense = totalExpenseExpanded > 0 ? (item.segmentWidth / totalExpenseExpanded) * 100 : 0;
              const spentPct = item.segmentWidth > 0 ? Math.min((item.spent / item.segmentWidth) * 100, 100) : 0;
              const isOverBudget = item.spent > item.budgeted;
              return (
                <div
                  key={index}
                  className="relative group transition-all duration-200 cursor-pointer overflow-hidden"
                  style={{
                    width: `${pctOfExpense}%`,
                    height: '100%',
                    backgroundColor: hexToTint(item.color),
                    opacity: activeIndex === null || activeIndex === index ? 1 : 0.4,
                    transform: activeIndex === index ? 'scaleY(1.05)' : 'scaleY(1)',
                    zIndex: activeIndex === index ? 10 : 1,
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-300"
                    style={{ width: `${spentPct}%`, backgroundColor: item.color }}
                  />
                  {isOverBudget && (
                    <div className="absolute inset-y-0 right-0 w-1 bg-red-500 z-20" title="Over budget" />
                  )}
                  {pctOfExpense > 8 && (
                    <div
                      className="absolute inset-0 z-10 flex items-center justify-center px-1 text-[10px] font-semibold"
                      style={{
                        color: item.color,
                        backgroundImage: `linear-gradient(to right, #fff ${spentPct}%, ${item.color} ${spentPct}%)`,
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        filter: spentPct > 0 ? 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' : 'none',
                      }}
                    >
                      <span className="truncate">{item.name}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Summary row */}
        <div className="mt-3 min-h-[60px]">
          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-1 items-center">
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
                      value={`${(hoveredCategory.budgeted - hoveredCategory.spent) >= 0 ? '+' : '-'}${formatCurrencyDetailed(Math.abs(hoveredCategory.budgeted - hoveredCategory.spent))}`}
                      sublabel={(hoveredCategory.budgeted - hoveredCategory.spent) >= 0 ? 'under budget' : 'over budget'}
                      valueClassName={(hoveredCategory.budgeted - hoveredCategory.spent) >= 0 ? 'text-green-600' : 'text-red-600'}
                    />
                  </div>
                </>
              ) : (
                <>
                  <MetricSlot
                    label="Income"
                    value={formatCurrencyDetailed(totalIncomeActual)}
                    sublabel={`of ${formatCurrencyDetailed(totalIncomeBudgetedProp)}`}
                    icon={<TrendingUp className="w-3 h-3 text-green-600" />}
                  />
                  <MetricSlot
                    label="Expenses"
                    value={formatCurrencyDetailed(totalExpenseActual)}
                    sublabel={`of ${formatCurrencyDetailed(totalExpenseBudgetedProp)}`}
                    icon={<TrendingDown className="w-3 h-3 text-red-600" />}
                  />
                  <div className="border-l pl-4 md:pl-6">
                    <MetricSlot
                      label="Remaining"
                      value={`${(totalExpenseBudgetedProp - totalExpenseActual) >= 0 ? '+' : '-'}${formatCurrencyDetailed(Math.abs(totalExpenseBudgetedProp - totalExpenseActual))}`}
                      sublabel={`${totalExpenseBudgetedProp > 0 ? Math.min((totalExpenseActual / totalExpenseBudgetedProp) * 100, 999.9).toFixed(0) : '0'}% of budget used`}
                      valueClassName={(totalExpenseBudgetedProp - totalExpenseActual) >= 0 ? 'text-green-600' : 'text-red-600'}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

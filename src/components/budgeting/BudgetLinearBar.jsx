import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { convertCadence } from '@/utils/cadenceUtils';
import { startOfMonth, endOfMonth, differenceInDays } from 'date-fns';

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

const INCOME_BAR_HEIGHT = 44;
const EXPENSE_BAR_HEIGHT = 28;
const INCOME_SLIVER_HEIGHT = INCOME_BAR_HEIGHT - EXPENSE_BAR_HEIGHT;

export default function BudgetLinearBar({ budgets, spendingByCategory, incomeByCategory, activeView, onHoverChange }) {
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

  // Shared scale: the wrapper spans the larger of total income budgeted or total expanded expenses
  const totalScale = Math.max(totalIncomeBudgeted, totalExpenseExpanded, 1);

  const incomeBudgetPct = totalScale > 0 ? (totalIncomeBudgeted / totalScale) * 100 : 0;
  const expenseExpandedPct = totalScale > 0 ? (totalExpenseExpanded / totalScale) * 100 : 0;

  const hasOverflow = totalExpenseExpanded > totalIncomeBudgeted && totalExpenseExpanded > 0;
  const overflowAmount = hasOverflow ? totalExpenseExpanded - totalIncomeBudgeted : 0;
  const overflowPct = totalScale > 0 ? (overflowAmount / totalScale) * 100 : 0;

  const hasSurplus = totalIncomeBudgeted > totalExpenseExpanded && totalIncomeBudgeted > 0;
  const surplusAmount = hasSurplus ? totalIncomeBudgeted - totalExpenseExpanded : 0;
  const surplusPct = totalScale > 0 ? (surplusAmount / totalScale) * 100 : 0;

  // Month progress
  const now = new Date();
  const monthStartDate = startOfMonth(now);
  const monthEndDate = endOfMonth(now);
  const totalDaysInMonth = differenceInDays(monthEndDate, monthStartDate) + 1;
  const daysPassed = differenceInDays(now, monthStartDate) + 1;
  const monthProgressPercentage = (daysPassed / totalDaysInMonth) * 100;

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
          <div className="relative flex bg-slate-100 rounded" style={{ height: INCOME_BAR_HEIGHT }}>
            <div
              className="absolute top-0 h-full w-0.5 bg-slate-500 z-30 opacity-70"
              style={{ left: `${monthProgressPercentage}%` }}
              title={`${daysPassed} of ${totalDaysInMonth} days through the month`}
            />
          </div>
        </div>
      </Card>
    );
  }

  const totalIncomeForPercentage = totalIncomeBudgeted > 0 ? totalIncomeBudgeted : totalIncomeEarned;

  return (
    <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
      <div className="p-4">
        <div className="relative flex rounded overflow-hidden" style={{ height: INCOME_BAR_HEIGHT }}>
          {/* === INCOME WRAPPER BACKGROUND === */}
          {/* Normal income zone (up to budgeted income) */}
          <div
            className="absolute top-0 left-0 h-full bg-green-50"
            style={{ width: `${incomeBudgetPct}%` }}
            onMouseEnter={() => setHoveringIncomeSliver(true)}
            onMouseLeave={() => setHoveringIncomeSliver(false)}
          />
          {/* Red overflow zone (beyond budgeted income, if expenses push past it) */}
          {hasOverflow && (
            <div
              className="absolute top-0 bg-red-100 cursor-pointer"
              style={{
                left: `${incomeBudgetPct}%`,
                width: `${overflowPct}%`,
                height: '100%',
              }}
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
          {/* Surplus zone (income exceeds expenses - lighter green) */}
          {hasSurplus && surplusPct > 0 && (
            <div
              className="absolute top-0 bg-green-100/60 cursor-pointer"
              style={{
                left: `${expenseExpandedPct}%`,
                width: `${surplusPct}%`,
                height: '100%',
              }}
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

          {/* === INCOME CATEGORY SEGMENTS (top sliver) === */}
          {incomeChartData.length > 0 && (
            <div className="absolute top-0 left-0 flex" style={{ height: INCOME_SLIVER_HEIGHT, width: `${incomeBudgetPct}%` }}>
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
                      <div className="absolute inset-0 flex items-center justify-center text-[9px] font-medium text-white px-1">
                        <span className="truncate">{item.name}</span>
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Unearned income remaining segment */}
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

          {/* Opaque backing so the income wrapper background doesn't bleed through expense segments */}
          <div
            className="absolute bottom-0 left-0 bg-white"
            style={{ height: EXPENSE_BAR_HEIGHT, width: `${expenseExpandedPct}%`, zIndex: 5 }}
          />

          {/* === EXPENSE SEGMENTS (nested inside, aligned at bottom) === */}
          <div className="absolute bottom-0 left-0 flex gap-0.5" style={{ height: EXPENSE_BAR_HEIGHT, width: `${expenseExpandedPct}%`, zIndex: 6 }}>
            {expenseChartData.map((item, index) => {
              const pctOfExpense = totalExpenseExpanded > 0 ? (item.segmentWidth / totalExpenseExpanded) * 100 : 0;
              const spentPct = item.segmentWidth > 0 ? Math.min((item.spent / item.segmentWidth) * 100, 100) : 0;
              const isOverBudget = item.spent > item.budgeted;
              return (
                <div
                  key={index}
                  className="relative group transition-all duration-200 cursor-pointer rounded-sm overflow-hidden"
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
                  {/* Solid fill representing actual spending */}
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-300"
                    style={{
                      width: `${spentPct}%`,
                      backgroundColor: item.color,
                    }}
                  />
                  {/* Over-budget indicator stripe */}
                  {isOverBudget && (
                    <div
                      className="absolute inset-y-0 right-0 w-1 bg-red-500 z-20"
                      title="Over budget"
                    />
                  )}
                  {pctOfExpense > 8 && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center px-1 text-xs font-medium text-slate-700">
                      <span className="truncate" style={{ color: item.color }}>{item.name}</span>
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden flex items-center justify-center"
                        style={{ width: `${spentPct}%` }}
                      >
                        <span
                          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap"
                          style={{ color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}
                        >
                          {item.name}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Income budget boundary line */}
          {totalIncomeBudgeted > 0 && totalExpenseExpanded > 0 && totalIncomeBudgeted !== totalExpenseExpanded && (
            <div
              className="absolute top-0 h-full w-px bg-slate-400/50"
              style={{ left: `${incomeBudgetPct}%`, zIndex: 25 }}
            />
          )}

          {/* Month progress line */}
          <div
            className="absolute top-0 h-full w-0.5 bg-slate-500 z-30 opacity-70"
            style={{ left: `${monthProgressPercentage}%` }}
            title={`${daysPassed} of ${totalDaysInMonth} days through the month`}
          />
        </div>

        {/* Legend row */}
        <div className="flex items-center gap-4 mt-2 flex-wrap text-[10px] text-slate-500">
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-sm bg-green-50 border border-green-200" />
            <span>Income Budget</span>
          </div>
          {incomeChartData.length > 0 && (
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-sm bg-green-400/60" />
              <span>Income Earned</span>
            </div>
          )}
          {hasOverflow && (
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-sm bg-red-100 border border-red-200" />
              <span className="text-red-600 font-medium">Income Shortfall</span>
            </div>
          )}
          {hasSurplus && (
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-sm bg-green-100/60 border border-green-200" />
              <span className="text-green-700 font-medium">Surplus</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-sm bg-slate-200" />
            <span>Expense Segments</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

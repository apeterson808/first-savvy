import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Card } from '@/components/ui/card';
import { convertCadence } from '@/utils/cadenceUtils';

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

function hexToTint(hex, amount = 0.88) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const tint = (channel) => Math.round(channel + (255 - channel) * amount).toString(16).padStart(2, '0');
  return `#${tint(r)}${tint(g)}${tint(b)}`;
}

export default function BudgetAllocationRing({
  budgets,
  spendingByCategory,
  incomeByCategory,
  onHoverChange,
  hoveredCategory,
  totalIncomeActual,
  totalIncomeBudgeted: totalIncomeBudgetedProp,
  totalExpenseActual,
  totalExpenseBudgeted: totalExpenseBudgetedProp,
}) {
  const [activeSegment, setActiveSegment] = useState(null);

  const incomeBudgets = budgets.filter((b) => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter((b) => b.chartAccount?.class === 'expense');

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
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        kind: 'expense',
      };
    })
    .filter((item) => item.segmentWidth > 0)
    .sort((a, b) => b.segmentWidth - a.segmentWidth);

  const totalExpenseExpanded = expenseChartData.reduce((sum, item) => sum + item.segmentWidth, 0);

  const incomeChartData = incomeBudgets
    .map((budget, index) => {
      const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
      const earned = incomeByCategory[budget.chart_account_id] || 0;
      return {
        name: budget.chartAccount?.display_name || budget.chartAccount?.account_detail || 'Uncategorized',
        budgeted,
        earned,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        kind: 'income',
      };
    })
    .filter((item) => item.budgeted > 0)
    .sort((a, b) => b.budgeted - a.budgeted);

  const totalIncomeBudgeted = incomeBudgets.reduce((sum, budget) => {
    const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
    return sum + budgeted;
  }, 0);

  const totalScale = Math.max(totalIncomeBudgeted, totalExpenseExpanded, 1);

  // For the donut, each ring's segments are proportional to the shared scale
  // so the two rings are directly comparable.
  // We use value = segmentWidth (for expenses) or budgeted (for income)
  // and render a second "actual" pie on top for the fill.

  // Expense ring: outer ring
  const expenseRingData = expenseChartData.map((item) => ({
    name: item.name,
    value: item.segmentWidth,
    color: item.color,
    budgeted: item.budgeted,
    spent: item.spent,
    kind: 'expense',
    isOverBudget: item.spent > item.budgeted,
  }));

  // Income ring: inner ring
  const incomeRingData = incomeChartData.map((item) => ({
    name: item.name,
    value: item.budgeted,
    color: item.color,
    budgeted: item.budgeted,
    spent: item.earned,
    kind: 'income',
    isOverBudget: false,
  }));

  // Actual fill data (the "darker" portion showing actual earned/spent)
  const expenseActualData = expenseChartData.map((item) => ({
    name: item.name,
    value: Math.min(item.spent, item.segmentWidth),
    color: item.color,
  }));

  const incomeActualData = incomeChartData.map((item) => ({
    name: item.name,
    value: Math.min(item.earned, item.budgeted),
    color: item.color,
  }));

  useEffect(() => {
    if (onHoverChange) {
      if (activeSegment) {
        onHoverChange(activeSegment);
      } else {
        onHoverChange(null);
      }
    }
  }, [activeSegment, onHoverChange]);

  const hasData = expenseRingData.length > 0 || incomeRingData.length > 0;

  if (!hasData) {
    return (
      <Card className="shadow-sm border-slate-200 bg-white">
        <div className="p-4">
          <div className="flex items-center justify-center h-[200px] text-sm text-slate-400">
            Add budget categories to see allocation
          </div>
        </div>
      </Card>
    );
  }

  const activeItem = activeSegment || hoveredCategory;

  return (
    <Card className="shadow-sm border-slate-200 bg-white">
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-medium text-slate-500">Allocation Overview</span>
          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full border border-slate-300 bg-white" />
              Income
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300" />
              Expenses
            </span>
          </div>
        </div>

        <div
          className="h-[220px] relative"
          onMouseLeave={() => setActiveSegment(null)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              {/* Expense ring (outer) - budgeted/tinted */}
              <Pie
                data={expenseRingData}
                cx="50%"
                cy="50%"
                innerRadius={72}
                outerRadius={100}
                paddingAngle={1.5}
                cornerRadius={3}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, index) => setActiveSegment(expenseRingData[index])}
              >
                {expenseRingData.map((entry, index) => (
                  <Cell
                    key={`expense-${index}`}
                    fill={hexToTint(entry.color)}
                    opacity={activeSegment === null || activeSegment.name === entry.name ? 1 : 0.35}
                    stroke={entry.isOverBudget ? '#ef4444' : 'none'}
                    strokeWidth={entry.isOverBudget ? 2 : 0}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                  />
                ))}
              </Pie>

              {/* Expense ring (outer) - actual spent fill */}
              <Pie
                data={expenseActualData}
                cx="50%"
                cy="50%"
                innerRadius={72}
                outerRadius={100}
                paddingAngle={1.5}
                cornerRadius={3}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, index) => setActiveSegment(expenseRingData[index])}
              >
                {expenseActualData.map((entry, index) => (
                  <Cell
                    key={`expense-actual-${index}`}
                    fill={entry.color}
                    opacity={activeSegment === null || activeSegment.name === entry.name ? 1 : 0.35}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                  />
                ))}
              </Pie>

              {/* Income ring (inner) - budgeted/tinted */}
              <Pie
                data={incomeRingData}
                cx="50%"
                cy="50%"
                innerRadius={38}
                outerRadius={66}
                paddingAngle={1.5}
                cornerRadius={3}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, index) => setActiveSegment(incomeRingData[index])}
              >
                {incomeRingData.map((entry, index) => (
                  <Cell
                    key={`income-${index}`}
                    fill={hexToTint(entry.color)}
                    opacity={activeSegment === null || activeSegment.name === entry.name ? 1 : 0.35}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                  />
                ))}
              </Pie>

              {/* Income ring (inner) - actual earned fill */}
              <Pie
                data={incomeActualData}
                cx="50%"
                cy="50%"
                innerRadius={38}
                outerRadius={66}
                paddingAngle={1.5}
                cornerRadius={3}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, index) => setActiveSegment(incomeRingData[index])}
              >
                {incomeActualData.map((entry, index) => (
                  <Cell
                    key={`income-actual-${index}`}
                    fill={entry.color}
                    opacity={activeSegment === null || activeSegment.name === entry.name ? 1 : 0.35}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          {/* Center label */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              {activeItem ? (
                <>
                  <p className="text-sm font-semibold text-slate-900 truncate max-w-[120px]">
                    {activeItem.name}
                  </p>
                  <p className="text-xs tabular-nums text-slate-600 mt-0.5">
                    {formatCurrencyDetailed(activeItem.spent)} of {formatCurrencyDetailed(activeItem.budgeted)}
                  </p>
                  <p
                    className={`text-[10px] font-semibold tabular-nums mt-0.5 ${
                      activeItem.budgeted - activeItem.spent >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {activeItem.budgeted - activeItem.spent >= 0
                      ? `${formatCurrency(activeItem.budgeted - activeItem.spent)} left`
                      : `${formatCurrency(Math.abs(activeItem.budgeted - activeItem.spent))} over`}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-900">
                    {formatCurrency(totalIncomeBudgetedProp)}
                  </p>
                  <p className="text-[10px] text-slate-500">Income Budget</p>
                  <p className="text-sm font-semibold text-slate-700 mt-1">
                    {formatCurrency(totalExpenseBudgetedProp)}
                  </p>
                  <p className="text-[10px] text-slate-500">Expense Budget</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Summary line - mirrors the bar chart's summary */}
        <div className="mt-2 flex items-center gap-2 min-h-[24px]">
          {activeItem ? (
            <>
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: activeItem.color }} />
              <span className="text-sm font-medium text-slate-900 truncate">{activeItem.name}</span>
              <span className="text-sm tabular-nums text-slate-500 whitespace-nowrap">
                {formatCurrencyDetailed(activeItem.spent)} of {formatCurrencyDetailed(activeItem.budgeted)}
              </span>
              <span
                className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                  activeItem.budgeted - activeItem.spent >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {activeItem.budgeted - activeItem.spent >= 0
                  ? `${formatCurrency(activeItem.budgeted - activeItem.spent)} left`
                  : `${formatCurrency(Math.abs(activeItem.budgeted - activeItem.spent))} over`}
              </span>
            </>
          ) : (
            <span
              className={`text-sm font-semibold ${
                totalExpenseBudgetedProp - totalExpenseActual >= 0 ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {totalExpenseBudgetedProp - totalExpenseActual >= 0
                ? `${formatCurrency(totalExpenseBudgetedProp - totalExpenseActual)} left to spend this month`
                : `${formatCurrency(Math.abs(totalExpenseBudgetedProp - totalExpenseActual))} over budget`}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

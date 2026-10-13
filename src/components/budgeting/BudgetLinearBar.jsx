import React, { useState, useEffect, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { motion } from 'framer-motion';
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
  embedded = false,
  spendingOnlyMode = false,
  allIncomeCategories = [],
  allExpenseCategories = [],
}) {
  const [activeIndex, setActiveIndex] = useState(null);
  const [activeIncomeIndex, setActiveIncomeIndex] = useState(null);
  const [hoveringOverflow, setHoveringOverflow] = useState(false);
  const [hoveringSurplus, setHoveringSurplus] = useState(false);
  const [hoveringIncomeSliver, setHoveringIncomeSliver] = useState(false);

  // === Spending-only mode: build segments from actuals, not budgets ===
  const spendingExpenseChartData = useMemo(() => {
    return allExpenseCategories
      .filter((cat) => cat.is_active !== false && !cat.parent_account_id)
      .map((cat, index) => {
        const spent = spendingByCategory[cat.id] || 0;
        return {
          name: cat.display_name || 'Uncategorized',
          budgeted: 0,
          spent,
          segmentWidth: spent,
          color: cat.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        };
      })
      .filter((item) => item.segmentWidth > 0)
      .sort((a, b) => b.segmentWidth - a.segmentWidth);
  }, [allExpenseCategories, spendingByCategory]);

  const spendingIncomeChartData = useMemo(() => {
    return allIncomeCategories
      .filter((cat) => cat.is_active !== false && !cat.parent_account_id)
      .map((cat, index) => {
        const earned = incomeByCategory[cat.id] || 0;
        return {
          name: cat.display_name || 'Uncategorized',
          budgeted: 0,
          earned,
          segmentWidth: earned,
          color: cat.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        };
      })
      .filter((item) => item.earned > 0)
      .sort((a, b) => b.earned - a.earned);
  }, [allIncomeCategories, incomeByCategory]);

  const spendingTotalExpense = spendingExpenseChartData.reduce((sum, item) => sum + item.spent, 0);
  const spendingTotalIncome = spendingIncomeChartData.reduce((sum, item) => sum + item.earned, 0);
  const spendingScale = Math.max(spendingTotalIncome, spendingTotalExpense, 1);
  const spendingIncomePct = spendingScale > 0 ? (spendingTotalIncome / spendingScale) * 100 : 0;
  const spendingExpensePct = spendingScale > 0 ? (spendingTotalExpense / spendingScale) * 100 : 0;

  const spendingHasOverflow = spendingTotalExpense > spendingTotalIncome && spendingTotalExpense > 0;
  const spendingOverflowAmount = spendingHasOverflow ? spendingTotalExpense - spendingTotalIncome : 0;
  const spendingOverflowPct = spendingScale > 0 ? (spendingOverflowAmount / spendingScale) * 100 : 0;

  const spendingHasSurplus = spendingTotalIncome > spendingTotalExpense && spendingTotalIncome > 0;
  const spendingSurplusAmount = spendingHasSurplus ? spendingTotalIncome - spendingTotalExpense : 0;
  const spendingSurplusPct = spendingScale > 0 ? (spendingSurplusAmount / spendingScale) * 100 : 0;

  // === Budget mode (original logic) ===
  const incomeBudgets = budgets.filter(b => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter(b => b.chartAccount?.class === 'expense');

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
    .filter(item => item.budgeted > 0)
    .sort((a, b) => b.budgeted - a.budgeted);

  const totalIncomeBudgeted = incomeBudgets.reduce((sum, budget) => {
    const budgeted = convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly');
    return sum + budgeted;
  }, 0);
  const totalIncomeEarned = incomeChartData.reduce((sum, item) => sum + item.earned, 0);
  const totalScale = Math.max(totalIncomeBudgeted, totalExpenseExpanded, 1);

  const incomeBudgetPct = totalScale > 0 ? (totalIncomeBudgeted / totalScale) * 100 : 0;
  const expenseExpandedPct = totalScale > 0 ? (totalExpenseExpanded / totalScale) * 100 : 0;

  const hasOverflow = totalExpenseExpanded > totalIncomeBudgeted && totalExpenseExpanded > 0;
  const overflowAmount = hasOverflow ? totalExpenseExpanded - totalIncomeBudgeted : 0;
  const overflowPct = totalScale > 0 ? (overflowAmount / totalScale) * 100 : 0;

  const hasSurplus = totalIncomeBudgeted > totalExpenseExpanded && totalIncomeBudgeted > 0;
  const surplusAmount = hasSurplus ? totalIncomeBudgeted - totalExpenseExpanded : 0;
  const surplusPct = totalScale > 0 ? (surplusAmount / totalScale) * 100 : 0;

  // === Hover items ===
  const activeExpenseItem = activeIndex !== null
    ? expenseChartData[activeIndex]
    : null;

  const activeIncomeItem = activeIncomeIndex !== null && activeIncomeIndex !== 'remaining'
    ? { ...incomeChartData[activeIncomeIndex], spent: incomeChartData[activeIncomeIndex]?.earned }
    : activeIncomeIndex === 'remaining'
      ? { name: 'Unearned Income', budgeted: totalIncomeBudgeted, spent: totalIncomeEarned, earned: totalIncomeEarned, color: '#cbd5e1' }
      : null;

  const overflowItem = hoveringOverflow
    ? { name: spendingOnlyMode ? 'Over Income' : 'Income Shortfall', budgeted: totalIncomeBudgeted, spent: totalExpenseExpanded, color: '#ef4444', isOverflow: true }
    : null;

  const surplusHoverItem = hoveringSurplus
    ? { name: spendingOnlyMode ? 'Remaining' : 'Surplus Income', budgeted: surplusAmount, spent: 0, color: '#86efac', isSurplus: true }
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

  // === Empty state ===
  const isEmpty = spendingOnlyMode
    ? spendingExpenseChartData.length === 0 && spendingIncomeChartData.length === 0
    : expenseChartData.length === 0 && totalIncomeBudgeted === 0;

  if (isEmpty) {
    const content = (
      <div className={embedded ? '' : 'p-4'}>
        <div className="relative flex bg-slate-100 rounded" style={{ height: BAR_HEIGHT, marginBottom: BAR_GAP }} />
        <div className="relative flex bg-slate-100 rounded" style={{ height: BAR_HEIGHT }} />
      </div>
    );
    if (embedded) return content;
    return (
      <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
        {content}
      </Card>
    );
  }

  // === Spending-only render ===
  if (spendingOnlyMode) {
    const remaining = spendingTotalIncome - spendingTotalExpense;
    const cardContent = (
      <div className={embedded ? '' : 'p-4'}>
        {/* INCOME BAR (top) */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT, marginBottom: BAR_GAP }}>
          <div
            className="absolute top-0 left-0 bg-white"
            style={{ height: '100%', width: '100%' }}
            onMouseEnter={() => setHoveringIncomeSliver(true)}
            onMouseLeave={() => setHoveringIncomeSliver(false)}
          />
          {spendingHasOverflow && (
            <div
              className="absolute top-0 bg-red-100 cursor-pointer"
              style={{ left: `${spendingIncomePct}%`, width: `${spendingOverflowPct}%`, height: '100%' }}
              onMouseEnter={() => setHoveringOverflow(true)}
              onMouseLeave={() => setHoveringOverflow(false)}
            >
              {spendingOverflowPct > 6 && (
                <div className="absolute inset-0 flex items-center justify-center text-red-600 text-[10px] font-semibold px-1">
                  <span className="truncate">Over income</span>
                </div>
              )}
            </div>
          )}
          {spendingHasSurplus && spendingSurplusPct > 0 && (
            <div
              className="absolute top-0 bg-green-100/60 cursor-pointer"
              style={{ left: `${spendingExpensePct}%`, width: `${spendingSurplusPct}%`, height: '100%' }}
              onMouseEnter={() => setHoveringSurplus(true)}
              onMouseLeave={() => setHoveringSurplus(false)}
            >
              {spendingSurplusPct > 6 && (
                <div className="absolute inset-0 flex items-center justify-center text-green-700 text-[10px] font-semibold px-1">
                  <span className="truncate">Remaining</span>
                </div>
              )}
            </div>
          )}
          {spendingIncomeChartData.length > 0 && (
            <div className="absolute top-0 left-0 flex gap-0.5" style={{ height: '100%', width: `${spendingIncomePct}%` }}>
              {spendingIncomeChartData.map((item, index) => {
                const pct = spendingTotalIncome > 0 ? (item.earned / spendingTotalIncome) * 100 : 0;
                return (
                  <motion.div
                    key={index}
                    className="relative transition-all duration-200 cursor-pointer overflow-hidden"
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor: item.color,
                      opacity: activeIncomeIndex === null || activeIncomeIndex === index ? 1 : 0.4,
                    }}
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: `${pct}%`, opacity: activeIncomeIndex === null || activeIncomeIndex === index ? 1 : 0.4 }}
                    transition={{ duration: 0.5, ease: 'easeOut', delay: index * 0.06 }}
                    onMouseEnter={() => { setActiveIncomeIndex(index); setHoveringIncomeSliver(false); }}
                    onMouseLeave={() => setActiveIncomeIndex(null)}
                  >
                    {pct > 8 && (
                      <div
                        className="absolute inset-0 z-10 flex items-center justify-center px-1 text-[10px] font-semibold text-white"
                        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' }}
                      >
                        <span className="truncate">{item.name}</span>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* EXPENSE BAR (bottom) */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT }}>
          <div
            className="absolute top-0 left-0 bg-white"
            style={{ height: '100%', width: '100%' }}
          />
          <div className="absolute top-0 left-0 flex gap-0.5" style={{ height: '100%', width: '100%' }}>
            {spendingExpenseChartData.map((item, index) => {
              const pctOfExpense = spendingScale > 0 ? (item.spent / spendingScale) * 100 : 0;
              return (
                <motion.div
                  key={index}
                  className="relative group transition-all duration-200 cursor-pointer overflow-hidden"
                  style={{
                    width: `${pctOfExpense}%`,
                    height: '100%',
                    backgroundColor: item.color,
                    opacity: activeIndex === null || activeIndex === index ? 1 : 0.4,
                    transform: activeIndex === index ? 'scaleY(1.05)' : 'scaleY(1)',
                    zIndex: activeIndex === index ? 10 : 1,
                  }}
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: `${pctOfExpense}%`, opacity: activeIndex === null || activeIndex === index ? 1 : 0.4 }}
                  transition={{ duration: 0.5, ease: 'easeOut', delay: 0.2 + index * 0.06 }}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {pctOfExpense > 8 && (
                    <div
                      className="absolute inset-0 z-10 flex items-center justify-center px-1 text-[10px] font-semibold text-white"
                      style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' }}
                    >
                      <span className="truncate">{item.name}</span>
                    </div>
                  )}
                </motion.div>
              );
            })}
            {spendingHasSurplus && spendingSurplusPct > 0 && (
              <div
                className="relative transition-all duration-200 cursor-pointer overflow-hidden"
                style={{
                  width: `${spendingSurplusPct}%`,
                  height: '100%',
                  backgroundColor: '#f1f5f9',
                  opacity: hoveringSurplus ? 1 : 0.7,
                }}
                onMouseEnter={() => setHoveringSurplus(true)}
                onMouseLeave={() => setHoveringSurplus(false)}
              >
                {spendingSurplusPct > 6 && (
                  <div className="absolute inset-0 flex items-center justify-center px-1 text-[10px] font-semibold text-slate-400">
                    <span className="truncate">Remaining</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Summary line */}
        <div className="mt-3 flex items-center gap-2 min-h-[24px]">
          {hoveredCategory ? (
            hoveredCategory.isSurplus ? (
              <span className="text-sm font-semibold tabular-nums text-green-600">
                {formatCurrency(hoveredCategory.budgeted)} remaining
              </span>
            ) : hoveredCategory.isOverflow ? (
              <span className="text-sm font-semibold tabular-nums text-red-600">
                {formatCurrency(spendingOverflowAmount)} over income
              </span>
            ) : (
              <>
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: hoveredCategory.color }} />
                <span className="text-sm font-medium text-slate-900 truncate">{hoveredCategory.name}</span>
                <span className="text-sm tabular-nums text-slate-500 whitespace-nowrap">
                  {formatCurrencyDetailed(hoveredCategory.spent)} spent
                </span>
              </>
            )
          ) : !embedded ? (
            <span className={`text-sm font-semibold tabular-nums ${remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {remaining >= 0
                ? `${formatCurrency(remaining)} remaining this month`
                : `${formatCurrency(Math.abs(remaining))} over income`}
            </span>
          ) : (
            <span className="text-sm text-slate-400">Hover a category for details</span>
          )}
        </div>
      </div>
    );

    if (embedded) return cardContent;
    return (
      <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
        {cardContent}
      </Card>
    );
  }

  // === Budget mode render (original) ===
  const cardContent = (
    <div className={embedded ? '' : 'p-4'}>
        {/* === INCOME BAR (top) === */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT, marginBottom: BAR_GAP }}>
          {/* Opaque backing */}
          <div
            className="absolute top-0 left-0 bg-white"
            style={{ height: '100%', width: '100%' }}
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
            <div className="absolute top-0 left-0 flex gap-0.5" style={{ height: '100%', width: `${incomeBudgetPct}%` }}>
              {incomeChartData.map((item, index) => {
                const pct = totalIncomeBudgeted > 0 ? (item.budgeted / totalIncomeBudgeted) * 100 : 0;
                const earnedPct = item.budgeted > 0 ? Math.min((item.earned / item.budgeted) * 100, 100) : 0;
                return (
                  <motion.div
                    key={index}
                    className="relative transition-all duration-200 cursor-pointer overflow-hidden"
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor: '#e2e8f0',
                      opacity: activeIncomeIndex === null || activeIncomeIndex === index ? 1 : 0.4,
                    }}
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: `${pct}%`, opacity: activeIncomeIndex === null || activeIncomeIndex === index ? 1 : 0.4 }}
                    transition={{ duration: 0.5, ease: 'easeOut', delay: index * 0.06 }}
                    onMouseEnter={() => { setActiveIncomeIndex(index); setHoveringIncomeSliver(false); }}
                    onMouseLeave={() => setActiveIncomeIndex(null)}
                  >
                    <div
                      className="absolute inset-y-0 left-0 transition-all duration-300"
                      style={{ width: `${earnedPct}%`, backgroundColor: item.color }}
                    />
                    {pct > 8 && (
                      <div
                        className="absolute inset-0 z-10 flex items-center justify-center px-1 text-[10px] font-semibold"
                        style={{
                          color: item.color,
                          backgroundImage: `linear-gradient(to right, #fff ${earnedPct}%, ${item.color} ${earnedPct}%)`,
                          WebkitBackgroundClip: 'text',
                          backgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          filter: earnedPct > 0 ? 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' : 'none',
                        }}
                      >
                        <span className="truncate">{item.name}</span>
                      </div>
                    )}
                  </motion.div>
                );
              })}

            </div>
          )}
        </div>

        {/* === EXPENSE BAR (bottom) === */}
        <div className="relative rounded overflow-hidden" style={{ height: BAR_HEIGHT }}>
          {/* Full-width opaque backing */}
          <div
            className="absolute top-0 left-0 bg-white"
            style={{ height: '100%', width: '100%' }}
          />
          <div className="absolute top-0 left-0 flex gap-0.5" style={{ height: '100%', width: '100%' }}>
            {expenseChartData.map((item, index) => {
              const pctOfExpense = totalScale > 0 ? (item.segmentWidth / totalScale) * 100 : 0;
              const spentPct = item.segmentWidth > 0 ? Math.min((item.spent / item.segmentWidth) * 100, 100) : 0;
              const isOverBudget = item.spent > item.budgeted;
              return (
                <motion.div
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
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: `${pctOfExpense}%`, opacity: activeIndex === null || activeIndex === index ? 1 : 0.4 }}
                  transition={{ duration: 0.5, ease: 'easeOut', delay: 0.2 + index * 0.06 }}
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
                </motion.div>
              );
            })}
            {/* Unallocated income section */}
            {hasSurplus && surplusPct > 0 && (
              <div
                className="relative transition-all duration-200 cursor-pointer overflow-hidden"
                style={{
                  width: `${surplusPct}%`,
                  height: '100%',
                  backgroundColor: '#f1f5f9',
                  opacity: hoveringSurplus ? 1 : 0.7,
                }}
                onMouseEnter={() => setHoveringSurplus(true)}
                onMouseLeave={() => setHoveringSurplus(false)}
              >
                {surplusPct > 6 && (
                  <div className="absolute inset-0 flex items-center justify-center px-1 text-[10px] font-semibold text-slate-400">
                    <span className="truncate">Unallocated</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Summary line */}
        <div className="mt-3 flex items-center gap-2 min-h-[24px]">
          {hoveredCategory ? (
            hoveredCategory.isSurplus ? (
              <span className="text-sm font-semibold tabular-nums text-green-600">
                {formatCurrency(hoveredCategory.budgeted)} left to allocate
              </span>
            ) : (
              <>
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: hoveredCategory.color }} />
                <span className="text-sm font-medium text-slate-900 truncate">{hoveredCategory.name}</span>
                <span className="text-sm tabular-nums text-slate-500 whitespace-nowrap">
                  {formatCurrencyDetailed(hoveredCategory.spent)} of {formatCurrencyDetailed(hoveredCategory.budgeted)}
                </span>
                <span className={`text-sm font-semibold tabular-nums whitespace-nowrap ${hoveredCategory.budgeted - hoveredCategory.spent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {hoveredCategory.budgeted - hoveredCategory.spent >= 0
                    ? `${formatCurrency(hoveredCategory.budgeted - hoveredCategory.spent)} left`
                    : `${formatCurrency(Math.abs(hoveredCategory.budgeted - hoveredCategory.spent))} over`}
                </span>
              </>
            )
          ) : !embedded ? (
            <span className={`text-sm font-semibold ${totalExpenseBudgetedProp - totalExpenseActual >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {totalExpenseBudgetedProp - totalExpenseActual >= 0
                ? `${formatCurrency(totalExpenseBudgetedProp - totalExpenseActual)} left to spend this month`
                : `${formatCurrency(Math.abs(totalExpenseBudgetedProp - totalExpenseActual))} over budget`}
            </span>
          ) : (
            <span className="text-sm text-slate-400">Hover a category for details</span>
          )}
        </div>
      </div>
  );

  if (embedded) return cardContent;
  return (
    <Card className="shadow-sm border-slate-200 bg-white" onMouseLeave={() => { setActiveIndex(null); setActiveIncomeIndex(null); setHoveringOverflow(false); setHoveringSurplus(false); setHoveringIncomeSliver(false); }}>
      {cardContent}
    </Card>
  );
}

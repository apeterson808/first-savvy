import React, { useState, useMemo, useEffect, useCallback } from 'react';
import * as Icons from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';
import { startOfMonth, endOfMonth, differenceInDays, getDate, getDaysInMonth, subMonths, format } from 'date-fns';
import BudgetDetailPanel from './BudgetDetailPanel';
import ReimbursablesCard from './ReimbursablesCard';
import { budgetAnalytics } from '@/api/budgetAnalytics';

function formatCurrencyShort(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCurrencyExact(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function SpendingPill({ category, actualAmount, averageAmount, isIncome, isParent, isExpanded, onToggle, isChild, onClick }) {
  const IconComponent = category?.icon && Icons[category.icon] ? Icons[category.icon] : Icons.Circle;
  const iconColor = category?.color || '#64748b';

  const displayAmount = Math.abs(actualAmount);
  const referenceAmount = averageAmount || 0;
  const diff = displayAmount - referenceAmount;

  const isOverAverage = referenceAmount > 0 && displayAmount > referenceAmount;
  const isNearAverage = referenceAmount > 0 && displayAmount >= referenceAmount * 0.75 && displayAmount < referenceAmount;

  let progressColor;
  if (isIncome) {
    progressColor = 'rgba(186, 230, 253, 0.65)';
  } else if (isOverAverage) {
    progressColor = 'rgba(254, 202, 202, 0.6)';
  } else if (isNearAverage) {
    progressColor = 'rgba(254, 240, 138, 0.6)';
  } else {
    progressColor = 'rgba(187, 247, 208, 0.6)';
  }

  let diffColor;
  if (isIncome) {
    diffColor = isOverAverage ? 'text-emerald-700' : 'text-slate-500';
  } else if (isOverAverage) {
    diffColor = 'text-red-700';
  } else if (referenceAmount > 0) {
    diffColor = 'text-emerald-700';
  } else {
    diffColor = 'text-slate-400';
  }

  const diffLabel = referenceAmount > 0
    ? (isOverAverage
        ? `${formatCurrencyExact(Math.abs(diff))} over avg`
        : `${formatCurrencyExact(Math.abs(diff))} under avg`)
    : '';

  // Bar logic: full bar = max(displayAmount, referenceAmount)
  const barMax = Math.max(displayAmount, referenceAmount);
  const fillWidth = barMax > 0 ? (displayAmount / barMax) * 100 : 0;
  const averageMarkerPct = barMax > 0 && referenceAmount > 0 ? (referenceAmount / barMax) * 100 : 0;

  const [animatedWidth, setAnimatedWidth] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setAnimatedWidth(fillWidth), 50);
    return () => clearTimeout(timer);
  }, [fillWidth]);

  return (
    <div className="group relative">
      <div
        className="relative h-7 rounded-lg overflow-hidden shadow-sm border border-slate-200 transition-all duration-200 cursor-pointer hover:shadow-md"
        style={{ backgroundColor: '#f8fafc' }}
        onClick={onClick}
      >
        <div
          className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
          style={{ width: `${animatedWidth}%`, backgroundColor: progressColor }}
        />
        {referenceAmount > 0 && isOverAverage && (
          <div
            className="absolute top-0 h-full w-0.5 bg-slate-500 z-20 opacity-50"
            style={{ left: `${averageMarkerPct}%` }}
            title={`6-mo avg: ${formatCurrencyShort(referenceAmount)}`}
          />
        )}
        <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isParent && onToggle ? (
              <button
                onClick={(e) => { e.stopPropagation(); onToggle(); }}
                className="flex-shrink-0 -ml-1 p-0.5 hover:bg-slate-200/50 rounded transition-colors duration-200"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                )}
              </button>
            ) : null}
            <IconComponent className="w-3.5 h-3.5 flex-shrink-0" style={{ color: iconColor }} />
            <span className={`font-semibold text-sm truncate ${isChild ? 'text-slate-600' : 'text-slate-900'}`}>
              {category?.display_name || 'Unknown Category'}
            </span>
          </div>
          {diffLabel && (
            <span className={`text-xs font-bold flex-shrink-0 ml-2 ${diffColor}`}>
              {diffLabel}
            </span>
          )}
          <span className={`text-sm font-bold tabular-nums flex-shrink-0 ml-2 ${isIncome ? 'text-emerald-700' : 'text-slate-900'}`}>
            {formatCurrencyShort(displayAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}

function CollapsedGroupBar({ totalActual, totalAverage, isIncome, comparisonAvailable }) {
  const displayAmount = Math.abs(totalActual);
  const referenceAmount = totalAverage || 0;
  const diff = displayAmount - referenceAmount;

  const isOverAverage = comparisonAvailable && referenceAmount > 0 && displayAmount > referenceAmount;
  const isNearAverage = comparisonAvailable && referenceAmount > 0 && displayAmount >= referenceAmount * 0.75 && displayAmount < referenceAmount;

  let progressColor;
  if (isIncome) {
    progressColor = 'rgba(186, 230, 253, 0.65)';
  } else if (isOverAverage) {
    progressColor = 'rgba(254, 202, 202, 0.6)';
  } else if (isNearAverage) {
    progressColor = 'rgba(254, 240, 138, 0.6)';
  } else {
    progressColor = 'rgba(187, 247, 208, 0.6)';
  }

  let diffColor;
  if (isIncome) {
    diffColor = isOverAverage ? 'text-emerald-700' : 'text-slate-500';
  } else if (isOverAverage) {
    diffColor = 'text-red-700';
  } else if (comparisonAvailable && referenceAmount > 0) {
    diffColor = 'text-emerald-700';
  } else {
    diffColor = 'text-slate-400';
  }

  const diffLabel = comparisonAvailable && referenceAmount > 0
    ? (isOverAverage
        ? `${formatCurrencyExact(Math.abs(diff))} over avg`
        : `${formatCurrencyExact(Math.abs(diff))} under avg`)
    : '';

  const barMax = Math.max(displayAmount, referenceAmount);
  const fillWidth = barMax > 0 ? (displayAmount / barMax) * 100 : 0;

  const [animatedWidth, setAnimatedWidth] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setAnimatedWidth(fillWidth), 50);
    return () => clearTimeout(timer);
  }, [fillWidth]);

  return (
    <div className="relative h-6 rounded-lg overflow-hidden border border-slate-200" style={{ backgroundColor: '#f8fafc' }}>
      <div
        className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
        style={{ width: `${animatedWidth}%`, backgroundColor: progressColor }}
      />
      <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
        <span className="text-xs font-bold text-slate-700">Total</span>
        {diffLabel && (
          <span className={`text-xs font-bold ${diffColor}`}>{diffLabel}</span>
        )}
        <span className={`text-xs font-bold tabular-nums ${isIncome ? 'text-emerald-700' : 'text-slate-900'}`}>
          {formatCurrencyExact(displayAmount)}
        </span>
      </div>
    </div>
  );
}

export default function SpendingTrackerContainer({
  categories = [],
  spendingByCategory = {},
  incomeByCategory = {},
  allIncomeCategories = [],
  allExpenseCategories = [],
  transactions = [],
  budgetGroups = [],
  budgets = [],
  selectedMonth = new Date(),
}) {
  const [expandedParents, setExpandedParents] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  const toggleParent = (id) => {
    setExpandedParents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleGroupCollapse = (groupId) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Prorated 6-month average: for each of the past 6 months, sum spending
  // only up to the same day-of-month as today, then average those partial totals
  const historicalAverages = useMemo(() => {
    const averages = {};
    const now = new Date();
    const currentDayOfMonth = getDate(now);
    const currentMonthKey = `${now.getFullYear()}-${now.getMonth()}`;
    const isCurrentMonth = selectedMonth &&
      selectedMonth.getFullYear() === now.getFullYear() &&
      selectedMonth.getMonth() === now.getMonth();

    categories.forEach((category) => {
      const childCategories = categories.filter((c) => c.parent_account_id === category.id);
      const relevantCategoryIds = [category.id, ...childCategories.map((c) => c.id)];
      const categoryTransactions = transactions.filter(
        (t) =>
          relevantCategoryIds.includes(t.category_account_id) &&
          t.status === 'posted' &&
          t.type !== 'transfer'
      );
      if (categoryTransactions.length === 0) {
        averages[category.id] = 0;
        return;
      }

      // For each of the past 6 months (excluding current month), sum spending
      // up to the same day-of-month as today
      const partialTotals = [];
      for (let i = 1; i <= 6; i++) {
        const targetDate = subMonths(now, i);
        const targetMonth = targetDate.getMonth();
        const targetYear = targetDate.getFullYear();
        const daysInTargetMonth = getDaysInMonth(targetDate);
        const cutoffDay = Math.min(currentDayOfMonth, daysInTargetMonth);

        let monthTotal = 0;
        categoryTransactions.forEach((t) => {
          if (!t.date) return;
          const tDate = new Date(t.date);
          if (isNaN(tDate.getTime())) return;
          if (tDate.getFullYear() === targetYear && tDate.getMonth() === targetMonth) {
            if (isCurrentMonth && tDate.getDate() <= cutoffDay) {
              monthTotal += Math.abs(t.amount);
            } else if (!isCurrentMonth) {
              // For non-current months being viewed, use full month data
              monthTotal += Math.abs(t.amount);
            }
          }
        });
        if (monthTotal > 0) {
          partialTotals.push(monthTotal);
        }
      }

      // Also include current month's spending up to today
      if (isCurrentMonth) {
        let currentMonthTotal = 0;
        categoryTransactions.forEach((t) => {
          if (!t.date) return;
          const tDate = new Date(t.date);
          if (isNaN(tDate.getTime())) return;
          if (tDate.getFullYear() === now.getFullYear() && tDate.getMonth() === now.getMonth() && tDate.getDate() <= currentDayOfMonth) {
            currentMonthTotal += Math.abs(t.amount);
          }
        });
        // Don't include current month in the average - only use past 6 months
      }

      averages[category.id] = partialTotals.length > 0
        ? partialTotals.reduce((sum, amt) => sum + amt, 0) / partialTotals.length
        : 0;
    });
    return averages;
  }, [categories, transactions, selectedMonth]);

  // Build a unified list of all categories with their spending data
  const buildCategoryItems = (allCats, spendingMap, isIncome) => {
    const budgetMap = new Map();
    budgets.forEach((b) => {
      if (b.chartAccount?.class === (isIncome ? 'income' : 'expense')) {
        budgetMap.set(b.chart_account_id, b);
      }
    });

    return allCats
      .filter((cat) => cat.budgetStatus !== 'inactive' && cat.is_active !== false)
      .map((cat) => {
        const budget = budgetMap.get(cat.id);
        const actual = spendingMap[cat.id] || 0;
        const avg = historicalAverages[cat.id] || 0;
        const hasData = actual > 0 || avg > 0 || !!budget;
        return {
          category: cat,
          actual,
          average: avg,
          groupId: budget?.group_id || null,
          order: budget?.order ?? 999,
          hasData,
        };
      })
      .filter((item) => item.hasData);
  };

  const incomeItems = useMemo(
    () => buildCategoryItems(allIncomeCategories, incomeByCategory, true),
    [allIncomeCategories, incomeByCategory, budgets, historicalAverages]
  );

  const expenseItems = useMemo(
    () => buildCategoryItems(allExpenseCategories, spendingByCategory, false),
    [allExpenseCategories, spendingByCategory, budgets, historicalAverages]
  );

  const sectionGroups = useMemo(() => {
    const byClass = { income: [], expense: [] };
    budgetGroups.forEach((g) => {
      if (byClass[g.class]) byClass[g.class].push(g);
    });
    return byClass;
  }, [budgetGroups]);

  const calculateSpendingWithChildren = (categoryId, items, spendingMap) => {
    const direct = spendingMap[categoryId] || 0;
    const childCats = categories.filter((c) => c.parent_account_id === categoryId);
    const childSpending = childCats.reduce((sum, c) => sum + (spendingMap[c.id] || 0), 0);
    return direct + childSpending;
  };

  const calculateAverageWithChildren = (categoryId) => {
    return historicalAverages[categoryId] || 0;
  };

  // Find the budget for the selected category (to pass to BudgetDetailPanel)
  const selectedBudget = useMemo(() => {
    if (!selectedCategoryId) return null;
    const budget = budgets.find((b) => b.chart_account_id === selectedCategoryId);
    if (budget) return budget;
    // No budget exists - create a pseudo-budget object for the detail panel
    const category = categories.find((c) => c.id === selectedCategoryId);
    if (!category) return null;
    return {
      chart_account_id: selectedCategoryId,
      chartAccount: category,
      profile_id: category.profile_id,
      allocated_amount: 0,
      cadence: 'monthly',
      is_active: false,
      rollover_enabled: false,
    };
  }, [selectedCategoryId, budgets, categories]);

  const selectedBudgetIsIncome = useMemo(() => {
    if (!selectedBudget) return false;
    return selectedBudget.chartAccount?.class === 'income';
  }, [selectedBudget]);

  const handleCategoryClick = useCallback((categoryId) => {
    setSelectedCategoryId((prev) => (prev === categoryId ? null : categoryId));
  }, []);

  const handleBackToOverview = useCallback(() => {
    setSelectedCategoryId(null);
  }, []);

  const renderSection = (items, spendingMap, isIncome, sectionKey, allCats) => {
    if (items.length === 0 && allCats.filter((c) => c.budgetStatus !== 'inactive').length === 0) {
      return null;
    }

    const parentIds = new Set(
      items.filter((item) => !item.category.parent_account_id).map((item) => item.category.id)
    );
    const parentItems = items.filter((item) => !item.category.parent_account_id);
    const childItems = items.filter(
      (item) => item.category.parent_account_id && parentIds.has(item.category.parent_account_id)
    );
    const orphanedChildItems = items.filter(
      (item) => item.category.parent_account_id && !parentIds.has(item.category.parent_account_id)
    );

    const sortedItems = [...parentItems, ...orphanedChildItems].sort((a, b) => {
      const aOrder = a.order ?? 999;
      const bOrder = b.order ?? 999;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aName = (a.category?.display_name || '').toLowerCase();
      const bName = (b.category?.display_name || '').toLowerCase();
      return aName.localeCompare(bName);
    });

    const groups = sectionGroups[sectionKey] || [];

    const itemsByGroup = (groupId) =>
      sortedItems.filter((item) => (item.groupId || null) === groupId);
    const ungroupedItems = itemsByGroup(null);

    const computeGroupTotals = (groupItems) => {
      let totalActual = 0;
      let totalAverage = 0;
      let allHaveAverage = true;
      groupItems.forEach((item) => {
        totalActual += isIncome
          ? calculateSpendingWithChildren(item.category.id, incomeItems, incomeByCategory)
          : calculateSpendingWithChildren(item.category.id, expenseItems, spendingByCategory);
        const avg = calculateAverageWithChildren(item.category.id);
        totalAverage += avg;
        if (avg <= 0) allHaveAverage = false;
      });
      return { totalActual, totalAverage, comparisonAvailable: allHaveAverage };
    };

    const renderGroupCard = (group, groupItems) => {
      if (groupItems.length === 0 && !group.id) return null;
      const isCollapsed = group.id ? (collapsedGroups[group.id] || false) : false;
      const { totalActual, totalAverage, comparisonAvailable } = computeGroupTotals(groupItems);

      return (
        <Card
          key={group.id || 'ungrouped'}
          className="shadow-sm border-slate-200 bg-white overflow-hidden"
        >
          <CardHeader
            className="py-0 px-4 cursor-pointer select-none hover:bg-slate-50/50 transition-colors"
            onClick={() => group.id && toggleGroupCollapse(group.id)}
          >
            <div className="flex items-center justify-between py-3">
              <div className="flex items-center gap-2 min-w-0">
                {group.id ? (
                  isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  )
                ) : null}
                <span className="text-sm font-semibold text-slate-700 truncate">
                  {group.name}
                </span>
              </div>
            </div>
          </CardHeader>
          {isCollapsed ? (
            <div className="px-4 pb-3">
              <CollapsedGroupBar
                totalActual={totalActual}
                totalAverage={totalAverage}
                isIncome={isIncome}
                comparisonAvailable={comparisonAvailable}
              />
            </div>
          ) : (
            <CardContent className="px-4 pb-4 space-y-2">
                {groupItems.length === 0 ? (
                  <div className="h-12 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
                    No spending in this group
                  </div>
                ) : (
                  groupItems.map((item) => {
                    const children = childItems.filter(
                      (child) => child.category.parent_account_id === item.category.id
                    );
                    const hasChildren = children.length > 0;
                    const isExpanded = expandedParents[item.category.id] !== false;

                    return (
                      <div key={item.category.id}>
                        <SpendingPill
                          category={item.category}
                          actualAmount={
                            isIncome
                              ? calculateSpendingWithChildren(item.category.id, incomeItems, incomeByCategory)
                              : calculateSpendingWithChildren(item.category.id, expenseItems, spendingByCategory)
                          }
                          averageAmount={calculateAverageWithChildren(item.category.id)}
                          isIncome={isIncome}
                          isParent={hasChildren}
                          isExpanded={isExpanded}
                          onToggle={hasChildren ? () => toggleParent(item.category.id) : undefined}
                          onClick={() => handleCategoryClick(item.category.id)}
                        />
                        {hasChildren && isExpanded && (
                          <div className="ml-6 mt-2 space-y-2">
                            {children.map((child) => (
                              <SpendingPill
                                key={child.category.id}
                                category={child.category}
                                actualAmount={child.actual}
                                averageAmount={child.average}
                                isIncome={isIncome}
                                isChild={true}
                                onClick={() => handleCategoryClick(child.category.id)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
            </CardContent>
          )}
        </Card>
      );
    };

    return (
      <div className="space-y-3">
        {groups.map((group) => renderGroupCard(group, itemsByGroup(group.id)))}
        {ungroupedItems.length > 0 && (
          renderGroupCard({ id: null, name: 'Other' }, ungroupedItems)
        )}
      </div>
    );
  };

  const totalExpenseSpending = useMemo(
    () => allExpenseCategories.reduce((sum, cat) => sum + (spendingByCategory[cat.id] || 0), 0),
    [allExpenseCategories, spendingByCategory]
  );

  const totalIncomeReceived = useMemo(
    () => allIncomeCategories.reduce((sum, cat) => sum + (incomeByCategory[cat.id] || 0), 0),
    [allIncomeCategories, incomeByCategory]
  );

  const totalExpenseAverage = useMemo(() => {
    const parentCats = allExpenseCategories.filter((c) => !c.parent_account_id);
    return parentCats.reduce((sum, cat) => sum + (historicalAverages[cat.id] || 0), 0);
  }, [allExpenseCategories, historicalAverages]);

  const totalIncomeAverage = useMemo(() => {
    const parentCats = allIncomeCategories.filter((c) => !c.parent_account_id);
    return parentCats.reduce((sum, cat) => sum + (historicalAverages[cat.id] || 0), 0);
  }, [allIncomeCategories, historicalAverages]);

  const hasAnyData = incomeItems.length > 0 || expenseItems.length > 0;

  if (!hasAnyData) {
    return (
      <div className="min-h-[400px] flex items-center justify-center bg-slate-50/30 rounded-lg border border-slate-200">
        <div className="text-center max-w-md px-6 py-12">
          <div className="flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mx-auto mb-5">
            <TrendingDown className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-2xl font-semibold text-slate-900 mb-2">No Spending Yet</h2>
          <p className="text-slate-600 leading-relaxed">
            Once you have transactions this month, your spending will appear here
            organized by category.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_414px] gap-4">
      <div className="space-y-4">
        {renderSection(incomeItems, incomeByCategory, true, 'income', allIncomeCategories)}
        {renderSection(expenseItems, spendingByCategory, false, 'expense', allExpenseCategories)}
      </div>

      <div className="space-y-4">
        {selectedBudget ? (
          <BudgetDetailPanel
            budget={selectedBudget}
            isIncome={selectedBudgetIsIncome}
            selectedMonth={selectedMonth}
            categories={categories}
            transactions={transactions}
            onBack={handleBackToOverview}
            isLoading={false}
            spendingOnlyMode={true}
          />
        ) : (
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardHeader className="pb-2 pt-4 px-4">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">This Month</p>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Total Spent</span>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {formatCurrencyShort(totalExpenseSpending)}
                  </span>
                  {totalExpenseAverage > 0 && (
                    <span className="text-xs text-slate-400">
                      avg {formatCurrencyShort(totalExpenseAverage)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Income Received</span>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold tabular-nums text-green-600">
                    {formatCurrencyShort(totalIncomeReceived)}
                  </span>
                  {totalIncomeAverage > 0 && (
                    <span className="text-xs text-slate-400">
                      avg {formatCurrencyShort(totalIncomeAverage)}
                    </span>
                  )}
                </div>
              </div>
              <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">Net</span>
                <span className={`text-lg font-bold tabular-nums ${
                  totalIncomeReceived - totalExpenseSpending >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {formatCurrencyShort(totalIncomeReceived - totalExpenseSpending)}
                </span>
              </div>
            </CardContent>
          </Card>
        )}
        <ReimbursablesCard
          transactions={transactions}
          categories={categories}
          selectedMonth={selectedMonth}
        />
      </div>
    </div>
  );
}

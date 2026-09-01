import React, { useState, useMemo, useEffect } from 'react';
import * as Icons from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';
import { startOfMonth, endOfMonth, differenceInDays } from 'date-fns';

function formatCurrencyShort(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function adjustColorOpacity(hex, opacity = 0.5) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = num >> 16;
  const g = (num >> 8) & 0x00ff;
  const b = num & 0x0000ff;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function SpendingPill({ category, actualAmount, averageAmount, isIncome, isParent, isExpanded, onToggle, isChild }) {
  const IconComponent = category?.icon && Icons[category.icon] ? Icons[category.icon] : Icons.Circle;
  const iconColor = category?.color || '#64748b';

  const displayAmount = Math.abs(actualAmount);
  const referenceAmount = averageAmount || 0;
  const percentage = referenceAmount > 0 ? (displayAmount / referenceAmount) * 100 : displayAmount > 0 ? 100 : 0;
  const displayPercentage = Math.min(percentage, 100);

  const isOverAverage = percentage >= 100;
  const isNearAverage = percentage >= 75 && percentage < 100;

  let progressColor;
  if (isIncome) {
    progressColor = 'rgba(134, 239, 172, 0.85)';
  } else if (isOverAverage) {
    progressColor = 'rgba(239, 68, 68, 0.85)';
  } else if (isNearAverage) {
    progressColor = 'rgba(251, 191, 36, 0.85)';
  } else {
    progressColor = 'rgba(134, 239, 172, 0.85)';
  }

  const [animatedWidth, setAnimatedWidth] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setAnimatedWidth(displayPercentage), 50);
    return () => clearTimeout(timer);
  }, [displayPercentage]);

  const now = new Date();
  const monthStartDate = startOfMonth(now);
  const monthEndDate = endOfMonth(now);
  const totalDaysInMonth = differenceInDays(monthEndDate, monthStartDate) + 1;
  const daysPassed = differenceInDays(now, monthStartDate) + 1;
  const monthProgressPercentage = (daysPassed / totalDaysInMonth) * 100;

  return (
    <div className="group relative">
      <div
        className="relative h-7 rounded-lg overflow-hidden shadow-sm border border-slate-200 transition-all duration-200"
        style={{ backgroundColor: '#f8fafc' }}
      >
        <div
          className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
          style={{ width: `${animatedWidth}%`, backgroundColor: progressColor }}
        />
        <div
          className="absolute top-0 h-full w-0.5 bg-slate-400 z-20 opacity-60"
          style={{ left: `${monthProgressPercentage}%` }}
          title={`${daysPassed} of ${totalDaysInMonth} days through the month`}
        />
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
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className={`font-semibold text-sm truncate ${isChild ? 'text-slate-600' : 'text-slate-900'}`}>
                {category?.display_name || 'Unknown Category'}
              </span>
              <span className="text-xs text-slate-400 font-normal flex-shrink-0">
                {percentage.toFixed(0)}%
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium flex-shrink-0 ml-3">
            <span className={isIncome ? 'text-green-600' : 'text-slate-900'}>
              {formatCurrencyShort(displayAmount)}
            </span>
            {referenceAmount > 0 && (
              <>
                <span className="text-slate-400">/</span>
                <span className="text-slate-500" title="Monthly average">
                  {formatCurrencyShort(referenceAmount)}
                </span>
              </>
            )}
          </div>
        </div>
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

  const toggleParent = (id) => {
    setExpandedParents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleGroupCollapse = (groupId) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Historical averages per category
  const historicalAverages = useMemo(() => {
    const averages = {};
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
      const monthlyTotals = categoryTransactions.reduce((acc, t) => {
        const date = new Date(t.date);
        const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
        acc[monthKey] = (acc[monthKey] || 0) + Math.abs(t.amount);
        return acc;
      }, {});
      const months = Object.keys(monthlyTotals).length;
      const totalSpent = Object.values(monthlyTotals).reduce((sum, amt) => sum + amt, 0);
      averages[category.id] = months > 0 ? totalSpent / months : 0;
    });
    return averages;
  }, [categories, transactions]);

  // Build a unified list of all categories with their spending data,
  // merged with budget group assignments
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
        // Show category if it has spending, an average, or a budget group assignment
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
      groupItems.forEach((item) => {
        totalActual += isIncome
          ? calculateSpendingWithChildren(item.category.id, incomeItems, incomeByCategory)
          : calculateSpendingWithChildren(item.category.id, expenseItems, spendingByCategory);
        totalAverage += item.average || 0;
      });
      return { totalActual, totalAverage };
    };

    const renderGroupCard = (group, groupItems) => {
      if (groupItems.length === 0 && !group.id) return null;
      const isCollapsed = group.id ? (collapsedGroups[group.id] || false) : false;
      const { totalActual, totalAverage } = computeGroupTotals(groupItems);
      const diff = totalActual - totalAverage;
      const isOver = diff > 0 && totalAverage > 0;

      const footerNumbers = (
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs tabular-nums text-slate-500">
            {formatCurrencyShort(totalActual)}
            {totalAverage > 0 && (
              <> / {formatCurrencyShort(totalAverage)}</>
            )}
          </span>
          {totalAverage > 0 && (
            <span
              className={`text-xs font-semibold tabular-nums ${
                isOver ? 'text-red-600' : isIncome ? 'text-slate-600' : 'text-green-600'
              }`}
            >
              {isOver
                ? `${formatCurrencyShort(Math.abs(diff))} over avg`
                : `${formatCurrencyShort(Math.abs(diff))} ${isIncome ? 'below avg' : 'under avg'}`}
            </span>
          )}
        </div>
      );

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
              {footerNumbers}
            </div>
          </CardHeader>
          {isCollapsed ? null : (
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
                        averageAmount={item.average}
                        isIncome={isIncome}
                        isParent={hasChildren}
                        isExpanded={isExpanded}
                        onToggle={hasChildren ? () => toggleParent(item.category.id) : undefined}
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

      <div className="lg:sticky lg:top-4 lg:self-start space-y-4">
        <Card className="shadow-sm border-slate-200 bg-white">
          <CardHeader className="pb-2 pt-4 px-4">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">This Month</p>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Total Spent</span>
              <span className="text-lg font-bold tabular-nums text-slate-900">
                {formatCurrencyShort(totalExpenseSpending)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Income Received</span>
              <span className="text-lg font-bold tabular-nums text-green-600">
                {formatCurrencyShort(totalIncomeReceived)}
              </span>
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
      </div>
    </div>
  );
}

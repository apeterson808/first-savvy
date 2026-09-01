import React, { useMemo } from 'react';
import * as Icons from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function SpendingCategoryRow({ category, amount, isIncome }) {
  const IconComponent = category?.icon && Icons[category.icon] ? Icons[category.icon] : Icons.Circle;
  const iconColor = category?.color || '#64748b';

  return (
    <div className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-slate-50 transition-colors">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 shrink-0">
          <IconComponent className="w-3.5 h-3.5" style={{ color: iconColor }} />
        </div>
        <span className="text-sm font-medium text-slate-900 truncate">
          {category?.display_name || 'Uncategorized'}
        </span>
      </div>
      <span className={`text-sm font-semibold tabular-nums shrink-0 ml-3 ${isIncome ? 'text-green-600' : 'text-slate-900'}`}>
        {formatCurrency(Math.abs(amount))}
      </span>
    </div>
  );
}

function SpendingSection({ title, icon: Icon, categories, spendingMap, isIncome }) {
  const items = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        amount: spendingMap[cat.id] || 0,
      }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [categories, spendingMap]);

  const total = items.reduce((sum, item) => sum + item.amount, 0);

  if (items.length === 0) return null;

  return (
    <Card className="shadow-sm border-slate-200 bg-white">
      <CardContent className="pt-4 pb-2">
        <div className="flex items-center justify-between mb-2 px-3">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
          </div>
          <span className="text-sm font-bold tabular-nums text-slate-900">
            {formatCurrency(total)}
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {items.map((item) => (
            <SpendingCategoryRow
              key={item.category.id}
              category={item.category}
              amount={item.amount}
              isIncome={isIncome}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SpendingTrackerContainer({
  categories,
  spendingByCategory,
  incomeByCategory,
  allIncomeCategories,
  allExpenseCategories,
  transactions,
  selectedMonth = new Date(),
}) {
  const totalExpenseSpending = useMemo(() => {
    return allExpenseCategories.reduce((sum, cat) => sum + (spendingByCategory[cat.id] || 0), 0);
  }, [allExpenseCategories, spendingByCategory]);

  const totalIncomeReceived = useMemo(() => {
    return allIncomeCategories.reduce((sum, cat) => sum + (incomeByCategory[cat.id] || 0), 0);
  }, [allIncomeCategories, incomeByCategory]);

  const hasAnySpending = totalExpenseSpending > 0 || totalIncomeReceived > 0;

  if (!hasAnySpending) {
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
    <div className="space-y-4">
      <Card className="shadow-sm border-slate-200 bg-gradient-to-br from-slate-50 to-white">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Spent This Month
              </p>
              <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(totalExpenseSpending)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Income Received
              </p>
              <p className="text-3xl font-bold text-green-600 mt-1 tabular-nums">
                {formatCurrency(totalIncomeReceived)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <SpendingSection
        title="Income"
        icon={TrendingUp}
        categories={allIncomeCategories}
        spendingMap={incomeByCategory}
        isIncome={true}
      />
      <SpendingSection
        title="Expenses"
        icon={TrendingDown}
        categories={allExpenseCategories}
        spendingMap={spendingByCategory}
        isIncome={false}
      />
    </div>
  );
}

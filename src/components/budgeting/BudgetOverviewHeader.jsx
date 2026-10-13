import React, { useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Wallet, BarChart3, TrendingUp, TrendingDown, Minus, Gauge } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, subMonths, startOfMonth, getDaysInMonth, differenceInCalendarDays } from 'date-fns';
import { convertCadence } from '@/utils/cadenceUtils';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function BudgetOverviewHeader({
  selectedMonth,
  setSelectedMonth,
  spendingOnlyMode,
  onToggleSpendingOnly,
  activeTab,
  overviewHideSuggested,
  setOverviewHideSuggested,
  totalIncomeBudgeted,
  totalExpenseBudgeted,
  totalIncomeActual,
  totalExpenseActual,
  budgets,
  spendingByCategory,
  incomeByCategory,
  hoveredCategory,
  setHoveredCategory,
  BudgetLinearBarComponent,
  hasSetupStarted,
  savingsMonthlySetaside = 0,
  savingsLinkedAccountIds = [],
  allIncomeCategories = [],
  allExpenseCategories = [],
}) {
  const leftToSpend = totalExpenseBudgeted - totalExpenseActual;
  const isOverBudget = leftToSpend < 0;

  const { paceStatus, expectedSpending, actualSpending, daysElapsed, daysInMonth } = useMemo(() => {
    const now = new Date();
    const ref = selectedMonth || now;
    const dim = getDaysInMonth(ref);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const isCurrentMonth = today.getFullYear() === ref.getFullYear() && today.getMonth() === ref.getMonth();
    const elapsed = isCurrentMonth ? differenceInCalendarDays(now, new Date(ref.getFullYear(), ref.getMonth(), 1)) + 1 : dim;

    const linkedSet = new Set(savingsLinkedAccountIds);
    const expenseBudgets = budgets.filter(
      (b) => b.chartAccount?.class === 'expense' && b.is_active !== false && b.chartAccount?.is_active !== false && !linkedSet.has(b.chart_account_id)
    );
    const totalBudgetedMonthly = expenseBudgets.reduce(
      (sum, b) => sum + convertCadence(parseFloat(b.allocated_amount || 0), b.cadence || 'monthly', 'monthly'),
      0
    );
    const expected = totalBudgetedMonthly > 0 ? (totalBudgetedMonthly / dim) * elapsed : 0;
    const actual = expenseBudgets.reduce((sum, b) => sum + (spendingByCategory[b.chart_account_id] || 0), 0);

    let status;
    if (totalBudgetedMonthly === 0) status = 'none';
    else if (actual > expected * 1.05) status = 'over';
    else if (actual < expected * 0.85) status = 'under';
    else status = 'on-track';

    return { paceStatus: status, expectedSpending: expected, actualSpending: actual, daysElapsed: elapsed, daysInMonth: dim };
  }, [budgets, spendingByCategory, selectedMonth, savingsLinkedAccountIds]);

  const paceConfig = {
    'over': { icon: TrendingUp, color: 'text-red-600', label: 'Spending too fast' },
    'under': { icon: TrendingDown, color: 'text-green-600', label: 'Spending slower than budget' },
    'on-track': { icon: Minus, color: 'text-blue-600', label: 'On track' },
    'none': { icon: Gauge, color: 'text-slate-400', label: 'No budget set' },
  };
  const pace = paceConfig[paceStatus];
  const PaceIcon = pace.icon;

  const isCurrentMonthSelected = format(selectedMonth, 'yyyy-MM') === format(new Date(), 'yyyy-MM');

  return (
    <Card className="shadow-sm border-slate-200 bg-white overflow-hidden">
      {/* === Header row: month selector + action buttons === */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Month selector styled like the Hide Suggested button */}
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 hover:bg-slate-100"
              onClick={() => {
                const prev = subMonths(selectedMonth, 1);
                setSelectedMonth(prev);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[100px] text-center px-1">
              {format(selectedMonth, 'MMMM yyyy')}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 hover:bg-slate-100"
              onClick={() => {
                const next = subMonths(selectedMonth, -1);
                if (next > startOfMonth(new Date())) return;
                setSelectedMonth(next);
              }}
              disabled={isCurrentMonthSelected}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant={spendingOnlyMode ? 'default' : 'outline'}
            size="sm"
            className="h-8 gap-1.5"
            onClick={onToggleSpendingOnly}
          >
            {spendingOnlyMode ? (
              <>
                <Wallet className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Turn on budgeting</span>
                <span className="sm:hidden">Budget</span>
              </>
            ) : (
              <>
                <BarChart3 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Turn off budgeting</span>
                <span className="sm:hidden">Track</span>
              </>
            )}
          </Button>
          {activeTab === 'overview' && !spendingOnlyMode && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0 md:w-auto md:px-3 md:gap-1.5"
              onClick={() => {
                const newValue = !overviewHideSuggested;
                setOverviewHideSuggested(newValue);
                localStorage.setItem('overview_hideSuggested', String(newValue));
              }}
            >
              {overviewHideSuggested ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{overviewHideSuggested ? 'Show Suggested' : 'Hide Suggested'}</span>
            </Button>
          )}
        </div>
      </div>

      {/* === Metric strip === */}
      <AnimatePresence mode="wait">
      {hasSetupStarted && !spendingOnlyMode && (
        <motion.div
          key="budget-metrics"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 pb-3"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* Left to spend - dominant card */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`rounded-xl p-3 ${isOverBudget ? 'bg-red-50 border border-red-200' : 'bg-slate-50 border border-slate-200'}`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                {isOverBudget ? 'Over budget' : 'Left to spend'}
              </p>
              <p className={`text-2xl md:text-3xl font-bold tabular-nums ${isOverBudget ? 'text-red-600' : 'text-slate-900'}`}>
                {isOverBudget ? '-' : ''}{fmt(Math.abs(leftToSpend))}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                of {fmt(totalExpenseBudgeted)} budgeted
              </p>
            </motion.div>

            {/* Income */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 }}
              className="rounded-xl p-3 bg-slate-50 border border-slate-200"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Income</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(totalIncomeActual)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                of {fmt(totalIncomeBudgeted)} budgeted
              </p>
              {savingsMonthlySetaside > 0 && (
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Set aside: {fmt(savingsMonthlySetaside)}
                </p>
              )}
            </motion.div>

            {/* Spent */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="rounded-xl p-3 bg-slate-50 border border-slate-200"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Spent</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(totalExpenseActual)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                of {fmt(totalExpenseBudgeted)} budgeted
              </p>
            </motion.div>

            {/* Pace */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.15 }}
              className="rounded-xl p-3 bg-slate-50 border border-slate-200"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Pace</p>
              <div className="flex items-center gap-1.5">
                <PaceIcon className={`h-4 w-4 ${pace.color}`} />
                <span className={`text-sm font-semibold ${pace.color}`}>{pace.label}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {fmt(actualSpending)} spent / {fmt(expectedSpending)} expected
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}

      {/* === Spending-only metric strip === */}
      {spendingOnlyMode && (
        <motion.div
          key="spending-metrics"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 pb-3"
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {/* Remaining - dominant card */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`rounded-xl p-3 ${totalIncomeActual - totalExpenseActual < 0 ? 'bg-red-50 border border-red-200' : 'bg-slate-50 border border-slate-200'}`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                {totalIncomeActual - totalExpenseActual < 0 ? 'Over income' : 'Remaining'}
              </p>
              <p className={`text-2xl md:text-3xl font-bold tabular-nums ${totalIncomeActual - totalExpenseActual < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                {totalIncomeActual - totalExpenseActual < 0 ? '-' : ''}{fmt(Math.abs(totalIncomeActual - totalExpenseActual))}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                of {fmt(totalIncomeActual)} income
              </p>
            </motion.div>

            {/* Income received */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 }}
              className="rounded-xl p-3 bg-slate-50 border border-slate-200"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Income</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(totalIncomeActual)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                received this month
              </p>
            </motion.div>

            {/* Spent */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="rounded-xl p-3 bg-slate-50 border border-slate-200"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Spent</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(totalExpenseActual)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {totalIncomeActual > 0 ? `${Math.round((totalExpenseActual / totalIncomeActual) * 100)}% of income` : 'this month'}
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* === Bar section === */}
      <AnimatePresence mode="wait">
      {hasSetupStarted && !spendingOnlyMode && BudgetLinearBarComponent && (
        <motion.div
          key="budget-bar"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 pb-4"
        >
          <BudgetLinearBarComponent
            budgets={budgets}
            spendingByCategory={spendingByCategory}
            incomeByCategory={incomeByCategory}
            activeView="expenses"
            onHoverChange={setHoveredCategory}
            hoveredCategory={hoveredCategory}
            totalIncomeActual={totalIncomeActual}
            totalIncomeBudgeted={totalIncomeBudgeted}
            totalExpenseActual={totalExpenseActual}
            totalExpenseBudgeted={totalExpenseBudgeted}
            embedded
          />
        </motion.div>
      )}

      {/* === Spending-only bar === */}
      {spendingOnlyMode && BudgetLinearBarComponent && (
        <motion.div
          key="spending-bar"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 pb-4"
        >
          <BudgetLinearBarComponent
            budgets={budgets}
            spendingByCategory={spendingByCategory}
            incomeByCategory={incomeByCategory}
            activeView="expenses"
            onHoverChange={setHoveredCategory}
            hoveredCategory={hoveredCategory}
            totalIncomeActual={totalIncomeActual}
            totalIncomeBudgeted={totalIncomeBudgeted}
            totalExpenseActual={totalExpenseActual}
            totalExpenseBudgeted={totalExpenseBudgeted}
            embedded
            spendingOnlyMode
            allIncomeCategories={allIncomeCategories}
            allExpenseCategories={allExpenseCategories}
          />
        </motion.div>
      )}
      </AnimatePresence>
    </Card>
  );
}

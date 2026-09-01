import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { AlertCircle, ChevronLeft, ChevronRight, Eye, EyeOff, Plus, Wallet, TrendingUp, TrendingDown, Target, Activity, BarChart3 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { format, subMonths, startOfMonth } from 'date-fns';

import { useBudgetData } from '@/hooks/useBudgetData';
import { usePersistedViewState } from '@/hooks/usePersistedViewState';
import BudgetTrackerContainer from '../components/budgeting/BudgetTrackerContainer';
import SpendingTrackerContainer from '../components/budgeting/SpendingTrackerContainer';
import BudgetLinearBar from '../components/budgeting/BudgetLinearBar';
import QuickAddCategorySheet from '@/components/common/QuickAddCategorySheet';
import { convertCadence } from '@/utils/cadenceUtils';

export default function Budgeting() {
  const queryClient = useQueryClient();
  const { user, connectionError } = useAuth();
  const { activeProfile } = useProfile();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const saved = localStorage.getItem('budget_selected_month');
    return saved ? new Date(saved) : startOfMonth(new Date());
  });
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || localStorage.getItem('budget_active_tab') || 'overview';
  });
  const [overviewHideSuggested, setOverviewHideSuggested] = useState(() => {
    return localStorage.getItem('overview_hideSuggested') === 'true';
  });
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddClass, setQuickAddClass] = useState(null);

  const [budgetingPrefs, setBudgetingPrefs] = usePersistedViewState(
    'budgeting',
    { spendingOnlyMode: false },
    activeProfile?.id
  );
  const spendingOnlyMode = budgetingPrefs?.spendingOnlyMode === true;

  React.useEffect(() => {
    localStorage.setItem('budget_selected_month', selectedMonth.toISOString());
  }, [selectedMonth]);

  React.useEffect(() => {
    localStorage.setItem('budget_active_tab', activeTab);
  }, [activeTab]);

  React.useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab');
      if (tab) {
        setActiveTab(tab);
      }
    };

    const interval = setInterval(handleUrlChange, 100);
    window.addEventListener('popstate', handleUrlChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  React.useEffect(() => {
    const handleProfileSwitch = () => {
      queryClient.invalidateQueries();
    };

    window.addEventListener('profileSwitched', handleProfileSwitch);
    return () => window.removeEventListener('profileSwitched', handleProfileSwitch);
  }, [queryClient]);

  const {
    budgets,
    transactions,
    categories,
    budgetGroups,
    isLoading,
    hasSetupStarted,
    spendingByCategory,
    spendingWithChildren,
    incomeByCategory,
    monthStart,
    monthEnd,
    allIncomeCategories,
    allExpenseCategories
  } = useBudgetData(selectedMonth);

  const incomeBudgets = budgets.filter((b) => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter((b) => b.chartAccount?.class === 'expense');

  const totalIncomeBudgeted = incomeBudgets.reduce((sum, b) => {
    const baseAmount = parseFloat(b.allocated_amount || 0);
    const rolloverAmount = parseFloat(b.accumulated_rollover || 0);
    const rolloverEnabled = b.rollover_enabled || false;
    const effectiveAmount = rolloverEnabled ? baseAmount + rolloverAmount : baseAmount;
    return sum + convertCadence(effectiveAmount, b.cadence || 'monthly', 'monthly');
  }, 0);

  const totalExpenseBudgeted = expenseBudgets.reduce((sum, b) => {
    const baseAmount = parseFloat(b.allocated_amount || 0);
    const rolloverAmount = parseFloat(b.accumulated_rollover || 0);
    const rolloverEnabled = b.rollover_enabled || false;
    const effectiveAmount = rolloverEnabled ? baseAmount + rolloverAmount : baseAmount;
    return sum + convertCadence(effectiveAmount, b.cadence || 'monthly', 'monthly');
  }, 0);

  const totalIncomeActual = incomeBudgets.reduce((sum, b) => sum + (incomeByCategory[b.chart_account_id] || 0), 0);
  const totalExpenseActual = expenseBudgets.reduce((sum, b) => sum + (spendingByCategory[b.chart_account_id] || 0), 0);

  const hasBudgetViewData = budgets.length > 0 || categories.length > 0 || transactions.length > 0;

  if (isLoading && !hasBudgetViewData) {
    return (
      <div className="p-3 mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-48"></div>
          <div className="h-32 bg-slate-200 rounded"></div>
        </div>
      </div>
    );
  }

  const handleQuickAdd = (cls) => {
    setQuickAddClass(cls);
    setShowQuickAdd(true);
  };

  const handleToggleSpendingOnly = () => {
    setBudgetingPrefs((prev) => ({ ...prev, spendingOnlyMode: !prev.spendingOnlyMode }));
  };

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      {connectionError && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Connection Error</AlertTitle>
          <AlertDescription>
            Unable to connect to the database. Please check your internet connection and refresh the page.
            {connectionError && <div className="mt-2 text-xs opacity-80">Error: {connectionError}</div>}
          </AlertDescription>
        </Alert>
      )}

      {!user && !connectionError && (
        <Alert className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Authentication Required</AlertTitle>
          <AlertDescription>
            Please log in to view your budget information.
          </AlertDescription>
        </Alert>
      )}

      <div className="min-w-0">
        <div className="flex items-center justify-between mb-4 min-w-0">
          <div className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => {
                const prev = subMonths(selectedMonth, 1);
                if (prev >= startOfMonth(new Date())) return;
                setSelectedMonth(prev);
              }}
              disabled={subMonths(selectedMonth, 1) > startOfMonth(new Date())}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[90px] text-center">
              {format(selectedMonth, 'MMMM yyyy')}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => {
                const next = subMonths(selectedMonth, -1);
                if (next > startOfMonth(new Date())) return;
                setSelectedMonth(next);
              }}
              disabled={subMonths(selectedMonth, -1) > startOfMonth(new Date())}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant={spendingOnlyMode ? 'default' : 'outline'}
              size="sm"
              className="h-8 gap-1.5"
              onClick={handleToggleSpendingOnly}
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

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsContent value="overview" className="mt-0 space-y-4">
            {spendingOnlyMode ? (
              <SpendingTrackerContainer
                categories={categories}
                spendingByCategory={spendingByCategory}
                incomeByCategory={incomeByCategory}
                allIncomeCategories={allIncomeCategories}
                allExpenseCategories={allExpenseCategories}
                transactions={transactions}
                budgets={budgets}
                budgetGroups={budgetGroups}
                selectedMonth={selectedMonth}
              />
            ) : (
              <>
                {hasSetupStarted && (
                  <BudgetLinearBar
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
                  />
                )}
                {!hasSetupStarted ? (
                  <div className="min-h-[500px] flex items-center justify-center bg-slate-50/30 rounded-lg border border-slate-200">
                    <div className="text-center max-w-lg px-6 py-12">
                      <div className="flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mx-auto mb-5">
                        <Wallet className="w-8 h-8 text-blue-600" />
                      </div>
                      <h2 className="text-2xl font-semibold text-slate-900 mb-2">Build Your First Budget</h2>
                      <p className="text-slate-600 mb-8 leading-relaxed">
                        Create budget categories for your income and expenses to start tracking
                        how much you spend and save each month.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8 text-left">
                        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-green-100 shrink-0">
                            <TrendingUp className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Track Income</p>
                            <p className="text-xs text-slate-500 mt-0.5">Set monthly targets for paychecks and other earnings</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-100 shrink-0">
                            <TrendingDown className="w-4 h-4 text-orange-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Limit Spending</p>
                            <p className="text-xs text-slate-500 mt-0.5">Set caps on categories like groceries, gas, and dining</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-blue-100 shrink-0">
                            <Target className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Hit Your Goals</p>
                            <p className="text-xs text-slate-500 mt-0.5">See how much is left to spend in every category</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-purple-100 shrink-0">
                            <Plus className="w-4 h-4 text-purple-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Add Anytime</p>
                            <p className="text-xs text-slate-500 mt-0.5">Create new categories whenever you need them</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button
                          onClick={() => handleQuickAdd('income')}
                          size="lg"
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Add Income Category
                        </Button>
                        <Button
                          onClick={() => handleQuickAdd('expense')}
                          size="lg"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Add Expense Category
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <BudgetTrackerContainer
                    budgets={budgets}
                    spendingByCategory={spendingByCategory}
                    incomeByCategory={incomeByCategory}
                    allIncomeCategories={allIncomeCategories}
                    allExpenseCategories={allExpenseCategories}
                    categories={categories}
                    transactions={transactions}
                    budgetGroups={budgetGroups}
                    hideSuggested={overviewHideSuggested}
                    selectedMonth={selectedMonth}
                  />
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <QuickAddCategorySheet
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
        initialClass={quickAddClass}
        onCategoryCreated={() => {
          queryClient.invalidateQueries();
        }}
      />
    </div>
  );
}

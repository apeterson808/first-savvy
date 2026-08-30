import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { AlertCircle, Eye, EyeOff, Pencil } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { PageTabs } from '@/components/common/PageTabs';
import { format, subMonths, startOfMonth } from 'date-fns';

import { useBudgetData } from '@/hooks/useBudgetData';
import BudgetTrackerContainer from '../components/budgeting/BudgetTrackerContainer';
import CategoriesTab from '../components/budgeting/CategoriesTab';
import BudgetAllocationDonut from '../components/budgeting/BudgetAllocationDonut';
import BudgetLinearBar from '../components/budgeting/BudgetLinearBar';
import BudgetSummaryBanner from '../components/budgeting/BudgetSummaryBanner';
import { convertCadence } from '@/utils/cadenceUtils';

export default function Budgeting() {
  const queryClient = useQueryClient();
  const { user, connectionError } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const saved = localStorage.getItem('budget_selected_month');
    return saved ? new Date(saved) : startOfMonth(new Date());
  });
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || localStorage.getItem('budget_active_tab') || 'overview';
  });
  const categoriesTabRef = useRef();
  const [categoryFilters, setCategoryFilters] = useState({
    hideSuggested: false
  });
  const [overviewHideSuggested, setOverviewHideSuggested] = useState(() => {
    return localStorage.getItem('overview_hideSuggested') === 'true';
  });
  const [hoveredCategory, setHoveredCategory] = useState(null);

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
  if (isLoading) {
    return (
      <div className="p-3 mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-48"></div>
          <div className="h-32 bg-slate-200 rounded"></div>
        </div>
      </div>
    );
  }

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

      <div className={activeTab === 'modify_budget' ? 'grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start' : ''}>
        <div className="min-w-0">
          <PageTabs
            tabs={['overview', 'modify_budget']}
            dynamicTabConfig={{
              overview: {
                type: 'arrows',
                label: format(selectedMonth, 'MMMM'),
                currentValue: selectedMonth.toISOString(),
                options: Array.from({ length: 12 }, (_, i) => {
                  const monthDate = subMonths(startOfMonth(new Date()), i);
                  return {
                    value: monthDate.toISOString(),
                    label: format(monthDate, 'MMMM yyyy'),
                  };
                }),
                onNavigate: (value) => {
                  setSelectedMonth(new Date(value));
                },
              },
            }}
            actions={
              activeTab === 'modify_budget' ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0 md:w-auto md:px-3 md:gap-1.5"
                  onClick={() => {
                    const newValue = !categoryFilters.hideSuggested;
                    setCategoryFilters(prev => ({ ...prev, hideSuggested: newValue }));
                    if (categoriesTabRef.current?.setFilters) {
                      categoriesTabRef.current.setFilters(prev => ({ ...prev, hideSuggested: newValue }));
                    }
                  }}
                >
                  {categoryFilters.hideSuggested ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span className="hidden md:inline">{categoryFilters.hideSuggested ? 'Show Suggested' : 'Hide Suggested'}</span>
                </Button>
              ) : activeTab === 'overview' ? (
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
              ) : null
            }
          />

          {hasSetupStarted && (
            <BudgetSummaryBanner
              hoveredCategory={hoveredCategory}
              totalIncomeActual={totalIncomeActual}
              totalIncomeBudgeted={totalIncomeBudgeted}
              totalExpenseActual={totalExpenseActual}
              totalExpenseBudgeted={totalExpenseBudgeted}
              monthStart={monthStart}
              monthEnd={monthEnd}
            />
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsContent value="overview" className="mt-0 space-y-4">
          {hasSetupStarted && (
            <BudgetLinearBar
              budgets={budgets}
              spendingByCategory={spendingByCategory}
              incomeByCategory={incomeByCategory}
              activeView="expenses"
              onHoverChange={setHoveredCategory}
            />
          )}
          {!hasSetupStarted ? (
            <div className="min-h-[600px] flex items-center justify-center bg-slate-50/30 rounded-lg border border-slate-200">
              <div className="text-center max-w-xl px-6">
                <h2 className="text-2xl font-semibold text-slate-900 mb-3">No Budget Setup Yet</h2>
                <p className="text-slate-600 mb-8 leading-relaxed">
                  Start by creating your first category to begin tracking your finances.
                </p>
                <Button onClick={() => setActiveTab('modify_budget')} size="lg" className="bg-primary hover:bg-primary/90">
                  <Pencil className="w-4 h-4 mr-2" />
                  Go to Modify Budget
                </Button>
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
              hideSuggested={overviewHideSuggested}
            />
          )}
        </TabsContent>

        <TabsContent value="modify_budget" className="mt-0">
          <CategoriesTab ref={categoriesTabRef} />
        </TabsContent>
      </Tabs>
        </div>

        {activeTab === 'modify_budget' && (
          <div className="lg:sticky lg:top-4">
            <BudgetAllocationDonut
              budgets={budgets.filter(b => b.chartAccount?.class === 'expense' && b.is_active && b.chartAccount?.is_active !== false)}
              groups={[{ id: 'expenses', name: 'Expenses', type: 'expense' }]}
              totalIncome={budgets.filter(b => b.chartAccount?.class === 'income' && !b.chartAccount?.parent_account_id && b.is_active && b.chartAccount?.is_active !== false).reduce((sum, b) => sum + (b.allocated_amount || 0), 0)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

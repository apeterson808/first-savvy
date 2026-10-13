import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Plus, Wallet, TrendingUp, TrendingDown, Target } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { format, subMonths, startOfMonth } from 'date-fns';

import { useBudgetData } from '@/hooks/useBudgetData';
import { usePersistedViewState } from '@/hooks/usePersistedViewState';
import BudgetTrackerContainer from '../components/budgeting/BudgetTrackerContainer';
import SpendingTrackerContainer from '../components/budgeting/SpendingTrackerContainer';
import BudgetLinearBar from '../components/budgeting/BudgetLinearBar';
import BudgetOverviewHeader from '../components/budgeting/BudgetOverviewHeader';
import AccountCreationDialog from '@/components/banking/AccountCreationDialog';
import { convertCadence } from '@/utils/cadenceUtils';

export default function Budgeting() {
  const queryClient = useQueryClient();
  const { user, connectionError } = useAuth();
  const { activeProfile } = useProfile();
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()));
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || localStorage.getItem('budget_active_tab') || 'overview';
  });
  const [overviewHideSuggested, setOverviewHideSuggested] = useState(() => {
    return localStorage.getItem('overview_hideSuggested') === 'true';
  });
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [showAccountDialog, setShowAccountDialog] = useState(false);
  const [accountDialogPrefill, setAccountDialogPrefill] = useState(null);

  const [budgetingPrefs, setBudgetingPrefs] = usePersistedViewState(
    'budgeting',
    React.useMemo(() => ({ spendingOnlyMode: false }), []),
    activeProfile?.id
  );
  const spendingOnlyMode = budgetingPrefs?.spendingOnlyMode === true;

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
    allExpenseCategories,
    accounts,
    savingsLinkedAccountIds,
    savingsMonthlySetaside,
    savingsSummary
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
  }, 0) + savingsMonthlySetaside;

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
    setAccountDialogPrefill({ fromBudgeting: true, section: cls });
    setShowAccountDialog(true);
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
        <div className="mb-4">
          <BudgetOverviewHeader
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            spendingOnlyMode={spendingOnlyMode}
            onToggleSpendingOnly={handleToggleSpendingOnly}
            activeTab={activeTab}
            overviewHideSuggested={overviewHideSuggested}
            setOverviewHideSuggested={setOverviewHideSuggested}
            totalIncomeBudgeted={totalIncomeBudgeted}
            totalExpenseBudgeted={totalExpenseBudgeted}
            totalIncomeActual={totalIncomeActual}
            totalExpenseActual={totalExpenseActual}
            budgets={budgets}
            spendingByCategory={spendingByCategory}
            incomeByCategory={incomeByCategory}
            hoveredCategory={hoveredCategory}
            setHoveredCategory={setHoveredCategory}
            BudgetLinearBarComponent={BudgetLinearBar}
            hasSetupStarted={hasSetupStarted}
            savingsMonthlySetaside={savingsMonthlySetaside}
            savingsLinkedAccountIds={savingsLinkedAccountIds}
            allIncomeCategories={allIncomeCategories}
            allExpenseCategories={allExpenseCategories}
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsContent value="overview" className="mt-0 space-y-4">
            <AnimatePresence mode="wait">
            {spendingOnlyMode ? (
              <motion.div
                key="spending-tracker"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
              <SpendingTrackerContainer
                categories={categories}
                spendingByCategory={spendingByCategory}
                incomeByCategory={incomeByCategory}
                allIncomeCategories={allIncomeCategories}
                allExpenseCategories={allExpenseCategories}
                transactions={transactions}
                budgets={budgets}
                budgetGroups={budgetGroups}
                accounts={accounts}
                selectedMonth={selectedMonth}
              />
              </motion.div>
            ) : (
              <motion.div
                key="budget-tracker"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
              <>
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
                    accounts={accounts}
                    hideSuggested={overviewHideSuggested}
                    selectedMonth={selectedMonth}
                    savingsLinkedAccountIds={savingsLinkedAccountIds}
                    savingsMonthlySetaside={savingsMonthlySetaside}
                  />
                )}
              </>
              </motion.div>
            )}
            </AnimatePresence>
          </TabsContent>
        </Tabs>
      </div>

      <AccountCreationDialog
        open={showAccountDialog}
        onOpenChange={setShowAccountDialog}
        prefillData={accountDialogPrefill}
        onAccountCreated={() => {
          queryClient.invalidateQueries();
        }}
      />
    </div>
  );
}

import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Plus, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { PageTabs } from '@/components/common/PageTabs';
import { format, subMonths, startOfMonth } from 'date-fns';

import { useBudgetData } from '@/hooks/useBudgetData';
import BudgetTrackerContainer from '../components/budgeting/BudgetTrackerContainer';
import AddBudgetItemSheet from '../components/budgeting/AddBudgetItemSheet';
import CategoriesTab from '../components/budgeting/CategoriesTab';
import BudgetAllocationDonut from '../components/budgeting/BudgetAllocationDonut';
import BudgetLinearBar from '../components/budgeting/BudgetLinearBar';

export default function Budgeting() {
  const queryClient = useQueryClient();
  const { user, connectionError } = useAuth();
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()));
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'overview';
  });
  const categoriesTabRef = useRef();
  const [categoryFilters, setCategoryFilters] = useState({
    hideUnusedItems: false
  });
  const [hoveredCategory, setHoveredCategory] = useState(null);

  React.useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab') || 'overview';
      setActiveTab(tab);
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

  const availableCategories = categories.filter(c =>
    !allIncomeCategories.some(ic => ic.id === c.id && ic.budgetStatus === 'active') &&
    !allExpenseCategories.some(ec => ec.id === c.id && ec.budgetStatus === 'active')
  );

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

      {activeTab === 'modify_budget' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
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
            actions={(
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => {
                    const newValue = !categoryFilters.hideUnusedItems;
                    setCategoryFilters(prev => ({ ...prev, hideUnusedItems: newValue }));
                    if (categoriesTabRef.current?.setFilters) {
                      categoriesTabRef.current.setFilters(prev => ({ ...prev, hideUnusedItems: newValue }));
                    }
                  }}
                >
                  {categoryFilters.hideUnusedItems ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {categoryFilters.hideUnusedItems ? 'Show Hidden' : 'Hide Unused'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => categoriesTabRef.current?.openCategoryWizard()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Category
                </Button>
              </div>
            )}
          />
          <div className="lg:sticky lg:top-4">
            <BudgetAllocationDonut
              budgets={budgets.filter(b => b.chartAccount?.class === 'expense' && b.is_active)}
              groups={[{ id: 'expenses', name: 'Expenses', type: 'expense' }]}
              totalIncome={budgets.filter(b => b.chartAccount?.class === 'income' && !b.chartAccount?.parent_account_id && b.is_active).reduce((sum, b) => sum + (b.allocated_amount || 0), 0)}
            />
          </div>
        </div>
      ) : (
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
                  Start by creating your first budget item to begin tracking your finances.
                </p>
                <Button onClick={() => setAddSheetOpen(true)} size="lg" className="bg-primary hover:bg-primary/90">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Budget Item
                </Button>
              </div>
            </div>
          ) : (
            <BudgetTrackerContainer
              budgets={budgets}
              spendingByCategory={spendingByCategory}
              incomeByCategory={incomeByCategory}
              monthStart={monthStart}
              monthEnd={monthEnd}
              hoveredCategory={hoveredCategory}
            />
          )}
        </TabsContent>

        <TabsContent value="modify_budget" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
            <CategoriesTab ref={categoriesTabRef} />
            <div className="lg:hidden">
              <BudgetAllocationDonut
                budgets={budgets.filter(b => b.chartAccount?.class === 'expense' && b.is_active)}
                groups={[{ id: 'expenses', name: 'Expenses', type: 'expense' }]}
                totalIncome={budgets.filter(b => b.chartAccount?.class === 'income' && !b.chartAccount?.parent_account_id && b.is_active).reduce((sum, b) => sum + (b.allocated_amount || 0), 0)}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <AddBudgetItemSheet
        open={addSheetOpen}
        onOpenChange={setAddSheetOpen}
        availableCategories={availableCategories}
      />

      {editingBudget && (
        <AddBudgetItemSheet
          open={!!editingBudget}
          onOpenChange={(open) => !open && setEditingBudget(null)}
          availableCategories={availableCategories}
          editingBudget={editingBudget}
        />
      )}
    </div>
  );
}

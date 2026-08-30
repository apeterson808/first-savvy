import React, { useState, useMemo, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown, Plus, Eye, EyeOff } from 'lucide-react';
import EditableBudgetPill from './EditableBudgetPill';
import BudgetAllocationDonut from './BudgetAllocationDonut';
import QuickAddCategorySheet from '@/components/common/QuickAddCategorySheet';
import ParentBudgetDialog from './ParentBudgetDialog';
import { convertCadence } from '@/utils/cadenceUtils';
import { format } from 'date-fns';
import { getAccountTypeLabel, getAccountTypeOrder } from '@/utils/accountTypeLabels';
import { validateChildBudgetAgainstParent } from '@/utils/budgetValidation';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { toast } from 'sonner';
import { showErrorToast, logError } from '@/components/utils/errorHandler';

const SUGGESTED_TOGGLE_KEY = 'overview_hideSuggested';

export default function BudgetTrackerContainer({
  budgets,
  spendingByCategory,
  incomeByCategory,
  monthStart,
  monthEnd,
  hoveredCategory,
  allIncomeCategories = [],
  allExpenseCategories = [],
  categories = [],
  transactions = [],
  onHoverChange,
}) {
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const [collapsedTypes, setCollapsedTypes] = useState({});
  const [expandedParents, setExpandedParents] = useState({});
  const [updatingBudgetId, setUpdatingBudgetId] = useState(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddClass, setQuickAddClass] = useState(null);
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [parentBudgetDialog, setParentBudgetDialog] = useState({
    open: false,
    parentCategory: null,
    parentBudget: null,
    childCategory: null,
    requestedAmount: 0,
    requestedCadence: 'monthly',
    totalSiblingsAmount: 0,
    overflow: 0,
    siblingBudgets: [],
    pendingUpdate: null,
  });
  const [hideSuggested, setHideSuggested] = useState(() => {
    return localStorage.getItem(SUGGESTED_TOGGLE_KEY) === 'true';
  });

  const toggleSuggested = () => {
    const newVal = !hideSuggested;
    setHideSuggested(newVal);
    localStorage.setItem(SUGGESTED_TOGGLE_KEY, String(newVal));
  };

  const invalidateBudgetQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
    ]);
  }, [queryClient]);

  const updateBudgetMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const result = await firstsavvy.entities.Budget.update(id, data);
      if (data.is_active && data.chart_account_id) {
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', data.chart_account_id);
      }
      return result;
    },
    onSuccess: async () => {
      await invalidateBudgetQueries();
      setUpdatingBudgetId(null);
    },
    onError: (error) => {
      setUpdatingBudgetId(null);
      toast.error('Failed to update budget');
      logError(error, { action: 'overviewUpdateBudget' });
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: async (data) => {
      const result = await firstsavvy.entities.Budget.create(data);
      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', data.chart_account_id);
      const category = categories.find((c) => c.id === data.chart_account_id);
      if (category?.parent_account_id) {
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', category.parent_account_id);
      }
      return result;
    },
    onSuccess: async () => {
      await invalidateBudgetQueries();
      toast.success('Budget created');
    },
    onError: (error) => {
      toast.error('Failed to create budget');
      logError(error, { action: 'overviewCreateBudget' });
    },
  });

  const reorderBudgetMutation = useMutation({
    mutationFn: async ({ budgetId, newOrder }) => {
      await firstsavvy.entities.Budget.update(budgetId, { order: newOrder });
    },
    onError: (error) => {
      toast.error('Failed to reorder');
      logError(error, { action: 'overviewReorder' });
    },
  });

  const incomeBudgets = budgets.filter((b) => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter((b) => b.chartAccount?.class === 'expense');

  const calculateSpendingWithChildren = (categoryId) => {
    const directSpending = spendingByCategory[categoryId] || 0;
    const childBudgets = budgets.filter((b) => b.chartAccount?.parent_account_id === categoryId);
    const childSpending = childBudgets.reduce((sum, childBudget) => {
      return sum + (spendingByCategory[childBudget.chart_account_id] || 0);
    }, 0);
    return directSpending + childSpending;
  };

  const calculateIncomeWithChildren = (categoryId) => {
    const directIncome = incomeByCategory[categoryId] || 0;
    const childBudgets = budgets.filter((b) => b.chartAccount?.parent_account_id === categoryId);
    const childIncome = childBudgets.reduce((sum, childBudget) => {
      return sum + (incomeByCategory[childBudget.chart_account_id] || 0);
    }, 0);
    return directIncome + childIncome;
  };

  const toggleParent = (parentId) => {
    setExpandedParents((prev) => ({
      ...prev,
      [parentId]: !prev[parentId],
    }));
  };

  const toggleType = (typeKey) => {
    setCollapsedTypes((prev) => ({
      ...prev,
      [typeKey]: !prev[typeKey],
    }));
  };

  // Historical averages for suggested amounts
  const historicalAverages = useMemo(() => {
    const averages = {};
    categories.forEach((category) => {
      const categoryTransactions = transactions.filter(
        (t) =>
          t.category_account_id === category.id &&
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

  const handleAmountChange = async (budget, newAmount) => {
    const category = categories.find((c) => c.id === budget.chart_account_id);
    if (!category) return;

    if (category.parent_account_id) {
      const parentCategory = categories.find((c) => c.id === category.parent_account_id);
      const parentBudget = budgets.find((b) => b.chart_account_id === category.parent_account_id);
      const siblingBudgets = budgets
        .filter((b) => {
          const siblingCategory = categories.find((c) => c.id === b.chart_account_id);
          return siblingCategory?.parent_account_id === category.parent_account_id && b.id !== budget.id;
        })
        .map((b) => ({
          id: b.id,
          categoryName: categories.find((c) => c.id === b.chart_account_id)?.display_name || 'Unknown',
          allocated_amount: b.allocated_amount,
          cadence: b.cadence,
        }));

      const validation = validateChildBudgetAgainstParent(
        newAmount,
        'monthly',
        parentBudget,
        budgets.filter((b) => {
          const sc = categories.find((c) => c.id === b.chart_account_id);
          return sc?.parent_account_id === category.parent_account_id;
        }),
        budget.id
      );

      const totalSiblingsAmount = siblingBudgets.reduce(
        (sum, b) => sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', 'monthly'),
        0
      );

      setParentBudgetDialog({
        open: true,
        parentCategory,
        parentBudget,
        childCategory: category,
        requestedAmount: newAmount,
        requestedCadence: 'monthly',
        totalSiblingsAmount,
        overflow: validation.overflow,
        siblingBudgets,
        pendingUpdate: { budgetId: budget.id, newAmount, editedCadence: 'monthly' },
      });
      return;
    }

    setUpdatingBudgetId(budget.id);
    updateBudgetMutation.mutate({
      id: budget.id,
      data: { allocated_amount: newAmount, cadence: budget.cadence || 'monthly' },
    });
  };

  const handleActivateSuggested = async (categoryWithBudget, newAmount) => {
    try {
      const suggestedAmount = newAmount > 0 ? newAmount : historicalAverages[categoryWithBudget.id] || 0;

      if (categoryWithBudget.budget) {
        await firstsavvy.entities.Budget.update(categoryWithBudget.budget.id, {
          allocated_amount: suggestedAmount,
          cadence: 'monthly',
          is_active: true,
        });
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: categoryWithBudget.id,
          allocated_amount: suggestedAmount,
          cadence: 'monthly',
          is_active: true,
        });
      }

      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', categoryWithBudget.id);

      if (categoryWithBudget.parent_account_id) {
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', categoryWithBudget.parent_account_id);
      }

      await invalidateBudgetQueries();
      toast.success('Category activated');
    } catch (err) {
      toast.error('Failed to activate category');
      logError(err, { action: 'overviewActivateSuggested' });
    }
  };

  const handleParentBudgetConfirm = async (result) => {
    const { parentCategory, parentBudget, pendingUpdate, siblingBudgets, requestedCadence } = parentBudgetDialog;
    const { parentAmount, childAmount, siblingAmounts } = result;

    try {
      const parentCadence = parentBudget?.cadence || 'monthly';

      if (parentBudget) {
        await firstsavvy.entities.Budget.update(parentBudget.id, {
          allocated_amount: convertCadence(parentAmount, requestedCadence, parentCadence),
        });
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: parentCategory.id,
          allocated_amount: convertCadence(parentAmount, requestedCadence, 'monthly'),
          cadence: 'monthly',
          is_active: true,
        });
      }

      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', parentCategory.id);

      for (const siblingBudget of siblingBudgets || []) {
        const editedAmount = parseFloat(siblingAmounts[siblingBudget.id]);
        const originalAmount = convertCadence(
          siblingBudget.allocated_amount,
          siblingBudget.cadence,
          requestedCadence
        );
        if (!isNaN(editedAmount) && editedAmount !== originalAmount) {
          await firstsavvy.entities.Budget.update(siblingBudget.id, {
            allocated_amount: convertCadence(editedAmount, requestedCadence, siblingBudget.cadence),
          });
        }
      }

      await queryClient.invalidateQueries({ queryKey: ['budgets'] });

      if (pendingUpdate) {
        if (pendingUpdate.isNewBudget) {
          createBudgetMutation.mutate({
            ...pendingUpdate.budgetData,
            allocated_amount: convertCadence(childAmount, requestedCadence, 'monthly'),
          });
        } else {
          setUpdatingBudgetId(pendingUpdate.budgetId);
          const budget = budgets.find((b) => b.id === pendingUpdate.budgetId);
          const targetCadence = budget?.cadence || 'monthly';
          updateBudgetMutation.mutate({
            id: pendingUpdate.budgetId,
            data: {
              allocated_amount: convertCadence(childAmount, requestedCadence, targetCadence),
              cadence: targetCadence,
            },
          });
        }
      }

      setParentBudgetDialog({
        open: false,
        parentCategory: null,
        parentBudget: null,
        childCategory: null,
        requestedAmount: 0,
        requestedCadence: 'monthly',
        totalSiblingsAmount: 0,
        overflow: 0,
        siblingBudgets: [],
        pendingUpdate: null,
      });

      toast.success(parentBudget ? 'Parent budget updated' : 'Parent budget created');
    } catch (error) {
      toast.error('Failed to update parent budget');
      logError(error, { action: 'overviewParentBudgetConfirm' });
    }
  };

  // Drag and drop handlers
  const handleDragStart = (e, budgetId, sectionKey, index) => {
    setDraggedItem({ budgetId, sectionKey, index });
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDrop = (e, dropIndex, sectionKey, sortedBudgets) => {
    e.preventDefault();
    if (!draggedItem || draggedItem.sectionKey !== sectionKey) {
      setDraggedItem(null);
      setDragOverIndex(null);
      return;
    }

    const draggedBudget = sortedBudgets[draggedItem.index];
    if (!draggedBudget) {
      setDraggedItem(null);
      setDragOverIndex(null);
      return;
    }

    const reordered = [...sortedBudgets];
    reordered.splice(draggedItem.index, 1);
    reordered.splice(dropIndex, 0, draggedBudget);

    reordered.forEach((b, i) => {
      if (b.order !== i) {
        reorderBudgetMutation.mutate({ budgetId: b.id, newOrder: i });
      }
    });

    setDraggedItem(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverIndex(null);
  };

  const groupBudgetsByType = (budgetsList) => {
    const grouped = {};
    budgetsList.forEach((budget) => {
      const accountType = budget.chartAccount?.account_type || 'uncategorized';
      if (!grouped[accountType]) {
        grouped[accountType] = [];
      }
      grouped[accountType].push(budget);
    });
    return grouped;
  };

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

  const totalIncomeActual = incomeBudgets.reduce((sum, b) => {
    return sum + (incomeByCategory[b.chart_account_id] || 0);
  }, 0);

  const totalExpenseActual = expenseBudgets.reduce((sum, b) => {
    return sum + (spendingByCategory[b.chart_account_id] || 0);
  }, 0);

  const netBudgeted = totalIncomeBudgeted - totalExpenseBudgeted;
  const netActual = totalIncomeActual - totalExpenseActual;

  // Merge suggested categories into the budget lists
  const mergeSuggested = (budgetList, allCats, isIncome) => {
    const budgetCategoryIds = new Set(budgetList.map((b) => b.chart_account_id));
    const suggestedCats = allCats.filter(
      (c) =>
        c.budgetStatus === 'suggestion' &&
        !c.parent_account_id &&
        !budgetCategoryIds.has(c.id)
    );

    const suggestedBudgets = suggestedCats.map((cat) => ({
      id: `suggested_${cat.id}`,
      chart_account_id: cat.id,
      allocated_amount: 0,
      is_active: false,
      cadence: 'monthly',
      chartAccount: {
        id: cat.id,
        display_name: cat.display_name,
        class: cat.class,
        account_type: cat.account_type,
        icon: cat.icon,
        color: cat.color,
        parent_account_id: cat.parent_account_id,
        is_active: cat.is_active,
      },
      isSuggested: true,
      suggestedAmount: historicalAverages[cat.id] || 0,
    }));

    return [...budgetList, ...suggestedBudgets];
  };

  const incomeBudgetsWithSuggestions = useMemo(
    () => mergeSuggested(incomeBudgets, allIncomeCategories, true),
    [incomeBudgets, allIncomeCategories, historicalAverages]
  );

  const expenseBudgetsWithSuggestions = useMemo(
    () => mergeSuggested(expenseBudgets, allExpenseCategories, false),
    [expenseBudgets, allExpenseCategories, historicalAverages]
  );

  const renderSection = (title, budgetsList, actualByCategory, isIncome, sectionKey, allCats) => {
    const displayBudgets = hideSuggested
      ? budgetsList.filter((b) => !b.isSuggested)
      : budgetsList;

    if (displayBudgets.length === 0 && allCats.filter((c) => c.budgetStatus !== 'inactive').length === 0) {
      return null;
    }

    const groupedByType = groupBudgetsByType(displayBudgets);
    const sortedTypes = Object.keys(groupedByType).sort((a, b) => {
      return getAccountTypeOrder(a) - getAccountTypeOrder(b);
    });

    return (
      <Card className="shadow-sm border-slate-200 bg-white">
        <CardHeader className="pb-3 pt-4 px-6">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{title}</p>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-slate-500 hover:text-slate-700"
              onClick={() => {
                setQuickAddClass(isIncome ? 'income' : 'expense');
                setShowQuickAdd(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Category
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-4 space-y-4">
          {sortedTypes.map((accountType) => {
            const typeBudgets = groupedByType[accountType];
            const typeKey = `${sectionKey}_${accountType}`;
            const isTypeCollapsed = collapsedTypes[typeKey];

            const parentBudgets = typeBudgets.filter((b) => !b.chartAccount?.parent_account_id);
            const childBudgets = typeBudgets.filter((b) => b.chartAccount?.parent_account_id);

            const sortedBudgets = [...parentBudgets].sort((a, b) => {
              if (a.isSuggested && !b.isSuggested) return 1;
              if (!a.isSuggested && b.isSuggested) return -1;
              const aOrder = a.order ?? 999;
              const bOrder = b.order ?? 999;
              if (aOrder !== bOrder) return aOrder - bOrder;
              const aName = (a.chartAccount?.display_name || '').toLowerCase();
              const bName = (b.chartAccount?.display_name || '').toLowerCase();
              return aName.localeCompare(bName);
            });

            return (
              <div key={accountType} className="border border-slate-200 rounded-lg overflow-hidden">
                <div
                  className="flex items-center gap-2 px-4 py-2 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                  onClick={() => toggleType(typeKey)}
                >
                  {isTypeCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-slate-600" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-600" />
                  )}
                  <span className="text-sm font-medium text-slate-700">
                    {getAccountTypeLabel(accountType)}
                  </span>
                </div>
                {!isTypeCollapsed && (
                  <div className="px-4 py-3 space-y-3">
                    {sortedBudgets.map((budget, index) => {
                      const children = childBudgets.filter(
                        (c) => c.chartAccount?.parent_account_id === budget.chart_account_id
                      );
                      const hasChildren = children.length > 0;
                      const isExpanded = expandedParents[budget.id] !== false;
                      const isDragging = draggedItem?.budgetId === budget.id;
                      const isDragOver = dragOverIndex === index && draggedItem?.sectionKey === sectionKey;
                      const isSuggested = !!budget.isSuggested;

                      return (
                        <div
                          key={budget.id}
                          draggable={!isSuggested}
                          onDragStart={(e) => handleDragStart(e, budget.id, sectionKey, index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={(e) => handleDrop(e, index, sectionKey, sortedBudgets)}
                          onDragEnd={handleDragEnd}
                          className={`transition-all ${
                            isDragging ? 'opacity-40' : ''
                          } ${
                            isDragOver ? 'border-t-2 border-blue-400' : ''
                          }`}
                        >
                          <div className="relative">
                            <EditableBudgetPill
                              budget={budget}
                              actualAmount={
                                isSuggested
                                  ? 0
                                  : isIncome
                                  ? calculateIncomeWithChildren(budget.chart_account_id)
                                  : calculateSpendingWithChildren(budget.chart_account_id)
                              }
                              isIncome={isIncome}
                              isParent={hasChildren}
                              isExpanded={isExpanded}
                              onToggle={hasChildren ? () => toggleParent(budget.id) : undefined}
                              onAmountChange={
                                isSuggested
                                  ? undefined
                                  : (newAmount) => handleAmountChange(budget, newAmount)
                              }
                              onActivate={
                                isSuggested
                                  ? (newAmount) => {
                                      const cat = allCats.find((c) => c.id === budget.chart_account_id);
                                      if (cat) handleActivateSuggested(cat, newAmount);
                                    }
                                  : undefined
                              }
                              isSuggested={isSuggested}
                              isLoading={updatingBudgetId === budget.id}
                              dragHandleProps={
                                isSuggested
                                  ? null
                                  : {
                                      onDragStart: (e) => handleDragStart(e, budget.id, sectionKey, index),
                                    }
                              }
                            />
                          </div>
                          {hasChildren && isExpanded && (
                            <div className="ml-6 mt-2 space-y-2">
                              {children.map((childBudget) => {
                                const baseAmount = parseFloat(childBudget.allocated_amount || 0);
                                const rolloverAmount = parseFloat(childBudget.accumulated_rollover || 0);
                                const rolloverEnabled = childBudget.rollover_enabled || false;
                                const effectiveAmount = rolloverEnabled
                                  ? baseAmount + rolloverAmount
                                  : baseAmount;
                                return (
                                  <div key={childBudget.id}>
                                    <EditableBudgetPill
                                      budget={childBudget}
                                      actualAmount={actualByCategory[childBudget.chart_account_id] || 0}
                                      isIncome={isIncome}
                                      isChild={true}
                                      allocatedAmount={convertCadence(
                                        effectiveAmount,
                                        childBudget.cadence || 'monthly',
                                        'monthly'
                                      )}
                                      onAmountChange={(newAmount) => handleAmountChange(childBudget, newAmount)}
                                      isLoading={updatingBudgetId === childBudget.id}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    );
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
        <div className="space-y-4">
          {/* Suggested toggle */}
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={toggleSuggested}
            >
              {hideSuggested ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="text-xs">{hideSuggested ? 'Show Suggested' : 'Hide Suggested'}</span>
            </Button>
          </div>

          {renderSection(
            'Income Categories',
            incomeBudgetsWithSuggestions,
            incomeByCategory,
            true,
            'income',
            allIncomeCategories
          )}
          {renderSection(
            'Expense Categories',
            expenseBudgetsWithSuggestions,
            spendingByCategory,
            false,
            'expense',
            allExpenseCategories
          )}

          {incomeBudgets.length === 0 && expenseBudgets.length === 0 && (
            <Card className="shadow-sm border-slate-200 bg-white">
              <CardContent className="pt-12 pb-12 text-center">
                <p className="text-slate-500 mb-2">No budgets have been set up yet.</p>
                <p className="text-sm text-slate-400">
                  Use the Add Category button above or go to the Modify Budget tab to create your first budget.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sticky sidebar */}
        <div className="lg:sticky lg:top-4 lg:self-start space-y-4">
          <BudgetAllocationDonut
            budgets={budgets}
            groups={[{ id: 'expenses', name: 'Expenses', type: 'expense' }]}
            totalIncome={totalIncomeBudgeted}
          />
          <Card className="shadow-sm border-slate-200 bg-white">
            <CardContent className="p-4">
              {hoveredCategory ? (
                <div>
                  <div className="mb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: hoveredCategory.color }}
                      />
                      <h3 className="text-sm font-semibold text-slate-900">{hoveredCategory.name}</h3>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {((hoveredCategory.spent / hoveredCategory.budgeted) * 100).toFixed(1)}% used
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Budgeted</div>
                      <div className="text-xl font-bold text-slate-900">
                        ${hoveredCategory.budgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Actual</div>
                      <div className="text-xl font-bold text-slate-900">
                        ${hoveredCategory.spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200">
                      <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Remaining</div>
                      <div
                        className={`text-xl font-bold ${
                          hoveredCategory.budgeted - hoveredCategory.spent >= 0
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        {hoveredCategory.budgeted - hoveredCategory.spent >= 0 ? '+' : '-'}$
                        {Math.abs(hoveredCategory.budgeted - hoveredCategory.spent).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="mb-3">
                    <h3 className="text-sm font-semibold text-slate-900">Budget Overview</h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {format(monthStart, 'MMM d')} - {format(monthEnd, 'MMM d, yyyy')}
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <TrendingUp className="w-3 h-3 text-green-600" />
                        <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Income</span>
                      </div>
                      <div className="text-xl font-bold text-slate-900">
                        ${totalIncomeActual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-xs text-slate-500">
                        of ${totalIncomeBudgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} budgeted
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <TrendingDown className="w-3 h-3 text-red-600" />
                        <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Expenses</span>
                      </div>
                      <div className="text-xl font-bold text-slate-900">
                        ${totalExpenseActual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-xs text-slate-500">
                        of ${totalExpenseBudgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} budgeted
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Net</span>
                      </div>
                      <div className={`text-xl font-bold ${netActual >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {netActual >= 0 ? '+' : '-'}$
                        {Math.abs(netActual).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-xs text-slate-500">
                        vs {netBudgeted >= 0 ? '+' : '-'}$
                        {Math.abs(netBudgeted).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} planned
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ParentBudgetDialog
        open={parentBudgetDialog.open}
        onOpenChange={(open) => setParentBudgetDialog((prev) => ({ ...prev, open }))}
        parentCategory={parentBudgetDialog.parentCategory}
        parentBudget={parentBudgetDialog.parentBudget}
        childCategory={parentBudgetDialog.childCategory}
        requestedAmount={parentBudgetDialog.requestedAmount}
        requestedCadence={parentBudgetDialog.requestedCadence}
        totalSiblingsAmount={parentBudgetDialog.totalSiblingsAmount}
        overflow={parentBudgetDialog.overflow}
        siblingBudgets={parentBudgetDialog.siblingBudgets}
        onConfirm={handleParentBudgetConfirm}
        onCancel={() => setParentBudgetDialog((prev) => ({ ...prev, open: false }))}
      />

      <QuickAddCategorySheet
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
        initialClass={quickAddClass}
        onCategoryCreated={() => {
          invalidateBudgetQueries();
        }}
      />
    </>
  );
}

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Plus, ChevronDown, ChevronRight, Pencil } from 'lucide-react';

function formatCurrencyShort(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import EditableBudgetPill from './EditableBudgetPill';
import SpendingPaceCard from './SpendingPaceCard';
import ReimbursablesCard from './ReimbursablesCard';
import BudgetDetailPanel from './BudgetDetailPanel';
import GroupBudgetBar from './GroupBudgetBar';
import AddGroupSheet from './AddGroupSheet';
import AccountCreationDialog from '@/components/banking/AccountCreationDialog';
import ParentBudgetDialog from './ParentBudgetDialog';
import BeyondMonthlySection from './BeyondMonthlySection';
import SavingsDetailPanel from './SavingsDetailPanel';
import BucketDetailDrawer from './BucketDetailDrawer';
import MoveMoneyDialog from './MoveMoneyDialog';
import { useBeyondMonthly } from '@/hooks/useBeyondMonthly';
import { convertCadence } from '@/utils/cadenceUtils';

import { validateChildBudgetAgainstParent } from '@/utils/budgetValidation';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { toast } from 'sonner';
import { showErrorToast, logError } from '@/components/utils/errorHandler';

export default function BudgetTrackerContainer({
  budgets,
  spendingByCategory,
  incomeByCategory,
  allIncomeCategories = [],
  allExpenseCategories = [],
  categories = [],
  transactions = [],
  budgetGroups = [],
  accounts = [],
  onHoverChange,
  hideSuggested = false,
  selectedMonth = new Date(),
  savingsLinkedAccountIds = [],
  savingsMonthlySetaside = 0,
}) {
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();
  const beyond = useBeyondMonthly();
  const linkedAccountSet = new Set(savingsLinkedAccountIds);


  const [expandedParents, setExpandedParents] = useState({});
  const [updatingBudgetId, setUpdatingBudgetId] = useState(null);
  const [showAccountDialog, setShowAccountDialog] = useState(false);
  const [accountDialogPrefill, setAccountDialogPrefill] = useState(null);
  const [dragState, setDragState] = useState(null);
  const [selectedBudgetId, setSelectedBudgetId] = useState(null);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [selectedSavingsBucketId, setSelectedSavingsBucketId] = useState(null);
  const [drawerBucket, setDrawerBucket] = useState(null);
  const [moveMoneyBucket, setMoveMoneyBucket] = useState(null);
  const [defaultGroupsCreated, setDefaultGroupsCreated] = useState(false);
  const [addGroupClass, setAddGroupClass] = useState(null);
  const [editGroup, setEditGroup] = useState(null);
  const [groupSelectModal, setGroupSelectModal] = useState({ open: false, category: null, amount: 0, cadence: 'monthly' });

  useEffect(() => {
    setSelectedBudgetId(null);
    setSelectedSavingsBucketId(null);
  }, [activeProfile?.id]);

  // Auto-create default groups and assign ungrouped budgets
  useEffect(() => {
    if (!activeProfile?.id || defaultGroupsCreated) return;
    if (budgets.length === 0) return;

    const hasAnyGroups = budgetGroups.length > 0;
    const hasUngrouped = budgets.some((b) => !b.group_id);

    if (!hasAnyGroups || hasUngrouped) {
      (async () => {
        try {
          const incomeGroupName = 'Income';
          const expenseGroupName = 'General Expenses';

          let incomeGroupId = null;
          let expenseGroupId = null;

          // Find or create income default group
          if (budgets.some((b) => b.chartAccount?.class === 'income' && !b.group_id)) {
            const existingIncome = budgetGroups.find((g) => g.class === 'income' && g.name === incomeGroupName);
            if (existingIncome) {
              incomeGroupId = existingIncome.id;
            } else {
              const { data, error } = await firstsavvy.supabase
                .from('budget_groups')
                .insert({
                  profile_id: activeProfile.id,
                  name: incomeGroupName,
                  class: 'income',
                  sort_order: 0,
                })
                .select('id')
                .single();
              if (!error) incomeGroupId = data.id;
            }
          }

          // Find or create expense default group
          if (budgets.some((b) => b.chartAccount?.class === 'expense' && !b.group_id)) {
            const existingExpense = budgetGroups.find((g) => g.class === 'expense' && g.name === expenseGroupName);
            if (existingExpense) {
              expenseGroupId = existingExpense.id;
            } else {
              const { data, error } = await firstsavvy.supabase
                .from('budget_groups')
                .insert({
                  profile_id: activeProfile.id,
                  name: expenseGroupName,
                  class: 'expense',
                  sort_order: 0,
                })
                .select('id')
                .single();
              if (!error) expenseGroupId = data.id;
            }
          }

          // Assign ungrouped budgets to default groups
          const ungroupedBudgets = budgets.filter((b) => !b.group_id);
          for (const budget of ungroupedBudgets) {
            const groupId = budget.chartAccount?.class === 'income' ? incomeGroupId : expenseGroupId;
            if (groupId) {
              await firstsavvy.supabase
                .from('budgets')
                .update({ group_id: groupId })
                .eq('id', budget.id);
            }
          }

          if (incomeGroupId || expenseGroupId) {
            await invalidateBudgetQueries();
          }
          setDefaultGroupsCreated(true);
        } catch (err) {
          logError(err, { action: 'createDefaultGroups' });
          setDefaultGroupsCreated(true);
        }
      })();
    } else {
      setDefaultGroupsCreated(true);
    }
  }, [activeProfile?.id, budgets, budgetGroups, defaultGroupsCreated]);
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
  const handleSelectBudget = useCallback((chartAccountId) => {
    setSelectedSavingsBucketId(null);
    setSelectedBudgetId((prev) => (prev === chartAccountId ? null : chartAccountId));
  }, []);

  const handleBackToDonut = useCallback(() => {
    setSelectedBudgetId(null);
  }, []);

  const activateSuggestedRef = useRef(null);

  const invalidateBudgetQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['budget-groups'] }),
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

  const incomeBudgets = budgets.filter((b) => b.chartAccount?.class === 'income' && b.is_active !== false);
  const expenseBudgets = budgets.filter((b) => b.chartAccount?.class === 'expense' && b.is_active !== false && !linkedAccountSet.has(b.chart_account_id));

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

  const toggleGroupCollapse = (groupId) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleAssignToGroup = async (budgetId, groupId) => {
    try {
      await firstsavvy.supabase
        .from('budgets')
        .update({ group_id: groupId || null })
        .eq('id', budgetId);
      await invalidateBudgetQueries();
      toast.success(groupId ? 'Moved to group' : 'Removed from group');
    } catch (err) {
      toast.error('Failed to move category');
      logError(err, { action: 'assignBudgetToGroup' });
    }
  };

  const handleAddGroupClick = (classType) => {
    setAddGroupClass(classType);
    setEditGroup(null);
    setShowAddGroup(true);
  };

  const handleEditGroup = (group) => {
    setEditGroup(group);
    setAddGroupClass(group.class);
    setShowAddGroup(true);
  };

  // Historical averages for suggested amounts
  const historicalAverages = useMemo(() => {
    const averages = {};
    categories.forEach((category) => {
      const childCategories = categories.filter(c => c.parent_account_id === category.id);
      const relevantCategoryIds = [category.id, ...childCategories.map(c => c.id)];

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

  const handleRemoveBudget = async (budget) => {
    try {
      setUpdatingBudgetId(budget.id);
      await firstsavvy.entities.Budget.update(budget.id, { is_active: false });
      await invalidateBudgetQueries();
      toast.success('Removed from budget');
    } catch (err) {
      toast.error('Failed to remove budget');
      logError(err, { action: 'overviewRemoveBudget' });
    } finally {
      setUpdatingBudgetId(null);
    }
  };

  const handleSuggestedActivate = (category, newAmount, newCadence = 'monthly') => {
    const availableGroups = budgetGroups.filter((g) => g.class === category.class);
    if (availableGroups.length === 1) {
      handleActivateSuggested(category, newAmount, availableGroups[0].id, newCadence);
    } else if (availableGroups.length > 1) {
      setGroupSelectModal({ open: true, category, amount: newAmount, cadence: newCadence });
    } else {
      handleActivateSuggested(category, newAmount, null, newCadence);
    }
  };

  const handleActivateSuggested = async (categoryWithBudget, newAmount, targetGroupId = null, newCadence = 'monthly') => {
    try {
      const suggestedAmount = newAmount > 0 ? newAmount : historicalAverages[categoryWithBudget.id] || 0;
      const monthlyAmount = convertCadence(suggestedAmount, newCadence, 'monthly');
      const budgetData = {
        allocated_amount: monthlyAmount,
        cadence: 'monthly',
        is_active: true,
        ...(targetGroupId ? { group_id: targetGroupId } : {}),
      };

      if (categoryWithBudget.budget) {
        await firstsavvy.entities.Budget.update(categoryWithBudget.budget.id, budgetData);
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: categoryWithBudget.id,
          ...budgetData,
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
  activateSuggestedRef.current = handleActivateSuggested;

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
  const handleDragStart = (e, budget, sectionKey) => {
    setDragState({
      dragId: budget.id,
      isSuggested: !!budget.isSuggested,
      sourceSection: sectionKey,
      hoverGroupId: null,
      hoverBeforeBudgetId: null,
    });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', budget.id);
  };

  const handleDragOverItem = (e, budgetId, nextBudgetId, groupId, sectionKey) => {
    if (!dragState || dragState.sourceSection !== sectionKey) return;
    if (dragState.dragId === budgetId) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const beforeId = e.clientY < midY ? budgetId : (nextBudgetId || null);
    setDragState(prev => {
      if (!prev) return null;
      if (prev.hoverBeforeBudgetId === beforeId && prev.hoverGroupId === groupId) return prev;
      return { ...prev, hoverBeforeBudgetId: beforeId, hoverGroupId: groupId };
    });
  };

  const handleDragOverGroupArea = (e, groupId, sectionKey) => {
    if (!dragState || dragState.sourceSection !== sectionKey) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragState(prev => {
      if (!prev) return null;
      if (prev.hoverBeforeBudgetId === null && prev.hoverGroupId === groupId) return prev;
      return { ...prev, hoverBeforeBudgetId: null, hoverGroupId: groupId };
    });
  };

  const handleDrop = async (e, sectionKey, flatItems, allCats) => {
    e.preventDefault();
    const current = dragState;
    setDragState(null);
    if (!current || current.sourceSection !== sectionKey) return;
    if (current.hoverGroupId === null) return;

    const { dragId, isSuggested, hoverGroupId, hoverBeforeBudgetId } = current;
    const draggedItem = flatItems.find(fi => fi.budget.id === dragId);
    if (!draggedItem) return;

    if (isSuggested) {
      const cat = allCats.find(c => c.id === draggedItem.budget.chart_account_id);
      if (cat) {
        await handleActivateSuggested(cat, draggedItem.budget.suggestedAmount || 0, hoverGroupId);
      }
      return;
    }

    const targetGroupItems = flatItems
      .filter(fi => fi.groupId === hoverGroupId && fi.budget.id !== dragId)
      .sort((a, b) => (a.budget.order ?? 999) - (b.budget.order ?? 999));

    let insertIdx = targetGroupItems.length;
    if (hoverBeforeBudgetId !== null) {
      insertIdx = targetGroupItems.findIndex(fi => fi.budget.id === hoverBeforeBudgetId);
      if (insertIdx === -1) insertIdx = targetGroupItems.length;
    }
    const reorderedTarget = [...targetGroupItems];
    reorderedTarget.splice(insertIdx, 0, draggedItem);

    const updates = [];
    if (draggedItem.groupId !== hoverGroupId) {
      updates.push(
        (async () => {
          const { error } = await firstsavvy.supabase
            .from('budgets')
            .update({ group_id: hoverGroupId || null })
            .eq('id', draggedItem.budget.id);
          if (error) throw error;
        })()
      );
    }

    reorderedTarget.forEach((fi, i) => {
      if (fi.budget.order !== i) {
        updates.push(firstsavvy.entities.Budget.update(fi.budget.id, { order: i }));
      }
    });

    if (draggedItem.groupId !== hoverGroupId) {
      const sourceGroupItems = flatItems
        .filter(fi => fi.groupId === draggedItem.groupId && fi.budget.id !== dragId)
        .sort((a, b) => (a.budget.order ?? 999) - (b.budget.order ?? 999));
      sourceGroupItems.forEach((fi, i) => {
        if (fi.budget.order !== i) {
          updates.push(firstsavvy.entities.Budget.update(fi.budget.id, { order: i }));
        }
      });
    }

    try {
      await Promise.all(updates);
      await invalidateBudgetQueries();
      if (draggedItem.groupId !== hoverGroupId) {
        toast.success('Moved to group');
      }
    } catch (err) {
      toast.error('Failed to move category');
      logError(err, { action: 'dragDrop' });
    }
  };

  const handleDragEnd = () => {
    setDragState(null);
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
  }, 0) + savingsMonthlySetaside;

  const totalExpenseActual = expenseBudgets.reduce((sum, b) => sum + (spendingByCategory[b.chart_account_id] || 0), 0);



  // Merge suggested categories into the budget lists
  const mergeSuggested = (budgetList, allCats, isIncome) => {
    const budgetCategoryIds = new Set(budgetList.map((b) => b.chart_account_id));
    const suggestedCats = allCats.filter(
      (c) =>
        c.budgetStatus === 'suggestion' &&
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

  const sectionGroups = useMemo(() => {
    const byClass = { income: [], expense: [] };
    budgetGroups.forEach((g) => {
      if (byClass[g.class]) byClass[g.class].push(g);
    });
    return byClass;
  }, [budgetGroups]);

  const selectedBudget = useMemo(() => {
    if (!selectedBudgetId) return null;
    return (
      budgets.find((b) => b.chart_account_id === selectedBudgetId) ||
      incomeBudgetsWithSuggestions.find((b) => b.chart_account_id === selectedBudgetId) ||
      expenseBudgetsWithSuggestions.find((b) => b.chart_account_id === selectedBudgetId) ||
      null
    );
  }, [selectedBudgetId, budgets, incomeBudgetsWithSuggestions, expenseBudgetsWithSuggestions]);

  const selectedBudgetIsIncome = selectedBudget?.chartAccount?.class === 'income';

  const handleDetailAmountChange = useCallback(
    async (newAmount) => {
      if (!selectedBudget) return;
      if (selectedBudget.isSuggested) {
        const cat = categories.find((c) => c.id === selectedBudget.chart_account_id);
        if (cat && activateSuggestedRef.current) {
          await activateSuggestedRef.current(cat, newAmount);
        }
      } else {
        await handleAmountChange(selectedBudget, newAmount);
      }
    },
    [selectedBudget, categories]
  );

  const renderBudgetItem = (budget, index, sectionKey, sortedBudgets, childBudgets, actualByCategory, isIncome, allCats, budgetId, nextBudgetId, groupId, isDragging = false) => {
    const children = childBudgets.filter(
      (c) => c.chartAccount?.parent_account_id === budget.chart_account_id
    );
    const hasChildren = children.length > 0;
    const isExpanded = expandedParents[budget.id] !== false;
    const isSuggested = !!budget.isSuggested;
    const showDropBefore = dragState?.dragId !== budget.id && dragState?.hoverBeforeBudgetId === budgetId && dragState?.hoverGroupId === groupId && dragState?.sourceSection === sectionKey;

    return (
      <div
        key={budget.id}
        draggable
        onDragStart={(e) => handleDragStart(e, budget, sectionKey)}
        onDragOver={(e) => handleDragOverItem(e, budgetId, nextBudgetId, groupId, sectionKey)}
        onDragEnd={handleDragEnd}
        className={`transition-all duration-200 ${isDragging ? 'opacity-40' : ''}`}
      >
        {showDropBefore && (
          <div className="h-0.5 -mx-1 mb-1 rounded-full bg-blue-500" />
        )}
        <div className="relative">
          <EditableBudgetPill
            budget={budget}
            suggestedAmount={isSuggested ? budget.suggestedAmount : undefined}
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
                ? (newAmount, newCadence) => {
                    const cat = allCats.find((c) => c.id === budget.chart_account_id);
                    if (cat) handleSuggestedActivate(cat, newAmount, newCadence);
                  }
                : undefined
            }
            onRemove={
              isSuggested
                ? undefined
                : () => handleRemoveBudget(budget)
            }
            isSuggested={isSuggested}
            isLoading={updatingBudgetId === budget.id}
            isSelected={selectedBudgetId === budget.chart_account_id}
            onSelect={handleSelectBudget}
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
                    isSelected={selectedBudgetId === childBudget.chart_account_id}
                    onSelect={handleSelectBudget}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSection = (title, budgetsList, actualByCategory, isIncome, sectionKey, allCats) => {
    const displayBudgets = hideSuggested
      ? budgetsList.filter((b) => !b.isSuggested)
      : budgetsList;

    if (displayBudgets.length === 0 && allCats.filter((c) => c.budgetStatus !== 'inactive').length === 0) {
      return null;
    }

    const parentBudgetIds = new Set(
      displayBudgets
        .filter((b) => !b.chartAccount?.parent_account_id)
        .map((b) => b.chart_account_id)
    );
    const parentBudgets = displayBudgets.filter((b) => !b.chartAccount?.parent_account_id);
    const childBudgets = displayBudgets.filter(
      (b) => b.chartAccount?.parent_account_id && parentBudgetIds.has(b.chartAccount.parent_account_id)
    );
    const orphanedChildBudgets = displayBudgets.filter(
      (b) => b.chartAccount?.parent_account_id && !parentBudgetIds.has(b.chartAccount.parent_account_id)
    );

    const sortedBudgets = [...parentBudgets, ...orphanedChildBudgets].sort((a, b) => {
      if (a.isSuggested && !b.isSuggested) return 1;
      if (!a.isSuggested && b.isSuggested) return -1;
      const aOrder = a.order ?? 999;
      const bOrder = b.order ?? 999;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aName = (a.chartAccount?.display_name || '').toLowerCase();
      const bName = (b.chartAccount?.display_name || '').toLowerCase();
      return aName.localeCompare(bName);
    });

    const groups = sectionGroups[sectionKey] || [];

    const budgetsByGroup = (groupId) =>
      sortedBudgets.filter((b) => (b.group_id || null) === groupId);
    const ungroupedBudgets = budgetsByGroup(null);

    // Include top-level items and subcategories whose parent is not displayed.
    const flatItems = [];
    const draggableItems = sortedBudgets.filter(
      (item) =>
        !item.chartAccount?.parent_account_id ||
        !parentBudgetIds.has(item.chartAccount.parent_account_id)
    );
    groups.forEach(group => {
      draggableItems
        .filter(item => (item.group_id || null) === group.id)
        .forEach(item => flatItems.push({ budget: item, groupId: group.id }));
    });
    draggableItems
      .filter(item => (item.group_id || null) === null)
      .forEach(item => flatItems.push({ budget: item, groupId: null }));

    // Build items by group for display (with live reorder during drag)
    const itemsByGroup = new Map();
    groups.forEach(group => itemsByGroup.set(group.id, []));
    itemsByGroup.set(null, []);
    flatItems.forEach(fi => {
      itemsByGroup.get(fi.groupId)?.push(fi);
    });

    if (dragState && dragState.sourceSection === sectionKey && dragState.hoverGroupId !== null) {
      const draggedItem = flatItems.find(fi => fi.budget.id === dragState.dragId);
      if (draggedItem) {
        const sourceList = itemsByGroup.get(draggedItem.groupId) || [];
        const idx = sourceList.findIndex(fi => fi.budget.id === dragState.dragId);
        if (idx !== -1) sourceList.splice(idx, 1);

        const targetList = itemsByGroup.get(dragState.hoverGroupId) || [];
        const newItem = { ...draggedItem, groupId: dragState.hoverGroupId, isDragging: true };
        if (dragState.hoverBeforeBudgetId === null) {
          targetList.push(newItem);
        } else {
          const insertIdx = targetList.findIndex(fi => fi.budget.id === dragState.hoverBeforeBudgetId);
          if (insertIdx === -1) {
            targetList.push(newItem);
          } else {
            targetList.splice(insertIdx, 0, newItem);
          }
        }
      }
    }

    const displayByGroup = (groupId) => itemsByGroup.get(groupId) || [];
    const displayUngrouped = displayByGroup(null);

    const computeGroupTotals = (groupDisplayItems) => {
      let totalBudgeted = 0;
      let totalActual = 0;
      groupDisplayItems.forEach(({ budget: b }) => {
        const baseAmount = parseFloat(b.allocated_amount || 0);
        const rolloverAmount = parseFloat(b.accumulated_rollover || 0);
        const rolloverEnabled = b.rollover_enabled || false;
        const effectiveAmount = rolloverEnabled ? baseAmount + rolloverAmount : baseAmount;
        totalBudgeted += convertCadence(effectiveAmount, b.cadence || 'monthly', 'monthly');
        totalActual += isIncome
          ? calculateIncomeWithChildren(b.chart_account_id)
          : calculateSpendingWithChildren(b.chart_account_id);
      });
      return { totalBudgeted, totalActual };
    };

    const classType = isIncome ? 'income' : 'expense';

    const renderGroupCard = (group, groupDisplayItems, isDefaultUngrouped = false) => {
      if (groupDisplayItems.length === 0 && !group.id) return null;
      const isCollapsed = group.id ? (collapsedGroups[group.id] || false) : false;
      const { totalBudgeted, totalActual } = computeGroupTotals(groupDisplayItems);
      const remaining = totalBudgeted - totalActual;
      const isOver = remaining < 0;

      const footerNumbers = (
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs tabular-nums text-slate-500">
            {formatCurrencyShort(totalActual)} / {formatCurrencyShort(totalBudgeted)}
          </span>
          <span
            className={`text-xs font-semibold tabular-nums ${
              isOver ? 'text-red-600' : isIncome ? 'text-slate-600' : 'text-green-600'
            }`}
          >
            {isOver
              ? `${formatCurrencyShort(Math.abs(remaining))} over`
              : `${formatCurrencyShort(remaining)} ${isIncome ? 'budgeted' : 'left'}`}
          </span>
        </div>
      );

      const groupBudgetsForBar = groupDisplayItems.map(di => di.budget);

      const getNextVisibleBudgetId = (index) => {
        for (let i = index + 1; i < groupDisplayItems.length; i++) {
          if (groupDisplayItems[i].budget.id !== dragState?.dragId) {
            return groupDisplayItems[i].budget.id;
          }
        }
        return null;
      };

      return (
        <Card
          key={group.id || 'ungrouped'}
          className="shadow-sm border-slate-200 bg-white overflow-hidden"
          onDragOver={(e) => handleDragOverGroupArea(e, group.id, sectionKey)}
          onDrop={(e) => handleDrop(e, sectionKey, flatItems, allCats)}
        >
          <CardHeader className="py-0 px-4 cursor-pointer select-none hover:bg-slate-50/50 transition-colors" onClick={() => group.id && toggleGroupCollapse(group.id)}>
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="h-7 w-7 p-0 flex items-center justify-center rounded hover:bg-slate-200 text-slate-400"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenuItem
                    onClick={() => {
                      setAccountDialogPrefill({ fromBudgeting: true, section: classType });
                      setShowAccountDialog(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5 mr-2" />
                    Add Category
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleAddGroupClick(classType)}>
                    <Plus className="h-3.5 w-3.5 mr-2" />
                    Add Group
                  </DropdownMenuItem>
                  {group.id && (
                    <DropdownMenuItem onClick={() => handleEditGroup(group)}>
                      <Pencil className="h-3.5 w-3.5 mr-2" />
                      Edit Group
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          {isCollapsed && totalBudgeted > 0 ? (
            <div className="px-4 pb-3">
              <GroupBudgetBar budgets={groupBudgetsForBar} isIncome={isIncome} footerRight={footerNumbers} />
            </div>
          ) : !isCollapsed ? (
            <CardContent
              className="px-4 pb-4 space-y-2"
              onDragOver={(e) => handleDragOverGroupArea(e, group.id, sectionKey)}
            >
              {groupDisplayItems.length === 0 ? (
                <div
                  className="h-12 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400"
                  onDragOver={(e) => handleDragOverGroupArea(e, group.id, sectionKey)}
                >
                  Drop categories here
                </div>
              ) : (
                <>
                  {groupDisplayItems.map((di, index) =>
                    renderBudgetItem(
                      di.budget,
                      index,
                      sectionKey,
                      groupDisplayItems.map(d => d.budget),
                      childBudgets,
                      actualByCategory,
                      isIncome,
                      allCats,
                      di.budget.id,
                      getNextVisibleBudgetId(index),
                      di.groupId,
                      di.isDragging
                    )
                  )}
                  {dragState?.sourceSection === sectionKey && dragState?.hoverGroupId === group.id && dragState?.hoverBeforeBudgetId === null && (
                    <div className="h-0.5 -mx-1 rounded-full bg-blue-500" />
                  )}
                </>
              )}
            </CardContent>
          ) : null}
        </Card>
      );
    };

    return (
      <div className="space-y-3">
        {groups.map((group) => renderGroupCard(group, displayByGroup(group.id)))}
        {displayUngrouped.length > 0 && (
          renderGroupCard({ id: null, name: 'Suggested' }, displayUngrouped, true)
        )}
      </div>
    );
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_414px] gap-4">
        <div className="space-y-4">
          {renderSection(
            'Income',
            incomeBudgetsWithSuggestions,
            incomeByCategory,
            true,
            'income',
            allIncomeCategories
          )}
          {renderSection(
            'Expenses',
            expenseBudgetsWithSuggestions,
            spendingByCategory,
            false,
            'expense',
            allExpenseCategories
          )}

          <BeyondMonthlySection
            accounts={accounts}
            categories={categories}
            transactions={transactions}
            selectedBucketId={selectedSavingsBucketId}
            onSelectBucket={(id) => {
              setSelectedSavingsBucketId(id);
              setSelectedBudgetId(null);
            }}
            onViewFullDetails={(bucket) => setDrawerBucket(bucket)}
          />

          {incomeBudgets.length === 0 && expenseBudgets.length === 0 && (
            <Card className="shadow-sm border-slate-200 bg-white">
              <CardContent className="pt-12 pb-12 text-center">
                <p className="text-slate-500 mb-2">No budgets have been set up yet.</p>
                <p className="text-sm text-slate-400">
                  Use the Add button above or go to the Modify Budget tab to create your first budget.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {selectedBudget ? (
            <BudgetDetailPanel
              budget={selectedBudget}
              isIncome={selectedBudgetIsIncome}
              selectedMonth={selectedMonth}
              categories={categories}
              transactions={transactions}
              onAmountChange={handleDetailAmountChange}
              onBack={() => { setSelectedBudgetId(null); }}
              isLoading={updatingBudgetId === selectedBudget.id}
            />
          ) : selectedSavingsBucketId ? (
            <SavingsBucketSidebar
              bucketId={selectedSavingsBucketId}
              categories={categories}
              transactions={transactions}
              onBack={() => setSelectedSavingsBucketId(null)}
              onViewFullDetails={(bucket) => setDrawerBucket(bucket)}
              onMoveMoney={(bucket) => { setMoveMoneyBucket(bucket); setDrawerBucket(bucket); }}
              onEditBucket={(bucket) => setDrawerBucket(null)}
              onDeleteBucket={(bucket) => setDrawerBucket(null)}
            />
          ) : (
            <>
              <SpendingPaceCard
                budgets={budgets}
                spendingByCategory={spendingByCategory}
                selectedMonth={selectedMonth}
                totalExpenseBudgeted={totalExpenseBudgeted}
                totalExpenseActual={totalExpenseActual}
                savingsLinkedAccountIds={savingsLinkedAccountIds}
              />
              <ReimbursablesCard
                transactions={transactions}
                accounts={accounts}
              />
            </>
          )}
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

      <AccountCreationDialog
        open={showAccountDialog}
        onOpenChange={setShowAccountDialog}
        prefillData={accountDialogPrefill}
        onAccountCreated={() => {
          invalidateBudgetQueries();
        }}
      />

      <Dialog open={groupSelectModal.open} onOpenChange={(open) => setGroupSelectModal((prev) => ({ ...prev, open }))}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Choose a group</DialogTitle>
            <DialogDescription>
              Where should "{groupSelectModal.category?.display_name}" go?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            {budgetGroups
              .filter((g) => g.class === groupSelectModal.category?.class)
              .map((group) => (
                <button
                  key={group.id}
                  onClick={() => {
                    handleActivateSuggested(groupSelectModal.category, groupSelectModal.amount, group.id, groupSelectModal.cadence);
                    setGroupSelectModal({ open: false, category: null, amount: 0, cadence: 'monthly' });
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-100 transition-colors text-sm font-medium text-slate-700 border border-slate-200 hover:border-slate-300"
                >
                  {group.name}
                </button>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      <AddGroupSheet
        open={showAddGroup}
        onOpenChange={setShowAddGroup}
        classType={addGroupClass}
        editGroup={editGroup}
        onGroupCreated={() => {
          invalidateBudgetQueries();
        }}
      />

      <BucketDetailDrawer
        bucket={drawerBucket}
        categories={categories}
        onEdit={() => setDrawerBucket(null)}
        onDelete={() => setDrawerBucket(null)}
        onMoveMoney={() => setMoveMoneyBucket(drawerBucket)}
      />

      <MoveMoneyDialog
        open={!!moveMoneyBucket}
        onOpenChange={(open) => { if (!open) setMoveMoneyBucket(null); }}
        sourceBucket={moveMoneyBucket}
        buckets={beyond.buckets}
        emergencySurplus={parseFloat(beyond.emergency?.surplus || 0)}
        onConfirm={async ({ fromBucketId, toBucketId, amount }) => {
          await beyond.move({ fromBucketId, toBucketId, amount });
          beyond.invalidate();
        }}
      />
    </>
  );
}

function SavingsBucketSidebar({ bucketId, categories, transactions, onBack, onViewFullDetails }) {
  const beyond = useBeyondMonthly();

  const bucket = useMemo(() => {
    if (bucketId === '__emergency__') return null;
    return beyond.buckets.find((b) => b.id === bucketId) || null;
  }, [bucketId, beyond.buckets]);

  if (bucketId === '__emergency__') {
    return (
      <SavingsDetailPanel
        bucket={{
          name: 'Emergency Fund',
          cached_balance: parseFloat(beyond.emergency?.core || 0),
          monthly_amount: beyond.emergencyTarget > parseFloat(beyond.emergency?.core || 0)
            ? beyond.emergencyTarget - parseFloat(beyond.emergency?.core || 0)
            : 0,
          bucket_type: 'ongoing',
          cadence_months: null,
          target_amount: beyond.emergencyTarget,
        }}
        categories={categories}
        transactions={transactions}
        onBack={onBack}
        onViewFullDetails={onViewFullDetails}
      />
    );
  }

  if (!bucket) return null;

  return (
    <SavingsDetailPanel
      bucket={bucket}
      categories={categories}
      transactions={transactions}
      onBack={onBack}
      onViewFullDetails={onViewFullDetails}
    />
  );
}

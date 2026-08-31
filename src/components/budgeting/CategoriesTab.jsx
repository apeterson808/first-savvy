import React, { useState, useEffect, useMemo, useRef, forwardRef, useImperativeHandle, useCallback } from 'react';
import { useBudgetData } from '@/hooks/useBudgetData';
import { useProfile } from '@/contexts/ProfileContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronDown, ChevronRight, Plus, Trash2, Pencil, MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatAccountingAmountNoCents, getAllCadenceValues, convertCadence } from '@/utils/cadenceUtils';
import { Badge } from '@/components/ui/badge';
import InlineEditableAmount from './InlineEditableAmount';
import InlineCategoryEditPanel from './InlineCategoryEditPanel';
import QuickAddCategorySheet from '@/components/common/QuickAddCategorySheet';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { toast } from 'sonner';
import * as Icons from 'lucide-react';
import { getAccountTypeLabel, getAccountTypeOrder } from '@/utils/accountTypeLabels';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { validateChildBudgetAgainstParent } from '@/utils/budgetValidation';
import ParentBudgetDialog from './ParentBudgetDialog';
import { showErrorToast, logError } from '@/components/utils/errorHandler';

const STORAGE_KEY_PREFIX = 'categoriesTab_collapsed_';
const STORAGE_KEY_FILTERS = 'categoriesTab_filters';

const CategoriesTab = forwardRef((props, ref) => {
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();
  const {
    budgets,
    transactions,
    allIncomeCategories,
    allExpenseCategories,
    categoryUsage,
    categories,
    isLoading
  } = useBudgetData();

  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddClass, setQuickAddClass] = useState(null);
  const renameInputRef = useRef(null);

  const renameMutation = useMutation({
    mutationFn: async ({ categoryId, newName }) => {
      const { error } = await firstsavvy
        .from('user_chart_of_accounts')
        .update({ display_name: newName.trim() })
        .eq('id', categoryId)
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
      toast.success('Category renamed');
    },
    onError: (error) => {
      logError(error, { action: 'inlineRename' });
      showErrorToast(error);
    },
  });

  const handleStartRename = (category) => {
    setRenamingId(category.id);
    setRenameValue(category.display_name || '');
  };

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const handleSaveRename = () => {
    if (!renameValue || !renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    const originalName = categories.find(c => c.id === renamingId)?.display_name;
    if (renameValue.trim() === originalName) {
      setRenamingId(null);
      return;
    }
    renameMutation.mutate({ categoryId: renamingId, newName: renameValue });
    setRenamingId(null);
  };

  const handleRenameKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveRename();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setRenamingId(null);
    }
  };

  const [collapsedTypes, setCollapsedTypes] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY_PREFIX + 'types');
    return saved ? JSON.parse(saved) : {};
  });

  const [expandedParents, setExpandedParents] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY_PREFIX + 'parents');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  const [filters, setFilters] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FILTERS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if ('hideSuggested' in parsed) return parsed;
    }
    return { hideSuggested: false };
  });

  const [updatingBudgetId, setUpdatingBudgetId] = useState(null);
  const [togglingBudgetId, setTogglingBudgetId] = useState(null);
  const [categorySheetInitialClass, setCategorySheetInitialClass] = useState(null);
  const [togglingCategoryId, setTogglingCategoryId] = useState(null);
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
    pendingUpdate: null
  });

  const [draggedCategoryId, setDraggedCategoryId] = useState(null);
  const [dragOverCategoryId, setDragOverCategoryId] = useState(null);
  const [localOrder, setLocalOrder] = useState(null);
  const dragCounterRef = useRef(0);

  const reorderMutation = useMutation({
    mutationFn: async ({ updates }) => {
      for (const { id, sub_account_order } of updates) {
        const { error } = await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ sub_account_order })
          .eq('id', id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
    onError: (error) => {
      logError(error, { action: 'reorderCategories' });
      toast.error('Failed to reorder categories');
      setLocalOrder(null);
    },
  });

  const handleDragStart = useCallback((e, categoryId) => {
    setDraggedCategoryId(categoryId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', categoryId);
  }, []);

  const handleDragOver = useCallback((e, categoryId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedCategoryId && draggedCategoryId !== categoryId) {
      setDragOverCategoryId(categoryId);
    }
  }, [draggedCategoryId]);

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    dragCounterRef.current++;
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    dragCounterRef.current--;
  }, []);

  const handleDrop = useCallback((e, targetCategoryId, siblings) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    if (!draggedCategoryId || draggedCategoryId === targetCategoryId) {
      setDraggedCategoryId(null);
      setDragOverCategoryId(null);
      return;
    }

    const ordered = [...siblings];
    const fromIndex = ordered.findIndex(c => c.id === draggedCategoryId);
    const toIndex = ordered.findIndex(c => c.id === targetCategoryId);
    if (fromIndex === -1 || toIndex === -1) {
      setDraggedCategoryId(null);
      setDragOverCategoryId(null);
      return;
    }

    const [moved] = ordered.splice(fromIndex, 1);
    ordered.splice(toIndex, 0, moved);

    const orderMap = {};
    ordered.forEach((cat, idx) => { orderMap[cat.id] = idx + 1; });
    setLocalOrder(orderMap);

    const updates = ordered.map((cat, idx) => ({ id: cat.id, sub_account_order: idx + 1 }));
    reorderMutation.mutate({ updates });

    setDraggedCategoryId(null);
    setDragOverCategoryId(null);
  }, [draggedCategoryId, reorderMutation]);

  const handleDragEnd = useCallback(() => {
    dragCounterRef.current = 0;
    setDraggedCategoryId(null);
    setDragOverCategoryId(null);
  }, []);

  useImperativeHandle(ref, () => ({
    filters,
    setFilters
  }));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_PREFIX + 'types', JSON.stringify(collapsedTypes));
  }, [collapsedTypes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_FILTERS, JSON.stringify(filters));
  }, [filters]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_PREFIX + 'parents', JSON.stringify([...expandedParents]));
  }, [expandedParents]);

  const toggleType = (typeKey) => {
    setCollapsedTypes(prev => ({
      ...prev,
      [typeKey]: !prev[typeKey]
    }));
  };

  const toggleParent = (parentId) => {
    setExpandedParents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(parentId)) {
        newSet.delete(parentId);
      } else {
        newSet.add(parentId);
      }
      return newSet;
    });
  };

  const toggleCategoryActiveMutation = useMutation({
    mutationFn: async ({ categoryId, is_active, budgetId }) => {
      if (!is_active && budgetId) {
        await firstsavvy.entities.Budget.update(budgetId, {
          is_active: false
        });
      } else if (is_active && budgetId) {
        await firstsavvy.entities.Budget.update(budgetId, {
          is_active: true
        });
      }
      const { error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active })
        .eq('id', categoryId);
      if (error) throw error;
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      ]);
      setTogglingCategoryId(null);
      toast.success(variables.is_active ? 'Category added to budget' : 'Category removed from budget');
    },
    onError: (error) => {
      setTogglingCategoryId(null);
      toast.error('Failed to update category');
    }
  });

  const updateBudgetMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const result = await firstsavvy.entities.Budget.update(id, data);
      if (data.is_active && data.chart_account_id) {
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', data.chart_account_id);
        const category = categories.find(c => c.id === data.chart_account_id);
        if (category?.parent_account_id) {
          await firstsavvy.supabase
            .from('user_chart_of_accounts')
            .update({ is_active: true })
            .eq('id', category.parent_account_id);
        }
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
      setUpdatingBudgetId(null);
      toast.success('Budget updated successfully');
    },
    onError: (error) => {
      setUpdatingBudgetId(null);
      toast.error('Failed to update budget');
    }
  });

  const createBudgetMutation = useMutation({
    mutationFn: async (data) => {
      const result = await firstsavvy.entities.Budget.create(data);
      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', data.chart_account_id);
      const category = categories.find(c => c.id === data.chart_account_id);
      if (category?.parent_account_id) {
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', category.parent_account_id);
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
      setTogglingBudgetId(null);
      toast.success('Budget created successfully');
    },
    onError: (error) => {
      setTogglingBudgetId(null);
      toast.error('Failed to create budget');
    }
  });

  const historicalAverages = useMemo(() => {
    const averages = {};

    categories.forEach(category => {
      const childCategories = categories.filter(c => c.parent_account_id === category.id);
      const relevantCategoryIds = [category.id, ...childCategories.map(c => c.id)];

      const categoryTransactions = transactions.filter(t =>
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
      const avgMonthly = months > 0 ? totalSpent / months : 0;

      averages[category.id] = avgMonthly;
    });

    return averages;
  }, [categories, transactions]);

  const handleToggleBudget = (categoryWithBudget) => {
    const { budget, budgetStatus } = categoryWithBudget;

    if (budgetStatus === 'active') {
      const activeChildBudgets = budgets.filter(b => {
        const childCategory = categories.find(c => c.id === b.chart_account_id);
        return childCategory?.parent_account_id === categoryWithBudget.id && b.is_active;
      });
      if (activeChildBudgets.length > 0) {
        toast.error('Cannot remove this category while it has active sub-categories. Remove the sub-categories first.');
        return;
      }
      setTogglingCategoryId(categoryWithBudget.id);
      if (budget) {
        firstsavvy.entities.Budget.update(budget.id, {
          is_active: false
        }).then(() => {
          queryClient.invalidateQueries({ queryKey: ['budgets'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
          queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
          setTogglingCategoryId(null);
          toast.success('Category removed from budget');
        }).catch(() => {
          setTogglingCategoryId(null);
          toast.error('Failed to remove category from budget');
        });
      } else {
        setTogglingCategoryId(null);
      }
    } else if (budgetStatus === 'suggestion') {
      setTogglingCategoryId(categoryWithBudget.id);
      (async () => {
        try {
          if (budget) {
            await firstsavvy.entities.Budget.update(budget.id, {
              is_active: true
            });
          } else {
            const suggestedAmount = historicalAverages[categoryWithBudget.id] || 0;
            await firstsavvy.entities.Budget.create({
              chart_account_id: categoryWithBudget.id,
              allocated_amount: suggestedAmount,
              cadence: 'monthly',
              is_active: true
            });
          }

          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['budgets'] }),
            queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
            queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
            queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
          ]);
          toast.success('Category added to budget');
        } catch (err) {
          toast.error('Failed to update category');
        } finally {
          setTogglingCategoryId(null);
        }
      })();
    } else if (budgetStatus === 'inactive') {
      setTogglingCategoryId(categoryWithBudget.id);
      toggleCategoryActiveMutation.mutate({ categoryId: categoryWithBudget.id, is_active: true });
    } else {
      const suggestedAmount = historicalAverages[categoryWithBudget.id] || 0;

      if (categoryWithBudget.parent_account_id) {
        const parentCategory = categories.find(c => c.id === categoryWithBudget.parent_account_id);
        const parentBudget = budgets.find(b => b.chart_account_id === categoryWithBudget.parent_account_id);

        const siblingBudgets = budgets
          .filter(b => {
            const siblingCategory = categories.find(c => c.id === b.chart_account_id);
            return siblingCategory?.parent_account_id === categoryWithBudget.parent_account_id;
          })
          .map(b => {
            const siblingCategory = categories.find(c => c.id === b.chart_account_id);
            return {
              id: b.id,
              categoryName: siblingCategory?.display_name || 'Unknown',
              allocated_amount: b.allocated_amount,
              cadence: b.cadence
            };
          });

        const validation = validateChildBudgetAgainstParent(
          suggestedAmount,
          'monthly',
          parentBudget,
          budgets.filter(b => {
            const siblingCategory = categories.find(c => c.id === b.chart_account_id);
            return siblingCategory?.parent_account_id === categoryWithBudget.parent_account_id;
          }),
          null
        );

        const totalSiblingsAmount = siblingBudgets
          .reduce((sum, b) => {
            return sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', 'monthly');
          }, 0);

        setParentBudgetDialog({
          open: true,
          parentCategory,
          parentBudget,
          childCategory: categoryWithBudget,
          requestedAmount: suggestedAmount,
          requestedCadence: 'monthly',
          totalSiblingsAmount,
          overflow: validation.overflow,
          siblingBudgets,
          pendingUpdate: {
            isNewBudget: true,
            budgetData: {
              chart_account_id: categoryWithBudget.id,
              allocated_amount: suggestedAmount,
              cadence: 'monthly',
              is_active: true
            }
          }
        });
        return;
      }

      setTogglingBudgetId(categoryWithBudget.id);
      const budgetData = {
        chart_account_id: categoryWithBudget.id,
        allocated_amount: suggestedAmount,
        cadence: 'monthly',
        is_active: true
      };
      createBudgetMutation.mutate(budgetData);
    }
  };

  const handleAddBudgetNoHistory = (categoryWithBudget) => {
    setTogglingBudgetId(categoryWithBudget.id);
    const budgetData = {
      chart_account_id: categoryWithBudget.id,
      allocated_amount: 0,
      cadence: 'monthly',
      is_active: true
    };
    createBudgetMutation.mutate(budgetData);
  };

  const handleEditCategory = (category) => {
    if (category?.id) {
      setEditingCategoryId(prev => prev === category.id ? null : category.id);
    }
  };

  const handleUpdateBudgetAmount = async (budgetId, newAmount, editedCadence) => {
    const budget = budgets.find(b => b.id === budgetId);
    if (!budget) return;

    const category = categories.find(c => c.id === budget.chart_account_id);
    if (!category) return;

    if (category.parent_account_id) {
      const parentCategory = categories.find(c => c.id === category.parent_account_id);
      const parentBudget = budgets.find(b => b.chart_account_id === category.parent_account_id);

      const siblingBudgets = budgets
        .filter(b => {
          const siblingCategory = categories.find(c => c.id === b.chart_account_id);
          return siblingCategory?.parent_account_id === category.parent_account_id && b.id !== budgetId;
        })
        .map(b => {
          const siblingCategory = categories.find(c => c.id === b.chart_account_id);
          return {
            id: b.id,
            categoryName: siblingCategory?.display_name || 'Unknown',
            allocated_amount: b.allocated_amount,
            cadence: b.cadence
          };
        });

      const validation = validateChildBudgetAgainstParent(
        newAmount,
        editedCadence,
        parentBudget,
        budgets.filter(b => {
          const siblingCategory = categories.find(c => c.id === b.chart_account_id);
          return siblingCategory?.parent_account_id === category.parent_account_id;
        }),
        budgetId
      );

      const totalSiblingsAmount = siblingBudgets
        .reduce((sum, b) => {
          return sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', editedCadence);
        }, 0);

      setParentBudgetDialog({
        open: true,
        parentCategory,
        parentBudget,
        childCategory: category,
        requestedAmount: newAmount,
        requestedCadence: editedCadence,
        totalSiblingsAmount,
        overflow: validation.overflow,
        siblingBudgets,
        pendingUpdate: { budgetId, newAmount, editedCadence }
      });
      return;
    }

    setUpdatingBudgetId(budgetId);
    const updateData = {
      allocated_amount: newAmount,
      cadence: editedCadence
    };
    updateBudgetMutation.mutate({ id: budgetId, data: updateData });
  };

  const handleParentBudgetConfirm = async (result) => {
    const { parentCategory, parentBudget, pendingUpdate, siblingBudgets, requestedCadence } = parentBudgetDialog;
    const { parentAmount, childAmount, siblingAmounts } = result;

    try {
      const parentCadence = parentBudget?.cadence || 'monthly';
      const displayCadence = requestedCadence;

      if (parentBudget) {
        await firstsavvy.entities.Budget.update(parentBudget.id, {
          allocated_amount: convertCadence(parentAmount, displayCadence, parentCadence)
        });
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: parentCategory.id,
          allocated_amount: convertCadence(parentAmount, displayCadence, 'monthly'),
          cadence: 'monthly',
          is_active: true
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
          displayCadence
        );

        if (!isNaN(editedAmount) && editedAmount !== originalAmount) {
          await firstsavvy.entities.Budget.update(siblingBudget.id, {
            allocated_amount: convertCadence(editedAmount, displayCadence, siblingBudget.cadence)
          });
        }
      }

      await queryClient.invalidateQueries({ queryKey: ['budgets'] });

      if (pendingUpdate) {
        if (pendingUpdate.isNewBudget) {
          setTogglingBudgetId(pendingUpdate.budgetData.chart_account_id);
          createBudgetMutation.mutate({
            ...pendingUpdate.budgetData,
            allocated_amount: convertCadence(childAmount, displayCadence, 'monthly')
          });
        } else {
          setUpdatingBudgetId(pendingUpdate.budgetId);
          const budget = budgets.find(b => b.id === pendingUpdate.budgetId);
          const targetCadence = budget?.cadence || 'monthly';
          updateBudgetMutation.mutate({
            id: pendingUpdate.budgetId,
            data: {
              allocated_amount: convertCadence(childAmount, displayCadence, targetCadence),
              cadence: targetCadence
            }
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
        pendingUpdate: null
      });

      toast.success(parentBudget ? 'Parent budget updated' : 'Parent budget created');
    } catch (error) {
      toast.error('Failed to update parent budget');
      console.error(error);
    }
  };

  const renderUnifiedCategoryRow = (categoryWithBudget, index, isChild = false, allCategories = [], siblingList = []) => {
    const { budget, budgetStatus } = categoryWithBudget;
    const IconComponent = Icons[categoryWithBudget.icon] || Icons.Circle;

    const storedBudgetAmount = budget ? (budget.allocated_amount || 0) : 0;
    const suggestedAmount = (budget && budget.allocated_amount) ? storedBudgetAmount : (historicalAverages[categoryWithBudget.id] || 0);
    const hasSuggestion = budgetStatus === 'suggestion';

    if (budgetStatus === 'inactive') {
      return [];
    }

    if (filters.hideSuggested && budgetStatus === 'suggestion') {
      return [];
    }

    const children = allCategories
      .filter(c => c.parent_account_id === categoryWithBudget.id)
      .sort((a, b) => {
        const nameA = (a.display_name || '').toLowerCase();
        const nameB = (b.display_name || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
    const hasChildren = children.length > 0;
    const isParentExpanded = expandedParents.has(categoryWithBudget.id);

    const rows = [];

    const isNoBudget = !budget;
    const isDisabled = hasSuggestion;

    const textColorClass = hasSuggestion ? 'text-slate-600 italic opacity-70' : 'text-slate-900';
    const isToggling = togglingBudgetId === (budget?.id || categoryWithBudget.id) || togglingCategoryId === categoryWithBudget.id;

    const cadence = budget?.cadence || 'monthly';
    const amount = budget?.allocated_amount || 0;
    const rolloverAmount = budget?.accumulated_rollover || 0;
    const rolloverEnabled = budget?.rollover_enabled || false;
    const effectiveAmount = rolloverEnabled ? amount + rolloverAmount : amount;
    const values = hasSuggestion ? getAllCadenceValues(suggestedAmount, budget?.cadence || 'monthly') :
      budget ? getAllCadenceValues(effectiveAmount, cadence) :
      { daily: 0, weekly: 0, monthly: 0, yearly: 0 };

    const handleCreateBudgetFromInput = async (newAmount, editedCadence) => {
      if (hasSuggestion) {
        if (budget) {
          await firstsavvy.entities.Budget.update(budget.id, {
            allocated_amount: newAmount,
            cadence: editedCadence,
            is_active: true
          });
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['budgets'] }),
            queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
            queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
          ]);
          return;
        }
        await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', categoryWithBudget.id);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['budgets'] }),
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        ]);
      }
      if (categoryWithBudget.parent_account_id) {
        const parentCategory = categories.find(c => c.id === categoryWithBudget.parent_account_id);
        const parentBudget = budgets.find(b => b.chart_account_id === categoryWithBudget.parent_account_id);
        const siblingBudgets = budgets
          .filter(b => {
            const siblingCategory = categories.find(c => c.id === b.chart_account_id);
            return siblingCategory?.parent_account_id === categoryWithBudget.parent_account_id;
          })
          .map(b => {
            const siblingCategory = categories.find(c => c.id === b.chart_account_id);
            return { id: b.id, categoryName: siblingCategory?.display_name || 'Unknown', allocated_amount: b.allocated_amount, cadence: b.cadence };
          });
        const validation = validateChildBudgetAgainstParent(newAmount, editedCadence, parentBudget, budgets.filter(b => { const sc = categories.find(c => c.id === b.chart_account_id); return sc?.parent_account_id === categoryWithBudget.parent_account_id; }), null);
        const totalSiblingsAmount = siblingBudgets.reduce((sum, b) => sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', editedCadence), 0);
        setParentBudgetDialog({ open: true, parentCategory, parentBudget, childCategory: categoryWithBudget, requestedAmount: newAmount, requestedCadence: editedCadence, totalSiblingsAmount, overflow: validation.overflow, siblingBudgets, pendingUpdate: { isNewBudget: true, budgetData: { chart_account_id: categoryWithBudget.id, allocated_amount: newAmount, cadence: editedCadence, is_active: true } } });
        return;
      }
      setTogglingBudgetId(categoryWithBudget.id);
      if (budget) {
        updateBudgetMutation.mutate({ id: budget.id, data: { allocated_amount: newAmount, cadence: editedCadence } });
      } else {
        createBudgetMutation.mutate({ chart_account_id: categoryWithBudget.id, allocated_amount: newAmount, cadence: editedCadence, is_active: true });
      }
    };
    const isUpdating = updatingBudgetId === budget?.id;

    const isDragged = draggedCategoryId === categoryWithBudget.id;
    const isDragOver = dragOverCategoryId === categoryWithBudget.id && draggedCategoryId !== categoryWithBudget.id;

    const rowContent = (
      <tr
        key={categoryWithBudget.id}
        className={`border-b border-slate-200 transition-colors hover:bg-slate-50 ${isDragged ? 'opacity-40' : ''} ${isDragOver ? 'border-t-2 border-t-blue-400' : ''}`}
        draggable={!isChild && !hasSuggestion}
        onDragStart={(e) => !isChild && !hasSuggestion ? handleDragStart(e, categoryWithBudget.id) : undefined}
        onDragOver={(e) => !isChild && !hasSuggestion ? handleDragOver(e, categoryWithBudget.id) : undefined}
        onDrop={(e) => !isChild && !hasSuggestion ? handleDrop(e, categoryWithBudget.id, siblingList) : undefined}
        onDragEnd={handleDragEnd}
      >
        <td className="px-4 py-0.5">
          <div className={`flex items-center gap-2 ${!isChild ? 'pl-2' : 'pl-2'}`}>
            {!isChild && hasChildren ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-5 w-5 p-0 hover:bg-slate-200 flex-shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleParent(categoryWithBudget.id);
                }}
              >
                {isParentExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                )}
              </Button>
            ) : (
              <div className={`w-5 flex-shrink-0 ${isChild ? 'ml-6' : ''}`}></div>
            )}
            {!isChild && !hasSuggestion && (
              <span
                className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 flex-shrink-0 select-none"
                title="Drag to reorder"
              >
                <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="2.5" cy="2" r="1.2"/><circle cx="7.5" cy="2" r="1.2"/>
                  <circle cx="2.5" cy="7" r="1.2"/><circle cx="7.5" cy="7" r="1.2"/>
                  <circle cx="2.5" cy="12" r="1.2"/><circle cx="7.5" cy="12" r="1.2"/>
                </svg>
              </span>
            )}
            <IconComponent className={`w-4 h-4 flex-shrink-0 ${textColorClass}`} style={{ color: isDisabled ? undefined : categoryWithBudget.color }} />
            <span className={`text-sm ${isChild ? 'text-slate-600' : 'text-slate-700'} ${textColorClass} truncate`}>
              {categoryWithBudget.display_name}
            </span>
          </div>
        </td>
        {hasSuggestion ? (
          <>
            <InlineEditableAmount
              value={values.daily}
              cadence="daily"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className="text-slate-600 italic opacity-70"
              cellClassName="hidden md:table-cell"
              isSuggested={true}
              suppressTooltip={true}
            />
            <InlineEditableAmount
              value={values.weekly}
              cadence="weekly"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className="text-slate-600 italic opacity-70"
              cellClassName="hidden md:table-cell"
              isSuggested={true}
              suppressTooltip={true}
            />
            <InlineEditableAmount
              value={values.monthly}
              cadence="monthly"
              isActiveCadence={true}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              isMonthlyColumn={true}
              className="text-slate-600 italic opacity-70"
              isSuggested={true}
              suppressTooltip={true}
            />
            <InlineEditableAmount
              value={values.yearly}
              cadence="yearly"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className="text-slate-600 italic opacity-70"
              cellClassName="hidden md:table-cell"
              isSuggested={true}
              suppressTooltip={true}
            />
          </>
        ) : isNoBudget ? (
          <>
            <InlineEditableAmount
              value={values.daily}
              cadence="daily"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
            <InlineEditableAmount
              value={values.weekly}
              cadence="weekly"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
            <InlineEditableAmount
              value={values.monthly}
              cadence="monthly"
              isActiveCadence={true}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              isMonthlyColumn={true}
              className='text-slate-900'
            />
            <InlineEditableAmount
              value={values.yearly}
              cadence="yearly"
              isActiveCadence={false}
              onUpdate={(newAmount, editedCadence) => handleCreateBudgetFromInput(newAmount, editedCadence)}
              isLoading={isUpdating || createBudgetMutation.isPending}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
          </>
        ) : (
          <>
            <InlineEditableAmount
              value={values.daily}
              cadence="daily"
              isActiveCadence={cadence === 'daily'}
              onUpdate={(newAmount, editedCadence) => handleUpdateBudgetAmount(budget.id, newAmount, editedCadence)}
              isLoading={isUpdating}
              disabled={isDisabled}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
            <InlineEditableAmount
              value={values.weekly}
              cadence="weekly"
              isActiveCadence={cadence === 'weekly'}
              onUpdate={(newAmount, editedCadence) => handleUpdateBudgetAmount(budget.id, newAmount, editedCadence)}
              isLoading={isUpdating}
              disabled={isDisabled}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
            <InlineEditableAmount
              value={values.monthly}
              cadence="monthly"
              isActiveCadence={cadence === 'monthly'}
              onUpdate={(newAmount, editedCadence) => handleUpdateBudgetAmount(budget.id, newAmount, editedCadence)}
              isLoading={isUpdating}
              isMonthlyColumn={true}
              disabled={isDisabled}
              className='text-slate-900'
            />
            <InlineEditableAmount
              value={values.yearly}
              cadence="yearly"
              isActiveCadence={cadence === 'yearly'}
              onUpdate={(newAmount, editedCadence) => handleUpdateBudgetAmount(budget.id, newAmount, editedCadence)}
              isLoading={isUpdating}
              disabled={isDisabled}
              className='text-slate-900'
              cellClassName='hidden md:table-cell'
            />
          </>
        )}
        <td className="px-2 py-0.5 text-right">
          {/* Mobile: three-dot dropdown */}
          <div className="flex items-center justify-end md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 hover:bg-slate-100">
                  <MoreHorizontal className="h-4 w-4 text-slate-600" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleEditCategory(categoryWithBudget)}>
                  <Pencil className="h-3.5 w-3.5 mr-2" />
                  Edit category
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => isNoBudget ? handleAddBudgetNoHistory(categoryWithBudget) : handleToggleBudget(categoryWithBudget)}
                  disabled={isToggling}
                  className={budgetStatus === 'active' ? 'text-red-600 focus:text-red-600' : ''}
                >
                  {budgetStatus === 'active' ? (
                    <><Trash2 className="h-3.5 w-3.5 mr-2" />Remove from budget</>
                  ) : (
                    <><Plus className="h-3.5 w-3.5 mr-2" />Add to budget</>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {/* Desktop: individual icon buttons */}
          <div className="hidden md:flex items-center justify-end gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => isNoBudget ? handleAddBudgetNoHistory(categoryWithBudget) : handleToggleBudget(categoryWithBudget)}
                    className="h-7 w-7 p-0 hover:bg-slate-100"
                    disabled={isToggling}
                  >
                    {budgetStatus === 'active' ? (
                      <Trash2 className="h-3.5 w-3.5 text-slate-600" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{budgetStatus === 'active' ? 'Remove from budget' : 'Add to budget'}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleEditCategory(categoryWithBudget)}
              className="h-7 w-7 p-0 hover:bg-slate-100"
            >
              <Pencil className="h-3.5 w-3.5 text-slate-600" />
            </Button>
          </div>
        </td>
      </tr>
    );

    if (hasSuggestion) {
      rows.push(
        <TooltipProvider key={`tooltip-${categoryWithBudget.id}`}>
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              {rowContent}
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">Suggested amount based on historical spending</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    } else {
      rows.push(rowContent);
    }

    if (editingCategoryId === categoryWithBudget.id) {
      rows.push(
        <InlineCategoryEditPanel
          key={`edit-panel-${categoryWithBudget.id}`}
          category={categoryWithBudget}
          onClose={() => setEditingCategoryId(null)}
        />
      );
    }

    if (hasChildren && isParentExpanded) {
      children.forEach((childCategory, childIndex) => {
        rows.push(...renderUnifiedCategoryRow(childCategory, index + childIndex + 1, true, allCategories));
      });
    }

    return rows;
  };

  const calculateTotals = (categories) => {
    return categories.reduce((totals, category) => {
      if (category.budgetStatus !== 'active' || !category.budget) return totals;

      const cadence = category.budget.cadence || 'monthly';
      const amount = category.budget.allocated_amount || 0;
      const values = getAllCadenceValues(amount, cadence);

      return {
        daily: totals.daily + values.daily,
        weekly: totals.weekly + values.weekly,
        monthly: totals.monthly + values.monthly,
        yearly: totals.yearly + values.yearly
      };
    }, { daily: 0, weekly: 0, monthly: 0, yearly: 0 });
  };

  const groupCategoriesByType = (categoriesList) => {
    const grouped = {};
    categoriesList.forEach(category => {
      const accountType = category.account_type || 'uncategorized';
      if (!grouped[accountType]) {
        grouped[accountType] = [];
      }
      grouped[accountType].push(category);
    });
    return grouped;
  };

  const renderSection = (title, categories, sectionKey) => {
    const parentCategories = categories.filter(c => !c.parent_account_id);

    const groupedByType = groupCategoriesByType(parentCategories);
    const sortedTypes = Object.keys(groupedByType).sort((a, b) => {
      return getAccountTypeOrder(a) - getAccountTypeOrder(b);
    });

    const totals = calculateTotals(categories);
    const categoryColumnLabel = title;
    const totalLabel = title.includes('Income') ? 'Income Total' : 'Expense Total';

    const dailyFormatted = formatAccountingAmountNoCents(totals.daily);
    const weeklyFormatted = formatAccountingAmountNoCents(totals.weekly);
    const monthlyFormatted = formatAccountingAmountNoCents(totals.monthly);
    const yearlyFormatted = formatAccountingAmountNoCents(totals.yearly);

    const sectionClass = title.includes('Income') ? 'income' : 'expense';

    return (
      <div className="mb-6">
        {categories.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No categories available
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-sm bg-white">
            <table className="w-full table-fixed">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-2 px-3 text-left font-medium text-slate-700 w-[55%] md:w-[30%]">
                    <div className="flex items-center gap-2">
                      <span>{categoryColumnLabel}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs text-slate-500 hover:text-slate-700"
                        onClick={() => {
                          setQuickAddClass(sectionClass);
                          setShowQuickAdd(true);
                        }}
                      >
                        <Plus className="h-3 w-3" />
                        Add Category
                      </Button>
                    </div>
                  </th>
                  <th className="py-2 px-3 text-right font-medium text-slate-700 w-[14%] hidden md:table-cell">Daily</th>
                  <th className="py-2 px-3 text-right font-medium text-slate-700 w-[14%] hidden md:table-cell">Weekly</th>
                  <th className="py-2 px-3 text-right font-medium text-slate-700 w-[36%] md:w-[14%]">Monthly</th>
                  <th className="py-2 px-3 text-right font-medium text-slate-700 w-[14%] hidden md:table-cell">Yearly</th>
                  <th className="py-2 px-3 text-right font-medium text-slate-700 w-[9%] md:w-[14%]"><span className="hidden md:inline">Action</span></th>
                </tr>
              </thead>
              {sortedTypes.map(accountType => {
                const typeCategories = groupedByType[accountType];
                const typeKey = `${sectionKey}_${accountType}`;
                const isTypeCollapsed = collapsedTypes[typeKey];

                const sortedTypeCategories = [...typeCategories].sort((a, b) => {
                  const orderA = localOrder ? (localOrder[a.id] ?? 999) : (a.sub_account_order || 999);
                  const orderB = localOrder ? (localOrder[b.id] ?? 999) : (b.sub_account_order || 999);
                  if (orderA !== orderB) return orderA - orderB;
                  const nameA = (a.display_name || '').toLowerCase();
                  const nameB = (b.display_name || '').toLowerCase();
                  return nameA.localeCompare(nameB);
                });

                const typeTotals = [...sortedTypeCategories, ...sortedTypeCategories.flatMap(parent => {
                  const children = categories.filter(c => c.parent_account_id === parent.id);
                  return children;
                })].reduce((totals, category) => {
                  if (category.budgetStatus !== 'active' || !category.budget) return totals;
                  const cadence = category.budget.cadence || 'monthly';
                  const amount = category.budget.allocated_amount || 0;
                  const values = getAllCadenceValues(amount, cadence);
                  return {
                    daily: totals.daily + values.daily,
                    weekly: totals.weekly + values.weekly,
                    monthly: totals.monthly + values.monthly,
                    yearly: totals.yearly + values.yearly
                  };
                }, { daily: 0, weekly: 0, monthly: 0, yearly: 0 });

                const typeDailyFormatted = formatAccountingAmountNoCents(typeTotals.daily);
                const typeWeeklyFormatted = formatAccountingAmountNoCents(typeTotals.weekly);
                const typeMonthlyFormatted = formatAccountingAmountNoCents(typeTotals.monthly);
                const typeYearlyFormatted = formatAccountingAmountNoCents(typeTotals.yearly);

                let typeRowIndex = 0;

                const visibleTypeRows = !isTypeCollapsed
                  ? sortedTypeCategories.map((category) => {
                      const rows = renderUnifiedCategoryRow(category, typeRowIndex, false, categories, sortedTypeCategories);
                      typeRowIndex += rows.length;
                      return rows;
                    }).filter(rows => rows.length > 0)
                  : [];

                const hasVisibleRows = visibleTypeRows.length > 0;

                if (!hasVisibleRows && !isTypeCollapsed) {
                  return null;
                }

                return (
                  <tbody key={accountType}>
                    <tr className={`border-b border-slate-200`}>
                      <td
                        className="px-3 py-2 cursor-pointer hover:bg-slate-50 transition-colors"
                        onClick={() => toggleType(typeKey)}
                      >
                        <div className="flex items-center gap-2">
                          {isTypeCollapsed ? <ChevronRight className="h-4 w-4 text-slate-600" /> : <ChevronDown className="h-4 w-4 text-slate-600" />}
                          <span className="text-sm font-medium text-slate-700 truncate">{getAccountTypeLabel(accountType)}</span>
                        </div>
                      </td>
                      {isTypeCollapsed ? (
                        <>
                          <td className="px-3 py-2 hidden md:table-cell">
                            <div className="flex w-full items-center tabular-nums text-slate-600 text-sm">
                              <span className="text-slate-400 select-none">$</span>
                              <span className="flex-1 text-right">{typeDailyFormatted.amount}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 hidden md:table-cell">
                            <div className="flex w-full items-center tabular-nums text-slate-600 text-sm">
                              <span className="text-slate-400 select-none">$</span>
                              <span className="flex-1 text-right">{typeWeeklyFormatted.amount}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 bg-slate-50/50">
                            <span className="block md:hidden text-right tabular-nums text-sm font-medium text-slate-700">${typeMonthlyFormatted.amount}</span>
                            <div className="hidden md:flex w-full items-center tabular-nums text-slate-700 text-sm font-medium">
                              <span className="text-slate-400 select-none">$</span>
                              <span className="flex-1 text-right">{typeMonthlyFormatted.amount}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 hidden md:table-cell">
                            <div className="flex w-full items-center tabular-nums text-slate-600 text-sm">
                              <span className="text-slate-400 select-none">$</span>
                              <span className="flex-1 text-right">{typeYearlyFormatted.amount}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2"></td>
                        </>
                      ) : (
                        <td colSpan={5}></td>
                      )}
                    </tr>
                    {visibleTypeRows}
                  </tbody>
                );
              })}
              <tbody>
                <tr className="border-t border-slate-200">
                  <td className="px-3 py-2 font-medium text-slate-700">{totalLabel}</td>
                  <td className="px-3 py-2 hidden md:table-cell">
                    <div className="flex w-full items-center tabular-nums text-slate-700">
                      <span className="text-slate-400 select-none">$</span>
                      <span className="flex-1 text-right">{dailyFormatted.amount}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 hidden md:table-cell">
                    <div className="flex w-full items-center tabular-nums text-slate-700">
                      <span className="text-slate-400 select-none">$</span>
                      <span className="flex-1 text-right">{weeklyFormatted.amount}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 bg-slate-50/50">
                    <span className="block md:hidden text-right tabular-nums font-semibold text-slate-700">${monthlyFormatted.amount}</span>
                    <div className="hidden md:flex w-full items-center tabular-nums font-medium text-slate-700">
                      <span className="text-slate-400 select-none">$</span>
                      <span className="flex-1 text-right">{monthlyFormatted.amount}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 hidden md:table-cell">
                    <div className="flex w-full items-center tabular-nums text-slate-700">
                      <span className="text-slate-400 select-none">$</span>
                      <span className="flex-1 text-right">{yearlyFormatted.amount}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2"></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading categories...</div>
      </div>
    );
  }

  const hasSuggestionCategories = allIncomeCategories.some(c => c.budgetStatus === 'suggestion') ||
    allExpenseCategories.some(c => c.budgetStatus === 'suggestion');

  if (budgets.length === 0 && !hasSuggestionCategories) {
    return (
      <>
      <div className="min-h-[600px] flex items-center justify-center bg-slate-50/30 rounded-lg border border-slate-200">
        <div className="text-center max-w-xl px-6">
          <h2 className="text-2xl font-semibold text-slate-900 mb-3">No Budget Categories Yet</h2>
          <p className="text-slate-600 mb-8 leading-relaxed">
            Get started by creating budget categories to track your income and expenses.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Button
              size="lg"
              className="bg-primary hover:bg-primary/90"
              onClick={() => { setQuickAddClass('income'); setShowQuickAdd(true); }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Income Category
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => { setQuickAddClass('expense'); setShowQuickAdd(true); }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Expense Category
            </Button>
          </div>
        </div>
      </div>
      <QuickAddCategorySheet
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
        initialClass={quickAddClass}
        onCategoryCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['budgets'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
          queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
        }}
      />
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-6">
        {renderSection(
          'Income Categories',
          allIncomeCategories.filter(c => c.budgetStatus !== 'inactive'),
          'income'
        )}

        {renderSection(
          'Expense Categories',
          allExpenseCategories.filter(c => c.budgetStatus !== 'inactive'),
          'expense'
        )}
      </div>

      <ParentBudgetDialog
        open={parentBudgetDialog.open}
        onOpenChange={(open) => setParentBudgetDialog(prev => ({ ...prev, open }))}
        parentCategory={parentBudgetDialog.parentCategory}
        parentBudget={parentBudgetDialog.parentBudget}
        childCategory={parentBudgetDialog.childCategory}
        requestedAmount={parentBudgetDialog.requestedAmount}
        requestedCadence={parentBudgetDialog.requestedCadence}
        totalSiblingsAmount={parentBudgetDialog.totalSiblingsAmount}
        overflow={parentBudgetDialog.overflow}
        siblingBudgets={parentBudgetDialog.siblingBudgets}
        onConfirm={handleParentBudgetConfirm}
        onCancel={() => setParentBudgetDialog(prev => ({ ...prev, open: false }))}
      />

      <QuickAddCategorySheet
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
        initialClass={quickAddClass}
        onCategoryCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['budgets'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
          queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
        }}
      />

    </div>
  );
});

CategoriesTab.displayName = 'CategoriesTab';

export default CategoriesTab;

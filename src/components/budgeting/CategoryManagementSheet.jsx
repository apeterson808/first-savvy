import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import AppearancePicker from '@/components/common/AppearancePicker';
import { getIconComponent, suggestIconForName } from '@/components/utils/iconMapper';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { Check, AlertCircle, Plus, Minus, ChevronDown, ChevronRight } from 'lucide-react';
import { validateChildBudgetAgainstParent } from '@/utils/budgetValidation';
import { convertCadence } from '@/utils/cadenceUtils';
import ParentBudgetDialog from '@/components/budgeting/ParentBudgetDialog';
import { getCategoryAccounts, getDisplayName as getCoaDisplayName, resolveLibraryCategoryId } from '@/api/chartOfAccounts';

const INCOME_TYPES = [
  { value: 'earned_income', label: 'Earned Income' },
  { value: 'passive_income', label: 'Passive Income' },
];

const EXPENSE_TYPES = [
  { value: 'housing', label: 'Housing' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'food_dining', label: 'Food & Dining' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'kids_family', label: 'Kids & Family' },
  { value: 'education', label: 'Education' },
  { value: 'subscriptions', label: 'Subscriptions' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'travel', label: 'Travel' },
  { value: 'lifestyle', label: 'Lifestyle' },
  { value: 'personal_care', label: 'Personal Care' },
  { value: 'professional_services', label: 'Professional Services' },
  { value: 'pets', label: 'Pets' },
  { value: 'financial', label: 'Financial' },
  { value: 'giving', label: 'Giving' },
  { value: 'taxes', label: 'Taxes' },
];

const CLASS_OPTIONS = [
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

const CADENCE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

const formatCurrency = (value) => {
  if (!value && value !== 0) return '';
  const number = parseFloat(value);
  if (isNaN(number)) return '';
  return number.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const parseCurrency = (value) => value.replace(/,/g, '');

const getNextAccountNumber = async (profileId, templateAccountNumber) => {
  const { data: existingAccounts, error } = await firstsavvy
    .from('user_chart_of_accounts')
    .select('account_number')
    .eq('profile_id', profileId)
    .eq('template_account_number', templateAccountNumber)
    .order('account_number', { ascending: false })
    .limit(1);

  if (error) return templateAccountNumber;
  if (!existingAccounts || existingAccounts.length === 0) return templateAccountNumber;
  return existingAccounts[0].account_number + 1;
};

export default function CategoryManagementSheet({
  open,
  onOpenChange,
  initialClass = null,
  initialCategoryName = null,
  editingCategory = null,
  onCategoryCreated = null,
}) {
  const { user } = useAuth();
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const newItemRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    categoryClass: '',
    accountDetail: '',
    parentAccountId: null,
    icon: 'Circle',
    color: '#52A5CE',
    iconManuallySet: false,
    budgetAmount: '',
    budgetCadence: 'monthly',
  });
  const [currentlyEditingCategoryId, setCurrentlyEditingCategoryId] = useState(null);
  const [selectedCategoryIdForTransaction, setSelectedCategoryIdForTransaction] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [justSavedCategoryId, setJustSavedCategoryId] = useState(null);
  const [existingBudgetId, setExistingBudgetId] = useState(null);
  const [showParentSelector, setShowParentSelector] = useState(false);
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
    pendingSave: null,
  });

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chart-accounts-templates'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('chart_of_accounts')
        .select('*')
        .order('sort_order, account_number');
      if (error) return [];
      return data || [];
    },
    enabled: open && !!user,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: userChartAccounts = [] } = useQuery({
    queryKey: ['user-chart-accounts', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await firstsavvy
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .order('account_number');
      if (error) return [];
      return data || [];
    },
    enabled: !!activeProfile?.id && open,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: existingBudgets = [] } = useQuery({
    queryKey: ['budgets', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await firstsavvy
        .from('budgets')
        .select('*')
        .eq('profile_id', activeProfile.id);
      if (error) return [];
      return data || [];
    },
    enabled: !!activeProfile?.id && open,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!open) return;

    if (editingCategory) {
      const existingBudget = existingBudgets.find(
        (b) => b.chart_account_id === editingCategory.id && b.is_active
      );
      setExistingBudgetId(existingBudget?.id || null);
      setFormData({
        name: editingCategory.display_name || editingCategory.account_detail || '',
        categoryClass: editingCategory.class || initialClass || '',
        accountDetail: editingCategory.account_detail || '',
        parentAccountId: editingCategory.parent_account_id || null,
        icon: editingCategory.icon || 'Circle',
        color: editingCategory.color || '#52A5CE',
        iconManuallySet: true,
        budgetAmount: existingBudget
          ? formatCurrency(existingBudget.allocated_amount)
          : '',
        budgetCadence: existingBudget?.cadence || 'monthly',
      });
      setCurrentlyEditingCategoryId(editingCategory.id);
      setShowParentSelector(!!editingCategory.parent_account_id);
      setIsDirty(false);
    } else {
      setExistingBudgetId(null);
      setFormData({
        name: initialCategoryName || '',
        categoryClass: initialClass || '',
        accountDetail: '',
        parentAccountId: null,
        icon: 'Circle',
        color: '#52A5CE',
        iconManuallySet: false,
        budgetAmount: '',
        budgetCadence: 'monthly',
      });
      setCurrentlyEditingCategoryId(null);
      setShowParentSelector(false);
      if (initialCategoryName) setIsDirty(true);
    }
    setSelectedCategoryIdForTransaction(null);
    setJustSavedCategoryId(null);
  }, [open, editingCategory, initialClass, initialCategoryName, existingBudgets]);

  const updateFormData = useCallback((key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }, []);

  const saveCategoryMutation = useMutation({
    mutationFn: async (data) => {
      const template = chartAccounts.find((t) => t.sub_type === data.accountDetail);
      if (!template) {
        throw new Error(`No template found for account detail: ${data.accountDetail}`);
      }

      if (data.categoryId) {
        const { data: updatedCategory, error } = await firstsavvy
          .from('user_chart_of_accounts')
          .update({
            display_name: data.name,
            parent_account_id: data.parentAccountId || null,
            icon: data.icon || template.default_icon,
            color: data.color || template.default_color,
            account_detail: template.sub_type,
          })
          .eq('id', data.categoryId)
          .eq('profile_id', activeProfile.id)
          .select()
          .single();

        if (error) throw error;
        return { category: updatedCategory, isUpdate: true };
      } else {
        const accountNumber = await getNextAccountNumber(
          activeProfile.id,
          template.account_number
        );

        const hasBudget = !!(data.budgetAmount && parseFloat(data.budgetAmount) > 0);

        const { data: newCategory, error } = await firstsavvy
          .from('user_chart_of_accounts')
          .insert({
            profile_id: activeProfile.id,
            template_account_number: template.account_number,
            account_number: accountNumber,
            display_name: data.name,
            class: template.section,
            account_detail: template.sub_type,
            account_type: template.account_type,
            parent_account_id: data.parentAccountId || null,
            icon: data.icon || template.default_icon,
            color: data.color || template.default_color,
            is_active: hasBudget,
            is_user_created: true,
          })
          .select()
          .single();

        if (error) throw error;
        return { category: newCategory, isUpdate: false };
      }
    },
    onSuccess: async ({ category, isUpdate }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
      ]);

      toast.success(isUpdate ? 'Category updated successfully!' : 'Category created successfully!');

      setSelectedCategoryIdForTransaction(category.id);
      setCurrentlyEditingCategoryId(category.id);
      setJustSavedCategoryId(category.id);
      setIsDirty(false);

      setTimeout(() => setJustSavedCategoryId(null), 3000);

      if (onCategoryCreated) {
        onCategoryCreated({ account: category, isUpdate });
      }
    },
    onError: (error) => {
      logError(error, { action: 'saveCategory' });
      showErrorToast(error);
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: async (data) => {
      const result = await firstsavvy.entities.Budget.create(data);
      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', data.chart_account_id);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
    },
    onError: (error) => {
      logError(error, { action: 'createBudget' });
      showErrorToast(error);
    },
  });

  const updateBudgetMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const result = await firstsavvy.entities.Budget.update(id, data);
      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', data.chart_account_id);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });
    },
    onError: (error) => {
      logError(error, { action: 'updateBudget' });
      showErrorToast(error);
    },
  });

  const toggleCategoryActiveMutation = useMutation({
    mutationFn: async ({ categoryId, is_active, category }) => {
      const { error } = await firstsavvy
        .from('user_chart_of_accounts')
        .update({ is_active })
        .eq('id', categoryId)
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      ]);
      if (variables.is_active && variables.category) {
        handleCategoryClick(variables.category);
      }
      toast.success(
        variables.is_active ? 'Category added to budget' : 'Category removed from budget'
      );
    },
    onError: (error) => {
      logError(error, { action: 'toggleCategoryActive' });
      showErrorToast(error);
    },
  });

  const saveBudgetForCategory = async (categoryId, amount, cadence, parentAccountId) => {
    const budgetData = {
      chart_account_id: categoryId,
      allocated_amount: amount,
      cadence: cadence,
      is_active: true,
    };

    if (parentAccountId) {
      const parentBudget = existingBudgets.find(
        (b) => b.chart_account_id === parentAccountId && b.is_active
      );
      const siblingBudgets = existingBudgets.filter(
        (b) => {
          const siblingCategory = userChartAccounts.find(
            (c) => c.id === b.chart_account_id
          );
          return (
            siblingCategory?.parent_account_id === parentAccountId &&
            b.chart_account_id !== categoryId
          );
        }
      );

      const validation = validateChildBudgetAgainstParent(
        amount,
        cadence,
        parentBudget,
        siblingBudgets,
        existingBudgetId
      );

      if (!validation.isValid) {
        const parentCategory = userChartAccounts.find(
          (c) => c.id === parentAccountId
        );
        const siblingBudgetData = siblingBudgets.map((b) => {
          const sc = userChartAccounts.find((c) => c.id === b.chart_account_id);
          return {
            id: b.id,
            categoryName: sc?.display_name || 'Unknown',
            allocated_amount: b.allocated_amount,
            cadence: b.cadence,
          };
        });

        const totalSiblingsAmount = siblingBudgetData.reduce((sum, b) => {
          return sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', cadence);
        }, 0);

        setParentBudgetDialog({
          open: true,
          parentCategory,
          parentBudget,
          childCategory: userChartAccounts.find((c) => c.id === categoryId),
          requestedAmount: amount,
          requestedCadence: cadence,
          totalSiblingsAmount,
          overflow: validation.overflow,
          siblingBudgets: siblingBudgetData,
          pendingSave: { categoryId, amount, cadence, parentAccountId },
        });
        return false;
      }
    }

    if (existingBudgetId) {
      updateBudgetMutation.mutate({ id: existingBudgetId, data: budgetData });
    } else {
      createBudgetMutation.mutate(budgetData);
    }
    return true;
  };

  const handleParentBudgetConfirm = async (result) => {
    const { parentCategory, parentBudget, pendingSave } = parentBudgetDialog;
    const { parentAmount, childAmount } = result;

    if (!pendingSave) return;

    try {
      const displayCadence = pendingSave.cadence;

      if (parentBudget) {
        const parentCadence = parentBudget.cadence || 'monthly';
        await firstsavvy.entities.Budget.update(parentBudget.id, {
          allocated_amount: convertCadence(parentAmount, displayCadence, parentCadence),
        });
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: parentCategory.id,
          allocated_amount: convertCadence(parentAmount, displayCadence, 'monthly'),
          cadence: 'monthly',
          is_active: true,
        });
      }

      await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', parentCategory.id);

      await queryClient.invalidateQueries({ queryKey: ['budgets'] });

      const childBudgetData = {
        chart_account_id: pendingSave.categoryId,
        allocated_amount: convertCadence(childAmount, displayCadence, 'monthly'),
        cadence: 'monthly',
        is_active: true,
      };

      if (existingBudgetId) {
        updateBudgetMutation.mutate({ id: existingBudgetId, data: childBudgetData });
      } else {
        createBudgetMutation.mutate(childBudgetData);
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
        pendingSave: null,
      });

      toast.success(parentBudget ? 'Parent budget updated' : 'Parent budget created');
    } catch (error) {
      toast.error('Failed to update parent budget');
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.name.trim()) {
      toast.error('Please enter a category name');
      return;
    }
    if (!formData.categoryClass) {
      toast.error('Please select Income or Expense');
      return;
    }
    if (!formData.accountDetail) {
      toast.error('Please select a category type');
      return;
    }

    let resolvedParentId = formData.parentAccountId || null;
    if (resolvedParentId && typeof resolvedParentId === 'string' && resolvedParentId.startsWith('library-')) {
      try {
        resolvedParentId = await resolveLibraryCategoryId(resolvedParentId, activeProfile.id);
      } catch (error) {
        logError(error, { action: 'saveCategoryResolveParent' });
        showErrorToast(error);
        return;
      }
    }

    const result = await saveCategoryMutation.mutateAsync({
      categoryId: currentlyEditingCategoryId,
      name: formData.name,
      accountDetail: formData.accountDetail,
      type: formData.categoryClass,
      parentAccountId: resolvedParentId,
      icon: formData.icon || suggestIconForName(formData.name) || 'Circle',
      color: formData.color || '#52A5CE',
      budgetAmount: formData.budgetAmount,
    });

    if (result?.category && formData.budgetAmount) {
      const amount = parseFloat(parseCurrency(formData.budgetAmount)) || 0;
      if (amount > 0) {
        await saveBudgetForCategory(
          result.category.id,
          amount,
          formData.budgetCadence,
          resolvedParentId
        );
      }
    }
  };

  const handleCreateNew = () => {
    setCurrentlyEditingCategoryId(null);
    setExistingBudgetId(null);
    setSelectedCategoryIdForTransaction(null);
    setShowParentSelector(false);
    setFormData({
      categoryClass: formData.categoryClass || initialClass || '',
      accountDetail: '',
      name: '',
      parentAccountId: null,
      icon: 'Circle',
      color: '#52A5CE',
      iconManuallySet: false,
      budgetAmount: '',
      budgetCadence: 'monthly',
    });
    setIsDirty(false);
  };

  const selectedClass = formData.categoryClass || '';
  const categoryTypes =
    selectedClass === 'income'
      ? INCOME_TYPES
      : selectedClass === 'expense'
        ? EXPENSE_TYPES
        : [];

  const allIncomeCategories = userChartAccounts.filter((acc) => acc.class === 'income');
  const allExpenseCategories = userChartAccounts.filter((acc) => acc.class === 'expense');
  const existingCategoriesByClass =
    selectedClass === 'income'
      ? allIncomeCategories
      : selectedClass === 'expense'
        ? allExpenseCategories
        : [];

  const getDisplayName = (cat) =>
    cat.display_name || cat.account_detail || 'Unnamed';

  const { data: allCategoryAccounts = [] } = useQuery({
    queryKey: ['category-accounts', selectedClass || 'expense', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id || !selectedClass) return [];
      return await getCategoryAccounts(activeProfile.id, selectedClass);
    },
    enabled: !!activeProfile?.id && open && !!selectedClass,
    staleTime: 30000,
  });

  const parentCategories = useMemo(() => {
    if (!selectedClass) return [];
    return allCategoryAccounts
      .filter((cat) => !cat.parent_account_id)
      .sort((a, b) => getCoaDisplayName(a).localeCompare(getCoaDisplayName(b)));
  }, [allCategoryAccounts, selectedClass]);

  const currentIcon = formData.icon || suggestIconForName(formData.name) || 'Circle';
  const currentColor = formData.color || '#52A5CE';

  const isDuplicate = existingCategoriesByClass.some(
    (cat) =>
      getDisplayName(cat).toLowerCase() ===
        (formData.name || '').toLowerCase().trim() &&
      cat.id !== currentlyEditingCategoryId
  );

  const previewCategory =
    formData.name &&
    formData.name.trim() &&
    selectedClass &&
    !currentlyEditingCategoryId
      ? {
          id: 'preview',
          displayName: formData.name.trim(),
          icon: currentIcon,
          color: currentColor,
          class: selectedClass,
          parent_account_id: formData.parentAccountId || null,
          isNew: true,
          isDuplicate,
        }
      : null;

  const buildSectionHierarchy = (cats, sectionClass) => {
    let parents = cats.filter((c) => !c.parent_account_id);
    let hierarchy = parents
      .map((parent) => ({
        ...parent,
        displayName: getDisplayName(parent),
        children: cats
          .filter((c) => c.parent_account_id === parent.id)
          .map((child) => ({
            ...child,
            displayName: getDisplayName(child),
          })),
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    if (previewCategory && previewCategory.class === sectionClass) {
      if (previewCategory.parent_account_id) {
        hierarchy = hierarchy.map((parent) => {
          if (parent.id === previewCategory.parent_account_id) {
            return {
              ...parent,
              children: [...parent.children, previewCategory].sort((a, b) =>
                (a.displayName || '').localeCompare(b.displayName || '')
              ),
            };
          }
          return parent;
        });
      } else {
        hierarchy.push({ ...previewCategory, children: [] });
        hierarchy.sort((a, b) =>
          (a.displayName || '').localeCompare(b.displayName || '')
        );
      }
    }
    return hierarchy;
  };

  const incomeHierarchy = buildSectionHierarchy(allIncomeCategories, 'income');
  const expenseHierarchy = buildSectionHierarchy(allExpenseCategories, 'expense');

  const budgetedAccountIds = new Set(
    existingBudgets
      .filter((b) => b.is_active && parseFloat(b.allocated_amount || 0) > 0)
      .map((b) => b.chart_account_id)
  );
  const activeCategories = userChartAccounts
    .filter(
      (acc) =>
        (acc.class === 'income' || acc.class === 'expense') &&
        budgetedAccountIds.has(acc.id)
    )
    .map((acc) => ({ ...acc, displayName: getDisplayName(acc) }));
  const inactiveCategories = userChartAccounts
    .filter(
      (acc) =>
        (acc.class === 'income' || acc.class === 'expense') &&
        !budgetedAccountIds.has(acc.id)
    )
    .map((acc) => ({ ...acc, displayName: getDisplayName(acc) }));
  const activeIncome = activeCategories.filter((acc) => acc.class === 'income');
  const activeExpense = activeCategories.filter((acc) => acc.class === 'expense');
  const inactiveIncome = inactiveCategories.filter((acc) => acc.class === 'income');
  const inactiveExpense = inactiveCategories.filter((acc) => acc.class === 'expense');

  const handleCategoryClick = (category) => {
    if (category.isNew || category.isDuplicate) return;

    const existingBudget = existingBudgets.find(
      (b) => b.chart_account_id === category.id && b.is_active
    );

    setCurrentlyEditingCategoryId(category.id);
    setSelectedCategoryIdForTransaction(category.id);
    setExistingBudgetId(existingBudget?.id || null);

    updateFormData('name', category.displayName);
    updateFormData('categoryClass', category.class);
    updateFormData('accountDetail', category.account_detail);
    updateFormData('parentAccountId', category.parent_account_id);
    updateFormData('icon', category.icon);
    updateFormData('color', category.color);
    updateFormData('budgetAmount', existingBudget ? formatCurrency(existingBudget.allocated_amount) : '');
    updateFormData('budgetCadence', existingBudget?.cadence || 'monthly');
    updateFormData('iconManuallySet', false);

    setIsDirty(false);
  };

  const renderCategoryRow = (category, indent = false, isActiveList = null) => {
    const IconComponent = getIconComponent(category.icon);
    const isSelected = selectedCategoryIdForTransaction === category.id;
    const isJustSaved = justSavedCategoryId === category.id;

    return (
      <div key={category.id}>
        <div
          ref={category.isNew ? newItemRef : null}
          onClick={() =>
            !category.isNew &&
            !category.isDuplicate &&
            handleCategoryClick(category)
          }
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs ${
            indent ? 'ml-4' : ''
          } ${
            category.isNew
              ? category.isDuplicate
                ? 'bg-red-50 border border-red-200'
                : 'bg-blue-50 border border-blue-200'
              : isSelected
                ? 'bg-blue-100 border border-blue-300 cursor-pointer'
                : isJustSaved
                  ? 'bg-green-50 border border-green-200 cursor-pointer'
                  : 'hover:bg-slate-50 cursor-pointer'
          }`}
        >
          <IconComponent
            className="w-3 h-3 flex-shrink-0"
            style={{ color: category.color }}
          />
          <span
            className={`truncate ${category.isNew || isSelected ? 'font-medium' : ''}`}
          >
            {category.displayName ||
              category.display_name ||
              category.account_detail ||
              'Unnamed'}
          </span>
          {category.isNew && category.isDuplicate && (
            <AlertCircle className="w-3 h-3 text-red-500 flex-shrink-0 ml-auto" />
          )}
          {isSelected && !category.isNew && !isActiveList && (
            <Check className="w-3 h-3 text-blue-600 flex-shrink-0 ml-auto" />
          )}
          {isActiveList !== null && !category.isNew && (
            <Button
              variant="ghost"
              size="sm"
              className="h-5 w-5 p-0 ml-auto hover:bg-slate-200 flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                toggleCategoryActiveMutation.mutate({
                  categoryId: category.id,
                  is_active: !isActiveList,
                  category: { ...category, displayName: category.displayName || getDisplayName(category) },
                });
              }}
              disabled={toggleCategoryActiveMutation.isPending}
            >
              {isActiveList ? (
                <Minus className="w-3 h-3 text-slate-500" />
              ) : (
                <Plus className="w-3 h-3 text-slate-500" />
              )}
            </Button>
          )}
        </div>
        {category.children && category.children.length > 0 && (
          <div className="space-y-0.5 mt-0.5">
            {category.children.map((child) =>
              renderCategoryRow(child, true, isActiveList)
            )}
          </div>
        )}
      </div>
    );
  };

  const canSave =
    formData.name &&
    formData.name.trim() &&
    formData.categoryClass &&
    formData.accountDetail;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0">
          <SheetHeader className="px-6 pt-6 pb-3 border-b">
            <SheetTitle>Category Manager</SheetTitle>
          </SheetHeader>

          <div className="flex flex-1 min-h-0">
            <div className="w-[240px] flex-shrink-0 space-y-2 p-4 border-r overflow-y-auto">
              {currentlyEditingCategoryId ? (
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-500">
                    Editing category
                  </span>
                  <button
                    type="button"
                    onClick={handleCreateNew}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="mb-1">
                  <span className="text-xs font-medium text-slate-500">
                    New category
                  </span>
                </div>
              )}
              <div>
                <Label htmlFor="cat-name" className="text-xs mb-0.5">
                  Category Name*
                </Label>
                <Input
                  id="cat-name"
                  value={formData.name || ''}
                  onChange={(e) => {
                    const newName = e.target.value;
                    updateFormData('name', newName);
                    if (!formData.iconManuallySet) {
                      updateFormData('icon', suggestIconForName(newName) || 'Circle');
                    }
                  }}
                  placeholder="e.g., Groceries"
                  className="h-8 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs mb-0.5">Type*</Label>
                  <ClickThroughSelect
                    value={selectedClass}
                    onValueChange={(val) => {
                      updateFormData('categoryClass', val);
                      updateFormData('accountDetail', '');
                      updateFormData('parentAccountId', null);
                    }}
                    placeholder="Select type"
                    triggerClassName="h-8 text-sm"
                  >
                    {CLASS_OPTIONS.map((opt) => (
                      <ClickThroughSelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </ClickThroughSelectItem>
                    ))}
                  </ClickThroughSelect>
                </div>

                <div>
                  <Label className="text-xs mb-0.5">Detail*</Label>
                  <ClickThroughSelect
                    value={formData.accountDetail || ''}
                    onValueChange={(val) => updateFormData('accountDetail', val)}
                    placeholder="Select detail"
                    triggerClassName="h-8 text-sm"
                    disabled={!selectedClass}
                  >
                    {categoryTypes.map((type) => (
                      <ClickThroughSelectItem key={type.value} value={type.value}>
                        {type.label}
                      </ClickThroughSelectItem>
                    ))}
                  </ClickThroughSelect>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="mgmt-cat-subaccount"
                    checked={showParentSelector}
                    onCheckedChange={(checked) => {
                      setShowParentSelector(!!checked);
                      if (!checked) updateFormData('parentAccountId', null);
                    }}
                    onCheckedChange={(checked) => {
                      if (!checked) updateFormData('parentAccountId', null);
                    }}
                  />
                  <Label htmlFor="mgmt-cat-subaccount" className="text-xs font-medium cursor-pointer">
                    Make this a subaccount
                  </Label>
                </div>
                {showParentSelector && (
                  <ClickThroughSelect
                    value={formData.parentAccountId || ''}
                    onValueChange={(val) =>
                      updateFormData('parentAccountId', val || null)
                    }
                    placeholder="Select parent account"
                    triggerClassName="h-8 text-sm"
                    enableSearch
                  >
                    {parentCategories.map((cat) => {
                      const Icon = getIconComponent(cat.icon);
                      const name = getCoaDisplayName(cat);
                      return (
                        <ClickThroughSelectItem
                          key={cat.id}
                          value={cat.id}
                          data-display={name}
                          className="flex items-center gap-2 whitespace-nowrap"
                        >
                          {Icon && <Icon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: cat.color }} />}
                          <span className="truncate flex-1">{name}</span>
                        </ClickThroughSelectItem>
                      );
                    })}
                  </ClickThroughSelect>
                )}
              </div>

              <div>
                <Label className="text-xs mb-0.5">Appearance</Label>
                <div className="flex items-center gap-2">
                  <AppearancePicker
                    color={currentColor}
                    icon={currentIcon}
                    onColorChange={(color) => updateFormData('color', color)}
                    onIconChange={(icon) => {
                      updateFormData('icon', icon);
                      updateFormData('iconManuallySet', true);
                    }}
                  />
                  <span className="text-xs text-slate-500">Click to change</span>
                </div>
              </div>

              <div className="pt-1 border-t mt-2">
                <Label className="text-xs mb-0.5">
                  Budget Amount (Optional)
                </Label>
                <div className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 text-xs">
                    $
                  </span>
                  <Input
                    type="text"
                    value={formData.budgetAmount || ''}
                    onChange={(e) => {
                      const value = e.target.value.replace(/[^0-9.]/g, '');
                      updateFormData('budgetAmount', value);
                    }}
                    onBlur={() => {
                      const cleanValue = (formData.budgetAmount || '').replace(
                        /[^0-9.]/g,
                        ''
                      );
                      if (cleanValue) {
                        updateFormData('budgetAmount', formatCurrency(cleanValue));
                      }
                    }}
                    placeholder="0.00"
                    className="h-8 text-sm pl-5"
                  />
                </div>
                <Select
                  value={formData.budgetCadence}
                  onValueChange={(val) => updateFormData('budgetCadence', val)}
                >
                  <SelectTrigger className="h-8 text-sm mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CADENCE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Enter an amount to include this category in your budget
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 flex flex-col min-h-0 border-b">
                <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                    Included in Budget
                  </span>
                  <span className="text-xs text-slate-400 ml-auto">
                    {activeCategories.length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
                  {activeCategories.length > 0 ? (
                    <>
                      {activeIncome.length > 0 && (
                        <>
                          <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5">
                            Income
                          </div>
                          {activeIncome.map((cat) =>
                            renderCategoryRow(cat, false, true)
                          )}
                        </>
                      )}
                      {activeExpense.length > 0 && (
                        <>
                          <div
                            className={`text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5 ${
                              activeIncome.length > 0 ? 'mt-1' : ''
                            }`}
                          >
                            Expenses
                          </div>
                          {activeExpense.map((cat) =>
                            renderCategoryRow(cat, false, true)
                          )}
                        </>
                      )}
                    </>
                  ) : (
                    <div className="text-xs text-slate-400 italic px-2 py-4 text-center">
                      No categories included yet. Add categories from the list
                      below.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col min-h-0">
                <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Not Included
                  </span>
                  <span className="text-xs text-slate-400 ml-auto">
                    {inactiveCategories.length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
                  {inactiveCategories.length > 0 ? (
                    <>
                      {inactiveIncome.length > 0 && (
                        <>
                          <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5">
                            Income
                          </div>
                          {inactiveIncome.map((cat) =>
                            renderCategoryRow(cat, false, false)
                          )}
                        </>
                      )}
                      {inactiveExpense.length > 0 && (
                        <>
                          <div
                            className={`text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5 ${
                              inactiveIncome.length > 0 ? 'mt-1' : ''
                            }`}
                          >
                            Expenses
                          </div>
                          {inactiveExpense.map((cat) =>
                            renderCategoryRow(cat, false, false)
                          )}
                        </>
                      )}
                    </>
                  ) : (
                    <div className="text-xs text-slate-400 italic px-2 py-4 text-center">
                      All categories are included in your budget.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <SheetFooter className="px-6 py-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={!canSave || saveCategoryMutation.isPending}
            >
              {saveCategoryMutation.isPending
                ? 'Saving...'
                : currentlyEditingCategoryId
                  ? 'Update Category'
                  : 'Create Category'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ParentBudgetDialog
        open={parentBudgetDialog.open}
        onOpenChange={(open) =>
          setParentBudgetDialog((prev) => ({ ...prev, open }))
        }
        parentCategory={parentBudgetDialog.parentCategory}
        parentBudget={parentBudgetDialog.parentBudget}
        childCategory={parentBudgetDialog.childCategory}
        requestedAmount={parentBudgetDialog.requestedAmount}
        requestedCadence={parentBudgetDialog.requestedCadence}
        totalSiblingsAmount={parentBudgetDialog.totalSiblingsAmount}
        overflow={parentBudgetDialog.overflow}
        siblingBudgets={parentBudgetDialog.siblingBudgets}
        onConfirm={handleParentBudgetConfirm}
        onCancel={() =>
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
            pendingSave: null,
          })
        }
      />
    </>
  );
}

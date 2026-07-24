import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import AppearancePicker from '@/components/common/AppearancePicker';
import { getIconComponent, suggestIconForName } from '@/components/utils/iconMapper';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { Check, AlertCircle, Plus, Minus, ChevronDown, ChevronRight } from 'lucide-react';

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
  });
  const [currentlyEditingCategoryId, setCurrentlyEditingCategoryId] = useState(null);
  const [selectedCategoryIdForTransaction, setSelectedCategoryIdForTransaction] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [justSavedCategoryId, setJustSavedCategoryId] = useState(null);

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chart-accounts-templates'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('chart_of_accounts_templates')
        .select('*')
        .order('class, sort_order, account_number');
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

  useEffect(() => {
    if (!open) return;

    if (editingCategory) {
      setFormData({
        name: editingCategory.display_name || editingCategory.account_detail || '',
        categoryClass: editingCategory.class || initialClass || '',
        accountDetail: editingCategory.account_detail || '',
        parentAccountId: editingCategory.parent_account_id || null,
        icon: editingCategory.icon || 'Circle',
        color: editingCategory.color || '#52A5CE',
        iconManuallySet: true,
      });
      setCurrentlyEditingCategoryId(editingCategory.id);
      setIsDirty(false);
    } else {
      setFormData({
        name: initialCategoryName || '',
        categoryClass: initialClass || '',
        accountDetail: '',
        parentAccountId: null,
        icon: 'Circle',
        color: '#52A5CE',
        iconManuallySet: false,
      });
      setCurrentlyEditingCategoryId(null);
      if (initialCategoryName) setIsDirty(true);
    }
    setSelectedCategoryIdForTransaction(null);
    setJustSavedCategoryId(null);
  }, [open, editingCategory, initialClass, initialCategoryName]);

  const updateFormData = useCallback((key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }, []);

  const saveCategoryMutation = useMutation({
    mutationFn: async (data) => {
      const template = chartAccounts.find(t => t.account_detail === data.accountDetail);
      if (!template) {
        throw new Error(`No template found for account detail: ${data.accountDetail}`);
      }

      if (data.categoryId) {
        const { data: updatedCategory, error } = await firstsavvy
          .from('user_chart_of_accounts')
          .update({
            display_name: data.name,
            parent_account_id: data.parentAccountId || null,
            icon: data.icon || template.icon,
            color: data.color || template.color,
            account_detail: template.account_detail,
          })
          .eq('id', data.categoryId)
          .eq('profile_id', activeProfile.id)
          .select()
          .single();

        if (error) throw error;
        return { category: updatedCategory, isUpdate: true };
      } else {
        const accountNumber = await getNextAccountNumber(activeProfile.id, template.account_number);

        const { data: newCategory, error } = await firstsavvy
          .from('user_chart_of_accounts')
          .insert({
            profile_id: activeProfile.id,
            template_account_number: template.account_number,
            account_number: accountNumber,
            display_name: data.name,
            class: template.class,
            account_detail: template.account_detail,
            account_type: template.account_type,
            parent_account_id: data.parentAccountId || null,
            icon: data.icon || template.icon,
            color: data.color || template.color,
            is_active: false,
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

  const toggleCategoryActiveMutation = useMutation({
    mutationFn: async ({ categoryId, is_active }) => {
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
      toast.success(variables.is_active ? 'Category added to budget' : 'Category removed from budget');
    },
    onError: (error) => {
      logError(error, { action: 'toggleCategoryActive' });
      showErrorToast(error);
    },
  });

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

    await saveCategoryMutation.mutateAsync({
      categoryId: currentlyEditingCategoryId,
      name: formData.name,
      accountDetail: formData.accountDetail,
      type: formData.categoryClass,
      parentAccountId: formData.parentAccountId || null,
      icon: formData.icon || suggestIconForName(formData.name) || 'Circle',
      color: formData.color || '#52A5CE',
    });
  };

  const handleCreateNew = () => {
    setCurrentlyEditingCategoryId(null);
    setSelectedCategoryIdForTransaction(null);
    setFormData({
      categoryClass: formData.categoryClass || initialClass || '',
      accountDetail: '',
      name: '',
      parentAccountId: null,
      icon: 'Circle',
      color: '#52A5CE',
      iconManuallySet: false,
    });
    setIsDirty(false);
  };

  const selectedClass = formData.categoryClass || '';
  const categoryTypes = selectedClass === 'income' ? INCOME_TYPES : selectedClass === 'expense' ? EXPENSE_TYPES : [];

  const allIncomeCategories = userChartAccounts.filter(acc => acc.class === 'income');
  const allExpenseCategories = userChartAccounts.filter(acc => acc.class === 'expense');
  const existingCategoriesByClass = selectedClass === 'income' ? allIncomeCategories : selectedClass === 'expense' ? allExpenseCategories : [];

  const getDisplayName = (cat) => cat.display_name || cat.account_detail || 'Unnamed';

  const parentCategories = existingCategoriesByClass.filter(cat => !cat.parent_account_id);

  const currentIcon = formData.icon || suggestIconForName(formData.name) || 'Circle';
  const currentColor = formData.color || '#52A5CE';

  const isDuplicate = existingCategoriesByClass.some(
    cat => getDisplayName(cat).toLowerCase() === (formData.name || '').toLowerCase().trim() && cat.id !== currentlyEditingCategoryId
  );

  const previewCategory = formData.name && formData.name.trim() && selectedClass && !currentlyEditingCategoryId ? {
    id: 'preview',
    displayName: formData.name.trim(),
    icon: currentIcon,
    color: currentColor,
    class: selectedClass,
    parent_account_id: formData.parentAccountId || null,
    isNew: true,
    isDuplicate,
  } : null;

  const buildSectionHierarchy = (cats, sectionClass) => {
    const parents = cats.filter(c => !c.parent_account_id);
    let hierarchy = parents.map(parent => ({
      ...parent,
      displayName: getDisplayName(parent),
      children: cats.filter(c => c.parent_account_id === parent.id).map(child => ({
        ...child,
        displayName: getDisplayName(child),
      })),
    })).sort((a, b) => a.displayName.localeCompare(b.displayName));

    if (previewCategory && previewCategory.class === sectionClass) {
      if (previewCategory.parent_account_id) {
        hierarchy = hierarchy.map(parent => {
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
        hierarchy.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
      }
    }
    return hierarchy;
  };

  const incomeHierarchy = buildSectionHierarchy(allIncomeCategories, 'income');
  const expenseHierarchy = buildSectionHierarchy(allExpenseCategories, 'expense');

  const activeCategories = userChartAccounts.filter(acc => (acc.class === 'income' || acc.class === 'expense') && acc.is_active !== false).map(acc => ({ ...acc, displayName: getDisplayName(acc) }));
  const inactiveCategories = userChartAccounts.filter(acc => (acc.class === 'income' || acc.class === 'expense') && acc.is_active === false).map(acc => ({ ...acc, displayName: getDisplayName(acc) }));
  const activeIncome = activeCategories.filter(acc => acc.class === 'income');
  const activeExpense = activeCategories.filter(acc => acc.class === 'expense');
  const inactiveIncome = inactiveCategories.filter(acc => acc.class === 'income');
  const inactiveExpense = inactiveCategories.filter(acc => acc.class === 'expense');

  const handleCategoryClick = (category) => {
    if (category.isNew || category.isDuplicate) return;

    setCurrentlyEditingCategoryId(category.id);
    setSelectedCategoryIdForTransaction(category.id);

    updateFormData('name', category.displayName);
    updateFormData('categoryClass', category.class);
    updateFormData('accountDetail', category.account_detail);
    updateFormData('parentAccountId', category.parent_account_id);
    updateFormData('icon', category.icon);
    updateFormData('color', category.color);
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
          onClick={() => !category.isNew && !category.isDuplicate && handleCategoryClick(category)}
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
          <span className={`truncate ${category.isNew || isSelected ? 'font-medium' : ''}`}>
            {category.displayName || category.display_name || category.account_detail || 'Unnamed'}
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
            {category.children.map(child => renderCategoryRow(child, true, isActiveList))}
          </div>
        )}
      </div>
    );
  };

  const canSave = formData.name && formData.name.trim() && formData.categoryClass && formData.accountDetail;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-3 border-b">
          <SheetTitle>Category Manager</SheetTitle>
        </SheetHeader>

        <div className="flex flex-1 min-h-0">
          <div className="w-[240px] flex-shrink-0 space-y-2 p-4 border-r overflow-y-auto">
            {currentlyEditingCategoryId ? (
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-slate-500">Editing category</span>
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" />
                  New
                </button>
              </div>
            ) : (
              <div className="mb-1">
                <span className="text-xs font-medium text-slate-500">New category</span>
              </div>
            )}
            <div>
              <Label htmlFor="cat-name" className="text-xs mb-0.5">Category Name*</Label>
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

            <div>
              <Label className="text-xs mb-0.5">Income or Expense*</Label>
              <ClickThroughSelect
                value={selectedClass}
                onValueChange={(val) => {
                  updateFormData('categoryClass', val);
                  updateFormData('accountDetail', '');
                  updateFormData('parentAccountId', null);
                }}
                placeholder="Select Income or Expense"
                triggerClassName="h-8 text-sm"
                enableSearch={true}
              >
                {CLASS_OPTIONS.map((opt) => (
                  <ClickThroughSelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
            </div>

            <div>
              <Label className="text-xs mb-0.5">Category Type*</Label>
              <ClickThroughSelect
                value={formData.accountDetail || ''}
                onValueChange={(val) => updateFormData('accountDetail', val)}
                placeholder="Select type"
                triggerClassName="h-8 text-sm"
                enableSearch={true}
                disabled={!selectedClass}
              >
                {categoryTypes.map((type) => (
                  <ClickThroughSelectItem key={type.value} value={type.value}>
                    {type.label}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
            </div>

            <div>
              <Label className="text-xs mb-0.5">Parent (Optional)</Label>
              <ClickThroughSelect
                value={formData.parentAccountId || ''}
                onValueChange={(val) => updateFormData('parentAccountId', val || null)}
                placeholder="Select Parent"
                triggerClassName="h-8 text-sm"
                enableSearch={true}
                disabled={!selectedClass}
              >
                {parentCategories.map((cat) => (
                  <ClickThroughSelectItem key={cat.id} value={cat.id}>
                    {getDisplayName(cat)}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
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
          </div>

          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 flex flex-col min-h-0 border-b">
              <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Included in Budget</span>
                <span className="text-xs text-slate-400 ml-auto">{activeCategories.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
                {activeCategories.length > 0 ? (
                  <>
                    {activeIncome.length > 0 && (
                      <>
                        <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5">Income</div>
                        {activeIncome.map(cat => renderCategoryRow(cat, false, true))}
                      </>
                    )}
                    {activeExpense.length > 0 && (
                      <>
                        <div className={`text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5 ${activeIncome.length > 0 ? 'mt-1' : ''}`}>Expenses</div>
                        {activeExpense.map(cat => renderCategoryRow(cat, false, true))}
                      </>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-slate-400 italic px-2 py-4 text-center">
                    No categories included yet. Add categories from the list below.
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Not Included</span>
                <span className="text-xs text-slate-400 ml-auto">{inactiveCategories.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
                {inactiveCategories.length > 0 ? (
                  <>
                    {inactiveIncome.length > 0 && (
                      <>
                        <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5">Income</div>
                        {inactiveIncome.map(cat => renderCategoryRow(cat, false, false))}
                      </>
                    )}
                    {inactiveExpense.length > 0 && (
                      <>
                        <div className={`text-[10px] font-medium text-slate-400 uppercase tracking-wide px-2 py-0.5 ${inactiveIncome.length > 0 ? 'mt-1' : ''}`}>Expenses</div>
                        {inactiveExpense.map(cat => renderCategoryRow(cat, false, false))}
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
  );
}

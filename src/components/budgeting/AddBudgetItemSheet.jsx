import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import AppearancePicker from '@/components/common/AppearancePicker';
import CategoryManagementSheet from '@/components/budgeting/CategoryManagementSheet';
import ParentBudgetDialog from '@/components/budgeting/ParentBudgetDialog';
import { Plus, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import * as LucideIcons from 'lucide-react';
import { validateChildBudgetAgainstParent, getCadenceLabel } from '@/utils/budgetValidation';
import { convertCadence } from '@/utils/cadenceUtils';

const DEFAULT_COLOR = '#52A5CE';

const formatCurrency = (value) => {
  if (!value) return '';
  const number = parseFloat(value.replace(/,/g, ''));
  if (isNaN(number)) return '';
  return number.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

const parseCurrency = (value) => {
  return value.replace(/,/g, '');
};

export default function AddBudgetItemSheet({
  open,
  onOpenChange,
  availableCategories = [],
  editingBudget = null,
  preselectedCategoryId = null
}) {
  const isEditMode = !!editingBudget;
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const [budgetType, setBudgetType] = useState('expense');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('');
  const [selectedCadence, setSelectedCadence] = useState('monthly');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddCategorySheet, setShowAddCategorySheet] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [hasParentCategory, setHasParentCategory] = useState(false);
  const [selectedParentCategoryId, setSelectedParentCategoryId] = useState('');
  const [parentCategories, setParentCategories] = useState([]);
  const [budgetAlertData, setBudgetAlertData] = useState({
    open: false,
    parentCategory: null,
    parentBudget: null,
    childCategory: null,
    requestedAmount: 0,
    requestedCadence: 'monthly',
    totalSiblingsAmount: 0,
    overflow: 0
  });

  useEffect(() => {
    if (editingBudget && open) {
      setSelectedCategoryId(editingBudget.chart_account_id || '');
      setBudgetType(editingBudget.chartAccount?.class || 'expense');
      const amount = editingBudget.allocated_amount?.toString() || '';
      setLimitAmount(amount ? formatCurrency(amount) : '');
      setSelectedColor(editingBudget.chartAccount?.color || '');
      setSelectedIcon(editingBudget.chartAccount?.icon || '');
      setSelectedCadence(editingBudget.cadence || 'monthly');
    } else if (open && !editingBudget) {
      if (preselectedCategoryId) {
        setSelectedCategoryId(preselectedCategoryId);
      }
    }
  }, [editingBudget, open, preselectedCategoryId, availableCategories]);

  useEffect(() => {
    if (selectedCategoryId && !isEditMode) {
      const selectedCategory = availableCategories.find(c => c.id === selectedCategoryId);
      if (selectedCategory) {
        setSelectedColor(selectedCategory.color || DEFAULT_COLOR);
        setSelectedIcon(selectedCategory.icon || 'Circle');
      }
    }
  }, [selectedCategoryId, availableCategories, isEditMode]);

  useEffect(() => {
    if (selectedCategoryId) {
      const selectedCategory = availableCategories.find(c => c.id === selectedCategoryId);
      if (selectedCategory?.parent_account_id) {
        setHasParentCategory(true);
        setSelectedParentCategoryId(selectedCategory.parent_account_id);
      } else {
        setHasParentCategory(false);
        setSelectedParentCategoryId('');
      }
    }
  }, [selectedCategoryId, availableCategories]);

  useEffect(() => {
    const fetchParentCategories = async () => {
      if (!open || !selectedCategoryId) {
        setParentCategories([]);
        return;
      }

      const selectedCategory = availableCategories.find(c => c.id === selectedCategoryId);
      const categoryType = selectedCategory?.class || 'expense';

      try {
        const { data, error } = await firstsavvy.supabase
          .from('user_chart_of_accounts')
          .select('id, display_name, account_detail')
          .eq('class', categoryType)
          .is('parent_account_id', null)
          .eq('is_active', true)
          .neq('id', selectedCategoryId)
          .order('display_name');

        if (error) throw error;
        setParentCategories(data || []);
      } catch (error) {
        setParentCategories([]);
      }
    };

    fetchParentCategories();
  }, [open, selectedCategoryId, availableCategories]);


  const createBudgetMutation = useMutation({
    mutationFn: (data) => firstsavvy.entities.Budget.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      toast.success('Budget item created successfully');
      resetForm();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error('Failed to create budget item');
    }
  });

  const updateBudgetMutation = useMutation({
    mutationFn: ({ id, data }) => firstsavvy.entities.Budget.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      toast.success('Budget item updated successfully');
      resetForm();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error('Failed to update budget item');
    }
  });

  const resetForm = () => {
    setBudgetType('expense');
    setSelectedCategoryId('');
    setLimitAmount('');
    setSelectedColor('');
    setSelectedIcon('');
    setSelectedCadence('monthly');
    setSearchTerm('');
    setHasParentCategory(false);
    setSelectedParentCategoryId('');
    setParentCategories([]);
  };

  const handleCategoryCreated = (newCategory) => {
    if (newCategory?.id) {
      setSelectedCategoryId(newCategory.id);
      setSearchTerm('');
      setEditingCategory(null);
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
    }
  };

  const handleCategorySheetClose = (isOpen) => {
    setShowAddCategorySheet(isOpen);
    if (!isOpen) {
      setEditingCategory(null);
    }
  };

  const saveBudget = async (selectedAccount, newAmount) => {
    if (!isEditMode) {
      const existingBudgets = queryClient.getQueryData(['budgets']);
      const duplicateBudget = existingBudgets?.find(
        b => b.chart_account_id === selectedCategoryId && b.id !== editingBudget?.id
      );

      if (duplicateBudget) {
        const accountName = selectedAccount?.display_name || selectedAccount?.account_detail;
        toast.error(`A budget already exists for "${accountName}"`);
        return;
      }
    }

    const updates = { is_active: true };
    if (selectedIcon && selectedIcon !== selectedAccount?.icon) {
      updates.icon = selectedIcon;
    }
    if (selectedColor && selectedColor !== selectedAccount?.color) {
      updates.color = selectedColor;
    }

    const newParentId = hasParentCategory ? selectedParentCategoryId : null;
    if (newParentId !== selectedAccount?.parent_account_id) {
      updates.parent_account_id = newParentId;
    }

    await firstsavvy.supabase.from('user_chart_of_accounts')
      .update(updates)
      .eq('id', selectedCategoryId);

    if (hasParentCategory && selectedParentCategoryId) {
      await firstsavvy.supabase.from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', selectedParentCategoryId);
    }

    queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] });
    queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['chartAccounts'] });

    const budgetData = {
      chart_account_id: selectedCategoryId,
      allocated_amount: newAmount,
      cadence: selectedCadence,
      is_active: true
    };

    if (isEditMode) {
      updateBudgetMutation.mutate({ id: editingBudget.id, data: budgetData });
    } else {
      createBudgetMutation.mutate(budgetData);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedCategoryId || !limitAmount) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (hasParentCategory && !selectedParentCategoryId) {
      toast.error('Please select a parent category');
      return;
    }

    const selectedAccount = availableCategories.find(a => a.id === selectedCategoryId);
    const newAmount = parseFloat(parseCurrency(limitAmount)) || 0;

    if (newAmount <= 0) {
      toast.error('Amount must be greater than zero');
      return;
    }

    const parentAccountId = selectedAccount?.parent_account_id;

    if (parentAccountId) {
      const existingBudgets = queryClient.getQueryData(['budgets', activeProfile.id]) || [];
      const parentBudget = existingBudgets.find(b => b.chart_account_id === parentAccountId);

      const siblingBudgets = existingBudgets.filter(b => {
        const budgetCategory = availableCategories.find(c => c.id === b.chart_account_id);
        return budgetCategory?.parent_account_id === parentAccountId &&
               b.chart_account_id !== selectedCategoryId;
      });

      const validation = validateChildBudgetAgainstParent(
        newAmount,
        selectedCadence,
        parentBudget,
        siblingBudgets,
        isEditMode ? editingBudget?.id : null
      );

      const parentCategory = availableCategories.find(c => c.id === parentAccountId) ||
        queryClient.getQueryData(['user-chart-accounts-income-expense', activeProfile.id])?.find(c => c.id === parentAccountId);

      const totalSiblingsAmount = siblingBudgets
        .reduce((sum, b) => {
          return sum + convertCadence(b.allocated_amount || 0, b.cadence || 'monthly', selectedCadence);
        }, 0);

      setBudgetAlertData({
        open: true,
        parentCategory,
        parentBudget,
        childCategory: selectedAccount,
        requestedAmount: newAmount,
        requestedCadence: selectedCadence,
        totalSiblingsAmount,
        overflow: validation.overflow
      });
      return;
    }

    await saveBudget(selectedAccount, newAmount);
  };

  const handleBudgetAlertConfirm = async (editedAmount) => {
    if (!budgetAlertData) return;

    const { parentCategory, parentBudget } = budgetAlertData;

    try {
      if (parentBudget) {
        await firstsavvy.entities.Budget.update(parentBudget.id, {
          allocated_amount: editedAmount
        });
        const cadenceLabel = getCadenceLabel(parentBudget.cadence);
        toast.success(`Increased ${parentCategory.display_name || parentCategory.account_detail} budget to ${Math.round(editedAmount).toLocaleString()}${cadenceLabel}`);
      } else {
        await firstsavvy.entities.Budget.create({
          chart_account_id: parentCategory.id,
          allocated_amount: editedAmount,
          cadence: 'monthly',
          is_active: true
        });
        toast.success(`Created parent budget for ${parentCategory.display_name || parentCategory.account_detail} at ${Math.round(editedAmount).toLocaleString()}/mo`);
      }

      await firstsavvy.supabase.from('user_chart_of_accounts')
        .update({ is_active: true })
        .eq('id', parentCategory.id);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      ]);

      const selectedAccount = availableCategories.find(a => a.id === selectedCategoryId);
      const newAmount = parseFloat(parseCurrency(limitAmount)) || 0;

      await saveBudget(selectedAccount, newAmount);

      setBudgetAlertData({
        open: false,
        parentCategory: null,
        parentBudget: null,
        childCategory: null,
        requestedAmount: 0,
        requestedCadence: 'monthly',
        totalSiblingsAmount: 0,
        overflow: 0
      });
    } catch (error) {
      toast.error('Failed to update parent budget');
    }
  };

  const filteredCategories = availableCategories.filter(c => c.class === budgetType);

  const selectedCategory = availableCategories.find(c => c.id === selectedCategoryId);

  const categoryClass = isEditMode && editingBudget?.chartAccount?.class
    ? editingBudget.chartAccount.class
    : selectedCategory?.class;

  const isIncomeCategory = categoryClass === 'income';
  const buttonText = isEditMode
    ? 'Update'
    : isIncomeCategory
      ? 'Add Income'
      : 'Add Budget';

  return (
    <>
    <Sheet open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetForm();
      onOpenChange(isOpen);
    }}>
      <SheetContent className="overflow-y-auto max-h-screen flex flex-col" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader>
          <SheetTitle>{isEditMode ? 'Edit Budget Item' : 'Add Budget Item'}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4 px-1 flex-1 overflow-y-auto flex flex-col">
          {!isEditMode && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={budgetType === 'expense' ? 'default' : 'outline'}
                onClick={() => {
                  setBudgetType('expense');
                  setSelectedCategoryId('');
                  setHasParentCategory(false);
                  setSelectedParentCategoryId('');
                }}
                className="h-10"
              >
                Expense
              </Button>
              <Button
                type="button"
                variant={budgetType === 'income' ? 'default' : 'outline'}
                onClick={() => {
                  setBudgetType('income');
                  setSelectedCategoryId('');
                  setHasParentCategory(false);
                  setSelectedParentCategoryId('');
                }}
                className="h-10"
              >
                Income
              </Button>
            </div>
          )}

          <div>
            <Label htmlFor="category">Category*</Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <ClickThroughSelect
                  value={selectedCategoryId}
                  onValueChange={(val) => {
                    if (val === '__add_new_category__') {
                      setEditingCategory(null);
                      setShowAddCategorySheet(true);
                      return;
                    }
                    setSelectedCategoryId(val);
                  }}
                  onSearchTermChange={setSearchTerm}
                  placeholder="Select a category"
                  triggerClassName="h-10"
                  enableSearch={true}
                >
                  <ClickThroughSelectItem
                    value="__add_new_category__"
                    className="text-blue-600 font-medium whitespace-nowrap"
                    isAction
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    {searchTerm ? `Add New: "${searchTerm}"` : 'Add New Category'}
                  </ClickThroughSelectItem>
                  {filteredCategories.map((cat) => (
                    <ClickThroughSelectItem
                      key={cat.id}
                      value={cat.id}
                      data-display={cat.display_name || cat.account_detail}
                    >
                      {cat.display_name || cat.account_detail}
                    </ClickThroughSelectItem>
                  ))}
                </ClickThroughSelect>
              </div>
              {selectedCategoryId && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  onClick={() => {
                    const category = availableCategories.find(c => c.id === selectedCategoryId);
                    if (category) {
                      setEditingCategory(category);
                      setShowAddCategorySheet(true);
                    }
                  }}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          {selectedCategoryId && (
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="hasParent"
                  checked={hasParentCategory}
                  onCheckedChange={(checked) => {
                    setHasParentCategory(checked);
                    if (!checked) {
                      setSelectedParentCategoryId('');
                    }
                  }}
                />
                <Label htmlFor="hasParent" className="text-sm font-normal cursor-pointer">
                  This is a sub-category
                </Label>
              </div>

              {hasParentCategory && (
                <div className="space-y-2 pl-6">
                  <Label htmlFor="parentCategory">Parent Category*</Label>
                  <Select
                    value={selectedParentCategoryId}
                    onValueChange={setSelectedParentCategoryId}
                  >
                    <SelectTrigger id="parentCategory" className="h-10">
                      <SelectValue placeholder="Select parent category" />
                    </SelectTrigger>
                    <SelectContent>
                      {parentCategories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.display_name || cat.account_detail}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          <div>
            <Label htmlFor="limitAmount">Budget Amount*</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
              <Input
                id="limitAmount"
                type="text"
                value={limitAmount}
                onChange={(e) => {
                  const value = e.target.value.replace(/[^0-9.]/g, '');
                  setLimitAmount(value);
                }}
                onBlur={() => {
                  const cleanValue = limitAmount.replace(/[^0-9.]/g, '');
                  if (cleanValue) {
                    setLimitAmount(formatCurrency(cleanValue));
                  }
                }}
                placeholder="0.00"
                className="pl-7"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="cadence">Time Period*</Label>
            <Select value={selectedCadence} onValueChange={setSelectedCadence}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              The amount above represents a {selectedCadence} budget
            </p>
          </div>

          <div className="space-y-2">
            <Label>Appearance</Label>
            <AppearancePicker
              color={selectedColor}
              icon={selectedIcon}
              onColorChange={setSelectedColor}
              onIconChange={setSelectedIcon}
            />
          </div>

          <SheetFooter className="pt-4 mt-auto">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90"
              disabled={!selectedCategoryId || !limitAmount || createBudgetMutation.isPending || updateBudgetMutation.isPending}
            >
              {buttonText}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>

    <CategoryManagementSheet
      open={showAddCategorySheet}
      onOpenChange={handleCategorySheetClose}
      initialClass={editingCategory ? editingCategory.class : budgetType}
      initialCategoryName={searchTerm}
      editingCategory={editingCategory}
      onCategoryCreated={(result) => {
        if (result?.account) {
          handleCategoryCreated(result.account);
        }
      }}
    />

    <ParentBudgetDialog
      open={budgetAlertData.open}
      onOpenChange={(isOpen) => setBudgetAlertData(prev => ({ ...prev, open: isOpen }))}
      parentCategory={budgetAlertData.parentCategory}
      parentBudget={budgetAlertData.parentBudget}
      childCategory={budgetAlertData.childCategory}
      requestedAmount={budgetAlertData.requestedAmount}
      requestedCadence={budgetAlertData.requestedCadence}
      totalSiblingsAmount={budgetAlertData.totalSiblingsAmount}
      overflow={budgetAlertData.overflow}
      onConfirm={handleBudgetAlertConfirm}
      onCancel={() => setBudgetAlertData({
        open: false,
        parentCategory: null,
        parentBudget: null,
        childCategory: null,
        requestedAmount: 0,
        requestedCadence: 'monthly',
        totalSiblingsAmount: 0,
        overflow: 0
      })}
    />
  </>
  );
}

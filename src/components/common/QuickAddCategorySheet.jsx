import React, { useState, useEffect, useMemo } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter, SheetDescription } from '@/components/ui/sheet';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import { getIconComponent, suggestIconForName } from '@/components/utils/iconMapper';
import { useProfile } from '@/contexts/ProfileContext';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { AlertCircle, Check, ArrowRight } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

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

export default function QuickAddCategorySheet({
  open,
  onOpenChange,
  initialClass = null,
  initialName = null,
  onCategoryCreated = null,
}) {
  const isMobile = useIsMobile();
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: '',
    categoryClass: '',
    accountDetail: '',
    parentAccountId: null,
  });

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
    enabled: open && !!activeProfile?.id,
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
    setFormData({
      name: initialName || '',
      categoryClass: initialClass || '',
      accountDetail: '',
      parentAccountId: null,
    });
  }, [open, initialClass, initialName]);

  const updateFormData = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const selectedClass = formData.categoryClass || '';
  const categoryTypes =
    selectedClass === 'income'
      ? INCOME_TYPES
      : selectedClass === 'expense'
        ? EXPENSE_TYPES
        : [];

  const getDisplayName = (cat) =>
    cat.display_name || cat.account_detail || 'Unnamed';

  const existingCategoriesByClass = useMemo(() => {
    if (!selectedClass) return [];
    return userChartAccounts.filter((acc) => acc.class === selectedClass);
  }, [userChartAccounts, selectedClass]);

  const duplicateMatch = useMemo(() => {
    const trimmedName = (formData.name || '').toLowerCase().trim();
    if (!trimmedName) return null;
    return existingCategoriesByClass.find(
      (cat) => getDisplayName(cat).toLowerCase() === trimmedName
    ) || null;
  }, [existingCategoriesByClass, formData.name]);

  const parentCategories = useMemo(() => {
    if (!selectedClass) return [];
    return existingCategoriesByClass
      .filter((cat) => !cat.parent_account_id)
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
  }, [existingCategoriesByClass, selectedClass]);

  const saveCategoryMutation = useMutation({
    mutationFn: async (data) => {
      const template = chartAccounts.find((t) => t.account_detail === data.accountDetail);
      if (!template) {
        throw new Error(`No template found for account detail: ${data.accountDetail}`);
      }

      const accountNumber = await getNextAccountNumber(
        activeProfile.id,
        template.account_number
      );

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
          icon: suggestIconForName(data.name) || template.icon,
          color: template.color,
          is_active: false,
          is_user_created: true,
        })
        .select()
        .single();

      if (error) throw error;
      return { category: newCategory };
    },
    onSuccess: async ({ category }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      ]);

      toast.success('Category created');

      if (onCategoryCreated) {
        onCategoryCreated({ account: category });
      }
    },
    onError: (error) => {
      logError(error, { action: 'quickAddCategory' });
      showErrorToast(error);
    },
  });

  const handleUseExisting = () => {
    if (!duplicateMatch) return;
    toast.success('Using existing category');
    if (onCategoryCreated) {
      onCategoryCreated({ account: duplicateMatch });
    }
  };

  const handleSave = () => {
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
    if (duplicateMatch) {
      toast.error('A category with this name already exists');
      return;
    }

    saveCategoryMutation.mutate({
      name: formData.name.trim(),
      accountDetail: formData.accountDetail,
      parentAccountId: formData.parentAccountId || null,
    });
  };

  const canSave =
    formData.name &&
    formData.name.trim() &&
    formData.categoryClass &&
    formData.accountDetail &&
    !duplicateMatch;

  const sheetSide = isMobile ? 'bottom' : 'right';
  const sheetMaxWidth = isMobile ? '' : 'sm:max-w-md';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={sheetSide}
        className={`${sheetMaxWidth} flex flex-col p-0 max-h-[85vh]`}
      >
        <SheetHeader className="px-6 pt-6 pb-3 border-b flex-shrink-0">
          <SheetTitle>New Category</SheetTitle>
          <SheetDescription className="text-xs">
            Create a category for categorizing transactions
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Name */}
          <div>
            <Label htmlFor="quick-cat-name" className="text-xs mb-1">
              Category Name*
            </Label>
            <Input
              id="quick-cat-name"
              value={formData.name || ''}
              onChange={(e) => updateFormData('name', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canSave && !saveCategoryMutation.isPending) {
                  handleSave();
                }
              }}
              placeholder="e.g., Groceries"
              className="h-9 text-sm"
              autoFocus
            />
          </div>

          {/* Duplicate match banner */}
          {duplicateMatch && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-amber-800">
                    This category already exists
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    {(() => {
                      const IconComponent = getIconComponent(duplicateMatch.icon);
                      return (
                        <IconComponent
                          className="w-4 h-4 flex-shrink-0"
                          style={{ color: duplicateMatch.color }}
                        />
                      );
                    })()}
                    <span className="text-sm font-medium text-slate-800 truncate">
                      {getDisplayName(duplicateMatch)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 mt-2 text-xs"
                    onClick={handleUseExisting}
                  >
                    Use this category
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Income or Expense */}
          <div>
            <Label className="text-xs mb-1">Income or Expense*</Label>
            <ClickThroughSelect
              value={selectedClass}
              onValueChange={(val) => {
                updateFormData('categoryClass', val);
                updateFormData('accountDetail', '');
                updateFormData('parentAccountId', null);
              }}
              placeholder="Select Income or Expense"
              triggerClassName="h-9 text-sm"
            >
              {CLASS_OPTIONS.map((opt) => (
                <ClickThroughSelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </ClickThroughSelectItem>
              ))}
            </ClickThroughSelect>
          </div>

          {/* Category Type */}
          <div>
            <Label className="text-xs mb-1">Category Type*</Label>
            <ClickThroughSelect
              value={formData.accountDetail || ''}
              onValueChange={(val) => updateFormData('accountDetail', val)}
              placeholder="Select type"
              triggerClassName="h-9 text-sm"
              disabled={!selectedClass}
            >
              {categoryTypes.map((type) => (
                <ClickThroughSelectItem key={type.value} value={type.value}>
                  {type.label}
                </ClickThroughSelectItem>
              ))}
            </ClickThroughSelect>
          </div>

          {/* Parent Category */}
          <div>
            <Label className="text-xs mb-1">Parent Category (Optional)</Label>
            <ClickThroughSelect
              value={formData.parentAccountId || ''}
              onValueChange={(val) => updateFormData('parentAccountId', val || null)}
              placeholder="No parent"
              triggerClassName="h-9 text-sm"
              disabled={!selectedClass}
            >
              {parentCategories.map((cat) => (
                <ClickThroughSelectItem key={cat.id} value={cat.id}>
                  {getDisplayName(cat)}
                </ClickThroughSelectItem>
              ))}
            </ClickThroughSelect>
            <p className="text-[10px] text-muted-foreground mt-1">
              Choose any category in your chart of accounts
            </p>
          </div>
        </div>

        <SheetFooter className="px-6 py-4 border-t flex-shrink-0 flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={handleSave}
            disabled={!canSave || saveCategoryMutation.isPending}
          >
            {saveCategoryMutation.isPending ? (
              'Creating...'
            ) : (
              <>
                <Check className="w-3.5 h-3.5 mr-1" />
                Create
              </>
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

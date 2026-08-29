import React, { useState, useEffect, useMemo } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import { Checkbox } from '@/components/ui/checkbox';
import { getIconComponent, suggestIconForName } from '@/components/utils/iconMapper';
import { useProfile } from '@/contexts/ProfileContext';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { AlertCircle, Check, ArrowRight } from 'lucide-react';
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

export default function QuickAddCategorySheet({
  open,
  onOpenChange,
  initialClass = null,
  initialName = null,
  onCategoryCreated = null,
}) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: '',
    categoryClass: '',
    accountDetail: '',
    parentAccountId: null,
  });
  const [showParentSelector, setShowParentSelector] = useState(false);

  const { data: accountTemplates = [] } = useQuery({
    queryKey: ['account-templates-library'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('account_templates')
        .select('id, account_number, sub_order, tier, default_display_name, entity_types')
        .order('account_number, sub_order');
      if (error) return [];
      return data || [];
    },
    enabled: open && !!activeProfile?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: rootAccounts = [] } = useQuery({
    queryKey: ['chart-of-accounts-roots'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('chart_of_accounts')
        .select('account_number, section, account_type, sub_type, default_display_name, entity_types, is_bridge')
        .order('account_number');
      if (error) return [];
      return data || [];
    },
    enabled: open,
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
    setShowParentSelector(false);
  }, [open, initialClass, initialName]);

  const updateFormData = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const selectedClass = formData.categoryClass || '';

  const getDisplayName = (cat) =>
    cat.display_name || cat.default_display_name || cat.account_detail || 'Unnamed';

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

  const availableLibraryTemplates = useMemo(() => {
    if (!formData.accountDetail) return [];
    const sectionMap = {
      income: 'revenue',
      expense: 'expenses',
    };
    const targetSection = sectionMap[selectedClass];
    if (!targetSection) return [];

    const matchingRoots = rootAccounts.filter(
      r => r.sub_type === formData.accountDetail && r.section === targetSection
    );
    const rootNumbers = new Set(matchingRoots.map(r => r.account_number));

    return accountTemplates.filter(t => rootNumbers.has(t.account_number));
  }, [formData.accountDetail, selectedClass, rootAccounts, accountTemplates]);

  const activatedTemplateNumbers = useMemo(() => {
    const numbers = new Set();
    existingCategoriesByClass.forEach(acc => {
      if (acc.template_account_number) numbers.add(acc.template_account_number);
    });
    return numbers;
  }, [existingCategoriesByClass]);

  const saveCategoryMutation = useMutation({
    mutationFn: async (data) => {
      const matchingRoot = rootAccounts.find(
        r => r.sub_type === data.accountDetail &&
        ((selectedClass === 'income' && r.section === 'income') ||
         (selectedClass === 'expense' && r.section === 'expense'))
      );

      if (!matchingRoot) {
        throw new Error(`No root account found for detail type: ${data.accountDetail}`);
      }

      const { data: newCategory, error } = await firstsavvy
        .rpc('activate_template_account', {
          p_profile_id: activeProfile.id,
          p_template_account_number: matchingRoot.account_number,
          p_custom_display_name: data.name.trim(),
          p_custom_icon: suggestIconForName(data.name) || null,
          p_custom_color: null,
        });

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
        onCategoryCreated({ account: { id: category } });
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
    onOpenChange(false);
  };

  const handleActivateLibraryTemplate = async (template) => {
    try {
      const { data: newAccountId, error } = await firstsavvy
        .rpc('activate_template_account', {
          p_profile_id: activeProfile.id,
          p_template_account_number: template.account_number,
          p_custom_display_name: template.default_display_name,
          p_custom_icon: null,
          p_custom_color: null,
        });

      if (error) throw error;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      ]);

      toast.success(`Activated "${template.default_display_name}"`);

      if (onCategoryCreated) {
        onCategoryCreated({ account: { id: newAccountId } });
      }
      onOpenChange(false);
    } catch (error) {
      logError(error, { action: 'activateLibraryTemplate' });
      showErrorToast(error);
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

    const resolveParent = async () => {
      if (!formData.parentAccountId) return null;
      if (typeof formData.parentAccountId === 'string' && formData.parentAccountId.startsWith('library-')) {
        return await resolveLibraryCategoryId(formData.parentAccountId, activeProfile.id);
      }
      return formData.parentAccountId;
    };

    resolveParent().then((resolvedParentId) => {
      saveCategoryMutation.mutate({
        name: formData.name.trim(),
        accountDetail: formData.accountDetail,
        parentAccountId: resolvedParentId,
      });
    }).catch((error) => {
      logError(error, { action: 'quickAddCategoryResolveParent' });
      showErrorToast(error);
    });
  };

  const canSave =
    formData.name &&
    formData.name.trim() &&
    formData.categoryClass &&
    formData.accountDetail &&
    !duplicateMatch;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md flex flex-col p-0 max-h-[85vh] gap-0">
        <DialogHeader className="px-6 pt-6 pb-3 border-b flex-shrink-0">
          <DialogTitle>New Category</DialogTitle>
          <DialogDescription className="text-xs">
            Activate a category from the library or create a custom one
          </DialogDescription>
        </DialogHeader>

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

          {/* Type and Detail on the same row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs mb-1">Type*</Label>
              <ClickThroughSelect
                value={selectedClass}
                onValueChange={(val) => {
                  updateFormData('categoryClass', val);
                  updateFormData('accountDetail', '');
                  updateFormData('parentAccountId', null);
                }}
                placeholder="Select type"
                triggerClassName="h-9 text-sm"
              >
                {CLASS_OPTIONS.map((opt) => (
                  <ClickThroughSelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
            </div>

            <div>
              <Label className="text-xs mb-1">Detail*</Label>
              <ClickThroughSelect
                value={formData.accountDetail || ''}
                onValueChange={(val) => updateFormData('accountDetail', val)}
                placeholder="Select detail"
                triggerClassName="h-9 text-sm"
                disabled={!selectedClass}
              >
                {(selectedClass === 'income' ? INCOME_TYPES : EXPENSE_TYPES).map((type) => (
                  <ClickThroughSelectItem key={type.value} value={type.value}>
                    {type.label}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
            </div>
          </div>

          {/* Library Templates */}
          {availableLibraryTemplates.length > 0 && (
            <div>
              <Label className="text-xs mb-1.5">Available from Library</Label>
              <p className="text-[10px] text-slate-400 mb-2">
                Click to activate a pre-made category. You can rename it after activation.
              </p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {availableLibraryTemplates.map((t) => {
                  const isAlreadyActivated = activatedTemplateNumbers.has(t.account_number);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={isAlreadyActivated}
                      onClick={() => handleActivateLibraryTemplate(t)}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 rounded text-xs border transition-colors ${
                        isAlreadyActivated
                          ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                      }`}
                    >
                      <span className="font-medium flex-1 text-left truncate">
                        {t.default_display_name}
                      </span>
                      {isAlreadyActivated ? (
                        <Check className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                      ) : (
                        <span className="text-[10px] text-blue-600 font-medium flex-shrink-0">Activate</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Make this a subaccount */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="quick-cat-subaccount"
                checked={showParentSelector}
                onCheckedChange={(checked) => {
                  setShowParentSelector(!!checked);
                  if (!checked) updateFormData('parentAccountId', null);
                }}
              />
              <Label htmlFor="quick-cat-subaccount" className="text-xs font-medium cursor-pointer">
                Make this a subaccount
              </Label>
            </div>
            {showParentSelector && (
              <ClickThroughSelect
                value={formData.parentAccountId || ''}
                onValueChange={(val) => updateFormData('parentAccountId', val || null)}
                placeholder="Select parent account"
                triggerClassName="h-9 text-sm"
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
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0 flex-row gap-2">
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
                Create Custom
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

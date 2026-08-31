import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClickThroughSelect, ClickThroughSelectItem, ClickThroughSelectSeparator } from '@/components/ui/ClickThroughSelect';
import { Checkbox } from '@/components/ui/checkbox';
import { getIconComponent, suggestIconForName } from '@/components/utils/iconMapper';
import { useProfile } from '@/contexts/ProfileContext';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { Check, Library, Plus, UserRound } from 'lucide-react';
import { getDisplayName, activateTemplateAccount } from '@/api/chartOfAccounts';
import { suggestCategoryDetail } from '@/utils/categoryDetailMatcher';
import ParentAccountDropdown from '@/components/common/ParentAccountDropdown';

const sourceLabel = {
  profile: 'Your categories',
  library: 'Master library',
};

export default function QuickAddCategorySheet({
  open,
  onOpenChange,
  initialClass = null,
  initialName = null,
  onCategoryCreated = null,
}) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [categoryClass, setCategoryClass] = useState(initialClass || 'expense');
  const [parentAccountId, setParentAccountId] = useState(null);
  const [showParentSelector, setShowParentSelector] = useState(false);

  const { data: roots = [] } = useQuery({
    queryKey: ['chart-of-accounts-roots'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('chart_of_accounts')
        .select('account_number, section, account_type, sub_type, default_display_name, entity_types, status, default_icon, default_color')
        .eq('status', 'current')
        .order('account_number');
      if (error) throw error;
      return data || [];
    },
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['account-templates-library'],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('account_templates')
        .select('id, account_number, sub_order, tier, default_display_name, entity_types, default_icon, default_color')
        .order('account_number')
        .order('sub_order');
      if (error) throw error;
      return data || [];
    },
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: userAccounts = [] } = useQuery({
    queryKey: ['user-chart-accounts', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await firstsavvy
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .order('account_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id && open,
    staleTime: 30 * 1000,
  });

  const { data: budgetRows = [] } = useQuery({
    queryKey: ['budgets', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await firstsavvy
        .from('budgets')
        .select('chart_account_id, is_active')
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id && open,
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (!open) return;
    setSearchTerm(initialName || '');
    setSelectedCandidate(null);
    setIsCreatingNew(false);
    setCategoryClass(initialClass || 'expense');
    setParentAccountId(null);
    setShowParentSelector(false);
  }, [open, initialClass, initialName]);

  const budgetedIds = useMemo(
    () => new Set(budgetRows.filter((row) => row.is_active !== false).map((row) => row.chart_account_id)),
    [budgetRows]
  );

  const profileCandidates = useMemo(() => {
    return userAccounts
      .filter((account) => account.class === categoryClass && !budgetedIds.has(account.id))
      .map((account) => ({
        id: account.id,
        name: getDisplayName(account),
        class: account.class,
        detail: account.account_detail || account.sub_type || 'Other Expense',
        icon: account.icon,
        color: account.color,
        source: 'profile',
        account,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [userAccounts, categoryClass, budgetedIds]);

  const libraryCandidates = useMemo(() => {
    const existingKeys = new Set(
      userAccounts
        .filter((account) => account.class === categoryClass)
        .map((account) => `${account.account_number}-${account.sub_account_order || 1}`)
    );

    return templates
      .filter((template) => {
        const root = roots.find((item) => item.account_number === template.account_number && item.section === categoryClass);
        return root && !existingKeys.has(`${template.account_number}-${template.sub_order || 1}`);
      })
      .map((template) => {
        const root = roots.find((item) => item.account_number === template.account_number && item.section === categoryClass);
        return {
          id: `library-${template.account_number}-${template.sub_order || 1}`,
          name: template.default_display_name,
          class: categoryClass,
          detail: root.sub_type,
          icon: template.default_icon || root.default_icon,
          color: template.default_color || root.default_color,
          source: 'library',
          accountNumber: template.account_number,
          templateId: template.id,
          subAccountOrder: template.sub_order || 1,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [templates, roots, userAccounts, categoryClass]);

  const candidates = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    const all = [...profileCandidates, ...libraryCandidates];
    if (!normalized) return all.slice(0, 30);
    return all
      .filter((candidate) => `${candidate.name} ${candidate.detail}`.toLowerCase().includes(normalized))
      .slice(0, 30);
  }, [profileCandidates, libraryCandidates, searchTerm]);

  const suggestion = useMemo(
    () => suggestCategoryDetail(searchTerm, categoryClass),
    [searchTerm, categoryClass]
  );

  const selectedName = selectedCandidate?.name || searchTerm;
  const exactCandidate = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) return null;
    return [...profileCandidates, ...libraryCandidates].find(
      (candidate) => candidate.name.toLowerCase() === normalized
    ) || null;
  }, [searchTerm, profileCandidates, libraryCandidates]);

  const invalidateCategoryAndBudgetQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      queryClient.invalidateQueries({ queryKey: ['category-accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['budgeted-account-ids'] }),
    ]);
  };

  const addBudget = async (accountId) => {
    const { error } = await firstsavvy.from('budgets').insert({
      profile_id: activeProfile.id,
      chart_account_id: accountId,
      allocated_amount: 0,
      cadence: 'monthly',
      is_active: true,
    });
    if (error) throw error;
  };

  const addCategoryMutation = useMutation({
    mutationFn: async () => {
      if (!activeProfile?.id) throw new Error('No active profile');
      if (!selectedName.trim()) throw new Error('Enter a category name');

      if (selectedCandidate?.source === 'profile') {
        await firstsavvy
          .from('user_chart_of_accounts')
          .update({ is_active: true })
          .eq('id', selectedCandidate.id);
        await addBudget(selectedCandidate.id);
        return selectedCandidate.account;
      }

      if (selectedCandidate?.source === 'library') {
        const accountId = await activateTemplateAccount(activeProfile.id, selectedCandidate.accountNumber, {
          templateId: selectedCandidate.templateId,
          displayName: selectedCandidate.name,
          icon: selectedCandidate.icon,
          color: selectedCandidate.color,
          subAccountOrder: selectedCandidate.subAccountOrder,
        });
        await addBudget(accountId);
        return { id: accountId };
      }

      const detail = suggestCategoryDetail(selectedName, categoryClass);
      const matchingRoot = roots.find(
        (root) => root.section === detail.section && root.sub_type === detail.subType
      );
      if (!matchingRoot) throw new Error(`No category type found for ${detail.subType}`);

      const accountId = await activateTemplateAccount(activeProfile.id, matchingRoot.account_number, {
        displayName: selectedName.trim(),
        icon: suggestIconForName(selectedName) || null,
        parentAccountId: showParentSelector ? parentAccountId : null,
      });
      await addBudget(accountId);
      return { id: accountId };
    },
    onSuccess: async (account) => {
      await invalidateCategoryAndBudgetQueries();
      toast.success('Added to your budget');
      onCategoryCreated?.({ account });
      onOpenChange(false);
    },
    onError: (error) => {
      logError(error, { action: 'quickAddCategory' });
      showErrorToast(error);
    },
  });

  const handleSelect = (value) => {
    if (value === '__create_new__') {
      setSelectedCandidate(null);
      setIsCreatingNew(true);
      return;
    }
    const candidate = [...profileCandidates, ...libraryCandidates].find((item) => item.id === value);
    if (candidate) {
      setSelectedCandidate(candidate);
      setIsCreatingNew(false);
      setSearchTerm(candidate.name);
      setCategoryClass(candidate.class);
    }
  };

  const handleSave = () => {
    if (selectedCandidate) {
      addCategoryMutation.mutate();
      return;
    }
    if (!searchTerm.trim()) {
      toast.error('Enter a category name');
      return;
    }
    if (exactCandidate) {
      setSelectedCandidate(exactCandidate);
      setIsCreatingNew(false);
      return;
    }
    addCategoryMutation.mutate();
  };

  const iconName = selectedCandidate?.icon || suggestIconForName(selectedName);
  const Icon = getIconComponent(iconName);
  const canSave = !!selectedName.trim() && !addCategoryMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md flex flex-col p-0 max-h-[85vh] gap-0">
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <DialogTitle>Add a budget category</DialogTitle>
          <DialogDescription className="text-xs">
            Search your categories or type a new one.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="space-y-2">
            <Label className="text-xs">Category</Label>
            <ClickThroughSelect
              value={selectedCandidate?.id || ''}
              displayValue={selectedCandidate?.name || searchTerm}
              placeholder="Search categories..."
              enableSearch
              onSearchTermChange={(value) => {
                setSearchTerm(value);
                setSelectedCandidate(null);
                setIsCreatingNew(false);
              }}
              onValueChange={handleSelect}
              triggerClassName="h-10 text-sm"
            >
              <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {categoryClass === 'income' ? 'Income categories' : 'Expense categories'}
              </div>
              {candidates.map((candidate) => {
                const CandidateIcon = getIconComponent(candidate.icon);
                return (
                  <ClickThroughSelectItem
                    key={candidate.id}
                    value={candidate.id}
                    data-display={`${candidate.name} ${candidate.detail}`}
                    className="flex items-center gap-2"
                  >
                    <CandidateIcon className="h-4 w-4 shrink-0" style={{ color: candidate.color }} />
                    <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
                    <span className="text-[10px] text-slate-400 truncate max-w-[120px]">{sourceLabel[candidate.source]}</span>
                  </ClickThroughSelectItem>
                );
              })}
              {candidates.length > 0 && <ClickThroughSelectSeparator />}
              {!exactCandidate && (
                <ClickThroughSelectItem value="__create_new__" isAction className="flex items-center gap-2 text-blue-600 font-medium">
                  <Plus className="h-4 w-4" />
                  <span className="truncate">Create new{searchTerm.trim() ? `: ${searchTerm.trim()}` : ''}</span>
                </ClickThroughSelectItem>
              )}
            </ClickThroughSelect>
          </div>

          {selectedCandidate ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 flex items-center gap-3">
              <Icon className="h-5 w-5 shrink-0" style={{ color: selectedCandidate.color }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">{selectedCandidate.name}</p>
                <p className="text-xs text-emerald-700">{selectedCandidate.detail} · {sourceLabel[selectedCandidate.source]}</p>
              </div>
              {selectedCandidate.source === 'library' ? <Library className="h-4 w-4 text-emerald-600" /> : <UserRound className="h-4 w-4 text-emerald-600" />}
            </div>
          ) : isCreatingNew && searchTerm.trim() ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 flex items-center gap-3">
              <Icon className="h-5 w-5 shrink-0" style={{ color: '#2563eb' }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">{searchTerm.trim()}</p>
                <p className="text-xs text-blue-700">New {suggestion.section === 'income' ? 'income' : 'expense'} · {suggestion.subType}</p>
              </div>
            </div>
          ) : null}

          {!selectedCandidate && isCreatingNew && searchTerm.trim() && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={categoryClass === 'income' ? 'default' : 'outline'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setCategoryClass('income')}
              >
                Income
              </Button>
              <Button
                type="button"
                variant={categoryClass === 'expense' ? 'default' : 'outline'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setCategoryClass('expense')}
              >
                Expense
              </Button>
              <span className="text-[11px] text-slate-400">Change if needed</span>
            </div>
          )}

          {!selectedCandidate && isCreatingNew && searchTerm.trim() && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="quick-cat-subaccount"
                  checked={showParentSelector}
                  onCheckedChange={(checked) => {
                    setShowParentSelector(!!checked);
                    if (!checked) setParentAccountId(null);
                  }}
                />
                <Label htmlFor="quick-cat-subaccount" className="text-xs font-medium cursor-pointer">
                  Make this a subaccount
                </Label>
              </div>
              {showParentSelector && (
                <ParentAccountDropdown
                  accountClass={categoryClass}
                  value={parentAccountId}
                  onChange={setParentAccountId}
                  enabled={open}
                />
              )}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-row gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" className="flex-1" onClick={handleSave} disabled={!canSave}>
            {addCategoryMutation.isPending ? 'Adding...' : <><Check className="h-3.5 w-3.5 mr-1" /> Add to budget</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

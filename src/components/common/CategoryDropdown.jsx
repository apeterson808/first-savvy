import React, { useState, useMemo } from 'react';
import { useProfile } from '@/contexts/ProfileContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClickThroughSelect, ClickThroughSelectItem, ClickThroughSelectSeparator } from '@/components/ui/ClickThroughSelect';
import { Sparkles, Link2Off, ArrowLeftRight } from 'lucide-react';
import { getCategoryAccounts, getBudgetedAccountIds, getDisplayName, activateTemplateAccount } from '@/api/chartOfAccounts';
import { getIconComponent } from '@/components/utils/iconMapper';
import QuickAddCategorySheet from '@/components/common/QuickAddCategorySheet';
import { toast } from 'sonner';

export default function CategoryDropdown({
  value,
  onValueChange,
  transactionType = 'expense',
  aiSuggestionId,
  aiSuggestion,
  disabled = false,
  onAddNew,
  triggerClassName = "h-7 border-slate-300",
  placeholder = "Select category",
  isTransactionTransfer = false,
  transactionAmount = 0,
  isMatchedTransfer = false,
  onUnmatchTransfer,
  matchedAccountName = null,
  matchedAccounts = [],
  matchMode = false
}) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [showAddWizard, setShowAddWizard] = useState(false);
  const [wizardInitialName, setWizardInitialName] = useState('');
  const [activatingId, setActivatingId] = useState(null);

  const accountClass = transactionType === 'income' ? 'income' : 'expense';

  const { data: accounts = [] } = useQuery({
    queryKey: ['category-accounts', accountClass, activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile) return [];
      return await getCategoryAccounts(activeProfile.id, accountClass);
    },
    enabled: !!activeProfile,
    staleTime: 30000,
  });

  const { data: budgetedIds = new Set() } = useQuery({
    queryKey: ['budgeted-account-ids', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile) return new Set();
      return await getBudgetedAccountIds(activeProfile.id);
    },
    enabled: !!activeProfile,
    staleTime: 30000,
  });

  const transferAccount = accounts.find(a => a.account_detail === (accountClass === 'income' ? 'Transfer Income' : 'Transfer Expense'));

  let currentDisplayValue = value;

  if (isTransactionTransfer) {
    const targetTransferAccount = transactionAmount > 0
      ? accounts.find(a => a.account_detail === 'Transfer Income')
      : accounts.find(a => a.account_detail === 'Transfer Expense');
    if (targetTransferAccount) {
      currentDisplayValue = targetTransferAccount.id;
    }
  }

  const effectiveAiSuggestion = aiSuggestion || aiSuggestionId;
  const suggestedAccount = effectiveAiSuggestion ? accounts.find(a => a.id === effectiveAiSuggestion) : null;

  const handleOpenChange = (open) => {
    setIsOpen(open);
    if (!open) {
      setSearchTerm('');
    }
  };

  const buildHierarchy = (accountList) => {
    const parents = accountList.filter(acc => !acc.parent_account_id);
    return parents.map(parent => ({
      ...parent,
      children: accountList.filter(acc => acc.parent_account_id === parent.id)
        .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)))
    })).sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
  };

  const filteredAccounts = useMemo(() => {
    if (!searchTerm) return accounts;
    return accounts.filter(account => {
      const displayName = getDisplayName(account).toLowerCase();
      return displayName.includes(searchTerm.toLowerCase());
    });
  }, [accounts, searchTerm]);

  const budgetedAccounts = useMemo(() =>
    filteredAccounts.filter(a => a.id && budgetedIds.has(a.id)),
    [filteredAccounts, budgetedIds]
  );

  const unbudgetedAccounts = useMemo(() =>
    filteredAccounts.filter(a => !a.id || !budgetedIds.has(a.id)),
    [filteredAccounts, budgetedIds]
  );

  const budgetedHierarchy = useMemo(() => buildHierarchy(budgetedAccounts), [budgetedAccounts]);
  const unbudgetedHierarchy = useMemo(() => buildHierarchy(unbudgetedAccounts), [unbudgetedAccounts]);

  const selectedAccount = accounts.find(a => a.id === currentDisplayValue);

  let displayValue;
  if (isMatchedTransfer && matchedAccountName) {
    displayValue = matchedAccountName;
  } else if (value === 'transfer') {
    displayValue = 'Bank Transfer';
  } else if (value === 'credit_card_payment') {
    displayValue = 'Credit Card Payment';
  } else if (selectedAccount) {
    displayValue = getDisplayName(selectedAccount);
  } else {
    displayValue = placeholder;
  }

  const handleSelect = async (val) => {
    if (val === '__add_new__' && onAddNew) {
      setWizardInitialName(searchTerm);
      setShowAddWizard(true);
      setIsOpen(false);
      return;
    }
    if (val === '__unmatch__') {
      onUnmatchTransfer?.();
      setIsOpen(false);
      return;
    }
    if (val.startsWith('__change_account__:')) {
      const accountId = val.replace('__change_account__:', '');
      onValueChange?.(accountId);
      setIsOpen(false);
      return;
    }

    const account = accounts.find(a => a.id === val);
    if (account && account._isLibraryOnly && activeProfile) {
      setActivatingId(val);
      try {
        const newId = await activateTemplateAccount(activeProfile.id, account.account_number, {
          templateId: account._templateId,
          displayName: account.display_name,
          icon: account.icon,
          color: account.color,
        });
        queryClient.invalidateQueries({ queryKey: ['category-accounts'] });
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
        queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
        onValueChange?.(newId);
      } catch (err) {
        toast.error('Failed to activate category. Please try again.');
      } finally {
        setActivatingId(null);
        setIsOpen(false);
      }
      return;
    }

    onValueChange?.(val);
  };

  const renderHierarchy = (hierarchy, sectionLabel) => {
    if (hierarchy.length === 0) return null;

    return (
      <>
        {sectionLabel && (
          <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
            {sectionLabel}
          </div>
        )}
        {hierarchy.filter(acc => acc.id !== effectiveAiSuggestion).map((parent) => {
          const parentDisplayName = getDisplayName(parent);
          const hasChildren = parent.children && parent.children.length > 0;
          const ParentIcon = getIconComponent(parent.icon);
          return (
            <React.Fragment key={parent.id || `${parent.account_number}-${parent.sub_account_order}`}>
              {hasChildren ? (
                <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide bg-slate-50/50 flex items-center gap-1.5">
                  <ParentIcon className="w-3 h-3 flex-shrink-0" style={{ color: parent.color }} />
                  {parentDisplayName}
                </div>
              ) : (
                <ClickThroughSelectItem
                  value={parent.id}
                  data-display={parentDisplayName}
                  className="flex items-center gap-2 whitespace-nowrap"
                  disabled={activatingId === parent.id}
                >
                  <ParentIcon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: parent.color }} />
                  <span className="truncate flex-1">{parentDisplayName}</span>
                  {parent._isLibraryOnly && (
                    <span className="text-[10px] text-slate-400 italic">activate</span>
                  )}
                </ClickThroughSelectItem>
              )}
              {hasChildren && parent.children.filter(child => child.id !== effectiveAiSuggestion).map((child) => {
                const childDisplayName = getDisplayName(child);
                const ChildIcon = getIconComponent(child.icon);
                return (
                  <ClickThroughSelectItem
                    key={child.id}
                    value={child.id}
                    data-display={childDisplayName}
                    className="flex items-center gap-2 whitespace-nowrap pl-6"
                    disabled={activatingId === child.id}
                  >
                    <ChildIcon
                      className="w-3.5 h-3.5 flex-shrink-0"
                      style={{ color: child.color }}
                    />
                    <span className="truncate flex-1">{childDisplayName}</span>
                    {child._isLibraryOnly && (
                      <span className="text-[10px] text-slate-400 italic">activate</span>
                    )}
                  </ClickThroughSelectItem>
                );
              })}
            </React.Fragment>
          );
        })}
      </>
    );
  };

  return (
    <>
      <ClickThroughSelect
        value={currentDisplayValue || ''}
        onValueChange={handleSelect}
        onOpenChange={handleOpenChange}
        onSearchTermChange={setSearchTerm}
        placeholder={placeholder}
        triggerClassName={`${triggerClassName} ${disabled || (isTransactionTransfer && !isMatchedTransfer) ? 'opacity-50 pointer-events-none' : ''}`}
        enableSearch={!isMatchedTransfer}
        disabled={disabled || (isTransactionTransfer && !isMatchedTransfer)}
        displayValue={displayValue}
      >
      {isMatchedTransfer ? (
        <>
          <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
            Transfer Options
          </div>
          <ClickThroughSelectItem
            value="__unmatch__"
            className="text-red-600 font-medium whitespace-nowrap flex items-center gap-2"
            isAction
          >
            <Link2Off className="w-3.5 h-3.5" />
            Unmatch Transfer
          </ClickThroughSelectItem>
          {matchedAccounts.length > 0 && (
            <>
              <ClickThroughSelectSeparator />
              <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
                Change To Account
              </div>
              {matchedAccounts.map((account) => (
                <ClickThroughSelectItem
                  key={account.id}
                  value={`__change_account__:${account.id}`}
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="truncate">{account.name}</span>
                </ClickThroughSelectItem>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          {!matchMode && onAddNew && (
            <>
              <ClickThroughSelectItem value="__add_new__" className="text-blue-600 font-medium whitespace-nowrap" isAction>
                + Add new{searchTerm ? `: "${searchTerm}"` : ''}
              </ClickThroughSelectItem>
            </>
          )}

          {!matchMode && suggestedAccount && (
            <>
              <ClickThroughSelectItem
                key={`suggested-${suggestedAccount.id}`}
                value={suggestedAccount.id}
                isRecommended={true}
                data-display={getDisplayName(suggestedAccount)}
                className="flex items-center justify-between whitespace-nowrap"
              >
                <span className="truncate">
                  {getDisplayName(suggestedAccount)}
                </span>
                <Sparkles className="w-3 h-3 text-blue-500 ml-2 flex-shrink-0" />
              </ClickThroughSelectItem>
            </>
          )}

          {renderHierarchy(budgetedHierarchy, 'Budgeted')}

          {budgetedHierarchy.length > 0 && unbudgetedHierarchy.length > 0 && (
            <ClickThroughSelectSeparator />
          )}

          {renderHierarchy(unbudgetedHierarchy, 'All Categories')}

          <ClickThroughSelectSeparator />
          <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
            Transfer
          </div>
          <ClickThroughSelectItem
            value="transfer"
            data-display="Bank Transfer"
            className="flex items-center gap-2 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="truncate flex-1">Bank Transfer</span>
          </ClickThroughSelectItem>
          <ClickThroughSelectItem
            value="credit_card_payment"
            data-display="Credit Card Payment"
            className="flex items-center gap-2 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="truncate flex-1">Credit Card Payment</span>
          </ClickThroughSelectItem>
        </>
      )}
    </ClickThroughSelect>

    <QuickAddCategorySheet
      open={showAddWizard}
      onOpenChange={(open) => {
        setShowAddWizard(open);
        if (!open) {
          setWizardInitialName('');
        }
      }}
      initialClass={transactionType}
      initialName={wizardInitialName}
      onCategoryCreated={(result) => {
        setWizardInitialName('');

        if (result?.account && onValueChange) {
          onValueChange(result.account.id);
        }
      }}
    />
    </>
  );
}

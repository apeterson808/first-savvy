import React, { useState, useMemo } from 'react';
import { useProfile } from '@/contexts/ProfileContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClickThroughSelect, ClickThroughSelectItem, ClickThroughSelectSeparator } from '@/components/ui/ClickThroughSelect';
import { Sparkles, Link2Off, ArrowLeftRight, HandCoins } from 'lucide-react';

function DeductiblePctLabel({ account }) {
  const pct = account.deductible_pct;
  if (pct == null || pct === 100) return null;
  const label = pct === 0 ? 'Not deductible' : `${pct}% deductible`;
  return (
    <span className="flex-shrink-0 inline-flex items-center px-1 py-0.5 rounded text-[9px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
      {label}
    </span>
  );
}
import { getCategoryAccounts, getBudgetedAccountIds, getDisplayName } from '@/api/chartOfAccounts';
import { getIconComponent } from '@/components/utils/iconMapper';
import AccountCreationDialog from '@/components/banking/AccountCreationDialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export default function CategoryDropdown({
  value,
  onValueChange,
  transactionType = 'expense',
  aiSuggestionId,
  aiSuggestion,
  aiSuggestionIds,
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

  const { data: accounts = [] } = useQuery({
    queryKey: ['category-accounts', 'all', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile) return [];
      return await getCategoryAccounts(activeProfile.id, 'all');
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

  let currentDisplayValue = value;

  if (isTransactionTransfer && value === 'transfer') {
    const targetTransferAccount = transactionAmount > 0
      ? accounts.find(a => a.account_detail === 'Transfer Income')
      : accounts.find(a => a.account_detail === 'Transfer Expense');
    if (targetTransferAccount) {
      currentDisplayValue = targetTransferAccount.id;
    }
  }

  const singleSuggestionId = aiSuggestion || aiSuggestionId;
  const allSuggestionIds = useMemo(() => {
    if (aiSuggestionIds && aiSuggestionIds.length > 0) return aiSuggestionIds;
    if (singleSuggestionId) return [singleSuggestionId];
    return [];
  }, [aiSuggestionIds, singleSuggestionId]);

  const suggestedAccounts = useMemo(() =>
    allSuggestionIds
      .map(id => accounts.find(a => a.id === id))
      .filter(Boolean),
    [allSuggestionIds, accounts]
  );

  const topSuggestion = suggestedAccounts.length > 0 ? suggestedAccounts[0] : null;

  const handleOpenChange = (open) => {
    setIsOpen(open);
    if (!open) {
      setSearchTerm('');
    }
  };

  const filteredAccounts = useMemo(() => {
    if (!searchTerm) return accounts;
    return accounts.filter(account => {
      const displayName = getDisplayName(account).toLowerCase();
      return displayName.includes(searchTerm.toLowerCase());
    });
  }, [accounts, searchTerm]);

  const budgetedAccounts = useMemo(() =>
    filteredAccounts.filter(a => a.id && budgetedIds.has(a.id) && (a.is_active !== false || a._isLibraryOnly))
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [filteredAccounts, budgetedIds]
  );

  const profileUnbudgetedAccounts = useMemo(() =>
    filteredAccounts.filter(a => !a._isLibraryOnly && !budgetedIds.has(a.id) && a.is_active !== false)
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [filteredAccounts, budgetedIds]
  );

  const libraryAccounts = useMemo(() =>
    filteredAccounts.filter(a => a._isLibraryOnly)
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [filteredAccounts]
  );

  const LIBRARY_SECTION_ORDER = ['asset', 'liability', 'equity', 'income', 'expense'];
  const LIBRARY_SECTION_LABELS = {
    asset: 'Assets',
    liability: 'Liabilities',
    equity: 'Equity',
    income: 'Income',
    expense: 'Expenses',
  };

  const libraryAccountsBySection = useMemo(() => {
    const grouped = {};
    for (const sec of LIBRARY_SECTION_ORDER) {
      grouped[sec] = libraryAccounts.filter(a => (a.class || a.section) === sec);
    }
    return grouped;
  }, [libraryAccounts]);

  const selectedAccount = accounts.find(a => a.id === currentDisplayValue);

  const hasActualCategory = !!(value && value !== 'transfer' && value !== 'credit_card_payment' && value !== 'money_owed' && selectedAccount);

  let displayValue;
  if (isMatchedTransfer && matchedAccountName) {
    displayValue = matchedAccountName;
  } else if (value === 'transfer') {
    displayValue = 'Bank Transfer';
  } else if (value === 'credit_card_payment') {
    displayValue = 'Credit Card Payment';
  } else if (value === 'money_owed') {
    displayValue = 'Money Owed';
  } else if (selectedAccount) {
    displayValue = getDisplayName(selectedAccount);
  } else if (!hasActualCategory && topSuggestion) {
    displayValue = getDisplayName(topSuggestion);
  } else {
    displayValue = placeholder;
  }

  const handleSelect = async (val) => {
    if (!val) return;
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

    if (val === 'money_owed') {
      const arAccount = accounts.find(a =>
        a.account_number === 1850 && (a.sub_account_order || 1) === 2
      );
      if (arAccount) {
        onValueChange?.(arAccount._isLibraryOnly ? arAccount.id : arAccount.id);
      } else {
        onValueChange?.('library-1850-2');
      }
      setIsOpen(false);
      return;
    }

    if (val.startsWith('library-')) {
      onValueChange?.(val);
      setIsOpen(false);
      return;
    }

    onValueChange?.(val);
  };

  const renderFlatList = (accountList, sectionLabel) => {
    if (accountList.length === 0) return null;
    const suggestionIdSet = new Set(allSuggestionIds);

    return (
      <>
        {sectionLabel && (
          <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
            {sectionLabel}
          </div>
        )}
        {accountList.filter(acc => !suggestionIdSet.has(acc.id)).map((account) => {
          const displayName = getDisplayName(account);
          const Icon = getIconComponent(account.icon);
          const isLibraryOnly = !!account._isLibraryOnly;
          return (
            <ClickThroughSelectItem
              key={account.id || `${account.account_number}-${account.sub_account_order}`}
              value={account.id}
              data-display={displayName}
              className="flex items-center gap-2 whitespace-nowrap"
            >
              <Icon
                className={`w-3.5 h-3.5 flex-shrink-0 ${isLibraryOnly ? 'text-slate-400' : ''}`}
                style={{ color: isLibraryOnly ? undefined : account.color }}
              />
              <span className={`truncate flex-1 ${isLibraryOnly ? 'text-slate-500' : ''}`}>{displayName}</span>
              {isLibraryOnly && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="flex-shrink-0 inline-flex items-center px-1 py-0.5 rounded text-[9px] font-semibold bg-blue-50 text-blue-600 border border-blue-200">
                        New
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-[220px] text-xs">
                      This category will be automatically added to your profile when you approve this transaction.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <DeductiblePctLabel account={account} />
            </ClickThroughSelectItem>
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
      triggerClassName={`${triggerClassName} ${disabled || (isTransactionTransfer && !isMatchedTransfer) ? 'pointer-events-none' : ''}`}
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

          {!matchMode && suggestedAccounts.length > 0 && (
            <>
              <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
                Suggested
              </div>
              {suggestedAccounts.map((account) => {
                const displayName = getDisplayName(account);
                const Icon = getIconComponent(account.icon);
                const isLibraryOnly = !!account._isLibraryOnly;
                return (
                  <ClickThroughSelectItem
                    key={`suggested-${account.id}`}
                    value={account.id}
                    isRecommended={true}
                    data-display={displayName}
                    className="flex items-center justify-between whitespace-nowrap"
                  >
                    <span className="truncate flex items-center gap-2">
                      <Icon
                        className={`w-3.5 h-3.5 flex-shrink-0 ${isLibraryOnly ? 'text-slate-400' : ''}`}
                        style={{ color: isLibraryOnly ? undefined : account.color }}
                      />
                      <span className={isLibraryOnly ? 'text-slate-500' : ''}>{displayName}</span>
                      {isLibraryOnly && (
                        <span className="flex-shrink-0 inline-flex items-center px-1 py-0.5 rounded text-[9px] font-semibold bg-blue-50 text-blue-600 border border-blue-200">
                          New
                        </span>
                      )}
                      <DeductiblePctLabel account={account} />
                    </span>
                    <Sparkles className="w-3 h-3 text-blue-500 ml-2 flex-shrink-0" />
                  </ClickThroughSelectItem>
                );
              })}
              <ClickThroughSelectSeparator />
            </>
          )}

          {renderFlatList(budgetedAccounts, 'Budgeted')}

          {(budgetedAccounts.length > 0 && profileUnbudgetedAccounts.length > 0) && (
            <ClickThroughSelectSeparator />
          )}

          {renderFlatList(profileUnbudgetedAccounts, 'Not Budgeted')}

          {(budgetedAccounts.length > 0 || profileUnbudgetedAccounts.length > 0) && libraryAccounts.length > 0 && (
            <ClickThroughSelectSeparator />
          )}

          {libraryAccounts.length > 0 && (
            <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
              From Account Library
            </div>
          )}
          {LIBRARY_SECTION_ORDER.map(sec => {
            const sectionAccounts = libraryAccountsBySection[sec] || [];
            if (sectionAccounts.length === 0) return null;
            return (
              <React.Fragment key={sec}>
                <div className="px-2 pl-4 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400 bg-gray-50">
                  {LIBRARY_SECTION_LABELS[sec]}
                </div>
                {renderFlatList(sectionAccounts, null)}
              </React.Fragment>
            );
          })}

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
          <ClickThroughSelectItem
            value="money_owed"
            data-display="Money Owed"
            className="flex items-center gap-2 whitespace-nowrap"
          >
            <HandCoins className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="truncate flex-1">Money Owed</span>
          </ClickThroughSelectItem>
        </>
      )}
    </ClickThroughSelect>

    <AccountCreationDialog
      open={showAddWizard}
      simpleMode
      onOpenChange={(open) => {
        setShowAddWizard(open);
        if (!open) {
          setWizardInitialName('');
        }
      }}
      prefillData={wizardInitialName ? { section: transactionType, displayName: wizardInitialName } : { section: transactionType }}
      onAccountCreated={(result) => {
        setWizardInitialName('');
        queryClient.invalidateQueries({ queryKey: ['category-accounts'] });

        if (result?.id && onValueChange) {
          onValueChange(result.id);
        }
      }}
    />
    </>
  );
}

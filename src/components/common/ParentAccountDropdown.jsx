import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { ClickThroughSelect, ClickThroughSelectItem, ClickThroughSelectSeparator } from '@/components/ui/ClickThroughSelect';
import { getCategoryAccounts, getBudgetedAccountIds, getDisplayName, getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { getIconComponent } from '@/components/utils/iconMapper';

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

/**
 * Reusable parent-account dropdown for the "Make this a subaccount" flow.
 *
 * Props:
 *  - accountClass: 'income' | 'expense' | 'asset' | 'liability' | 'equity' | null
 *  - value: current parentAccountId (string uuid or 'library-...' or null)
 *  - onChange: (val) => void
 *  - excludeId: id to exclude (e.g. the account being edited)
 *  - triggerClassName: passed through to ClickThroughSelect
 *  - enabled: whether the query should fetch (default true)
 */
export default function ParentAccountDropdown({
  accountClass,
  value,
  onChange,
  excludeId = null,
  triggerClassName = 'h-9 text-sm',
  enabled = true,
}) {
  const { activeProfile } = useProfile();
  const [searchTerm, setSearchTerm] = useState('');

  const isCategoryClass = accountClass === 'income' || accountClass === 'expense';

  const { data: categoryAccounts = [] } = useQuery({
    queryKey: ['category-accounts', accountClass, activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id || !isCategoryClass) return [];
      return await getCategoryAccounts(activeProfile.id, accountClass);
    },
    enabled: !!activeProfile?.id && enabled && isCategoryClass,
    staleTime: 30000,
  });

  const { data: otherAccounts = [] } = useQuery({
    queryKey: ['parent-accounts-other', accountClass, activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id || isCategoryClass) return [];
      return await getUserChartOfAccounts(activeProfile.id, { class: accountClass });
    },
    enabled: !!activeProfile?.id && enabled && !isCategoryClass,
    staleTime: 30000,
  });

  const { data: budgetedIds = new Set() } = useQuery({
    queryKey: ['budgeted-account-ids', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return new Set();
      return await getBudgetedAccountIds(activeProfile.id);
    },
    enabled: !!activeProfile?.id && enabled,
    staleTime: 30000,
  });

  const accounts = isCategoryClass ? categoryAccounts : otherAccounts;

  const parentAccounts = useMemo(() => {
    let list = accounts.filter((acc) => !acc.parent_account_id && !acc.parent_id);
    if (excludeId) list = list.filter((acc) => acc.id !== excludeId);
    if (!searchTerm) return list;
    const term = searchTerm.toLowerCase();
    return list.filter((acc) => getDisplayName(acc).toLowerCase().includes(term));
  }, [accounts, excludeId, searchTerm]);

  const budgetedAccounts = useMemo(() =>
    parentAccounts
      .filter((account) => account.id && budgetedIds.has(account.id) && (account.is_active !== false || account._isLibraryOnly))
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [parentAccounts, budgetedIds]
  );

  const profileUnbudgetedAccounts = useMemo(() =>
    parentAccounts
      .filter((account) => !account._isLibraryOnly && !budgetedIds.has(account.id) && account.is_active !== false)
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [parentAccounts, budgetedIds]
  );

  const libraryAccounts = useMemo(() =>
    parentAccounts
      .filter((account) => account._isLibraryOnly)
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b))),
    [parentAccounts]
  );

  const renderAccounts = (accountList, sectionLabel) => {
    if (accountList.length === 0) return null;

    return (
      <React.Fragment key={sectionLabel}>
        <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
          {sectionLabel}
        </div>
        {accountList.map((account) => {
          const Icon = getIconComponent(account.icon);
          const isLibraryOnly = !!account._isLibraryOnly;
          return (
            <ClickThroughSelectItem
              key={account.id || `${account.account_number}-${account.sub_account_order}`}
              value={account.id}
              data-display={getDisplayName(account)}
              className="flex items-center gap-2 whitespace-nowrap"
            >
              {Icon && (
                <Icon
                  className={`w-3.5 h-3.5 flex-shrink-0 ${isLibraryOnly ? 'text-slate-400' : ''}`}
                  style={{ color: isLibraryOnly ? undefined : account.color }}
                />
              )}
              <span className={`truncate flex-1 ${isLibraryOnly ? 'text-slate-500' : ''}`}>
                {getDisplayName(account)}
              </span>
              {isLibraryOnly && (
                <span className="flex-shrink-0 inline-flex items-center px-1 py-0.5 rounded text-[9px] font-semibold bg-blue-50 text-blue-600 border border-blue-200">
                  New
                </span>
              )}
              <DeductiblePctLabel account={account} />
            </ClickThroughSelectItem>
          );
        })}
      </React.Fragment>
    );
  };

  return (
    <ClickThroughSelect
      value={value || ''}
      onValueChange={(val) => onChange(val || null)}
      onSearchTermChange={setSearchTerm}
      placeholder="Select parent account"
      triggerClassName={triggerClassName}
      enableSearch
    >
      {renderAccounts(budgetedAccounts, 'Budgeted')}

      {budgetedAccounts.length > 0 && profileUnbudgetedAccounts.length > 0 && (
        <ClickThroughSelectSeparator />
      )}

      {renderAccounts(profileUnbudgetedAccounts, 'Not Budgeted')}

      {(budgetedAccounts.length > 0 || profileUnbudgetedAccounts.length > 0) && libraryAccounts.length > 0 && (
        <ClickThroughSelectSeparator />
      )}

      {renderAccounts(libraryAccounts, 'From Account Library')}
    </ClickThroughSelect>
  );
}

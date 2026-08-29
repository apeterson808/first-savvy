import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import { getCategoryAccounts, getDisplayName, getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { getIconComponent } from '@/components/utils/iconMapper';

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

  const accounts = isCategoryClass ? categoryAccounts : otherAccounts;

  const parentAccounts = useMemo(() => {
    let list = accounts.filter((acc) => !acc.parent_account_id);
    if (excludeId) list = list.filter((acc) => acc.id !== excludeId);
    return list.sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
  }, [accounts, excludeId]);

  const filtered = useMemo(() => {
    if (!searchTerm) return parentAccounts;
    const term = searchTerm.toLowerCase();
    return parentAccounts.filter((acc) => getDisplayName(acc).toLowerCase().includes(term));
  }, [parentAccounts, searchTerm]);

  return (
    <ClickThroughSelect
      value={value || ''}
      onValueChange={(val) => onChange(val || null)}
      onSearchTermChange={setSearchTerm}
      placeholder="Select parent account"
      triggerClassName={triggerClassName}
      enableSearch
    >
      {filtered.map((cat) => {
        const Icon = getIconComponent(cat.icon);
        const name = getDisplayName(cat);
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
  );
}

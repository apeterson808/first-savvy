import React, { useMemo, useState } from 'react';
import { Pencil, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';

const BANK_ACCOUNT_DETAILS = new Set([
  'checking_account',
  'savings_account',
  'Checking',
  'Savings',
  'money_market',
  'certificate_of_deposit',
]);

function getAccountBalance(account, transactions) {
  const storedBalance = account.bank_balance ?? account.balance ?? account.current_balance ?? account.savvy_balance;
  if (storedBalance !== null && storedBalance !== undefined && Number.isFinite(Number(storedBalance))) {
    return Number(storedBalance);
  }

  return transactions
    .filter(transaction => transaction.status === 'posted' && transaction.bank_account_id === account.id)
    .reduce((total, transaction) => total + Number(transaction.amount || 0), 0);
}

function getSyncAge(lastSyncedAt) {
  if (!lastSyncedAt) return 'Not synced';

  const elapsedMs = Math.max(0, Date.now() - new Date(lastSyncedAt).getTime());
  const minutes = Math.floor(elapsedMs / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;

  const months = Math.floor(days / 30);
  return `${Math.max(1, months)}mo`;
}

function isBankAccount(account) {
  const accountType = String(account.account_type || '').toLowerCase();
  return (
    (account.class === 'asset' && BANK_ACCOUNT_DETAILS.has(account.account_detail)) ||
    (account.class === 'liability' && (accountType === 'credit_card' || accountType === 'credit card'))
  );
}

export default function TransactionAccountCards({
  accounts,
  pendingTransactions,
  transactions,
  selectedAccount,
  onSelect,
  onEdit,
  onSyncAll,
  accountOrder,
  onReorder,
}) {
  const [draggedAccountId, setDraggedAccountId] = useState(null);
  const pendingCounts = useMemo(() => {
    return pendingTransactions.reduce((counts, transaction) => {
      counts[transaction.bank_account_id] = (counts[transaction.bank_account_id] || 0) + 1;
      return counts;
    }, {});
  }, [pendingTransactions]);

  const visibleAccounts = useMemo(() => {
    const bankAccounts = accounts.filter(isBankAccount);
    const orderIndex = new Map(accountOrder.map((id, index) => [id, index]));
    return [...bankAccounts].sort((left, right) => {
      const leftIndex = orderIndex.get(left.id);
      const rightIndex = orderIndex.get(right.id);
      if (leftIndex === undefined && rightIndex === undefined) return 0;
      if (leftIndex === undefined) return 1;
      if (rightIndex === undefined) return -1;
      return leftIndex - rightIndex;
    });
  }, [accounts, accountOrder]);

  const handleDrop = (targetAccountId) => {
    if (!draggedAccountId || draggedAccountId === targetAccountId) return;

    const currentOrder = visibleAccounts.map(account => account.id);
    const fromIndex = currentOrder.indexOf(draggedAccountId);
    const toIndex = currentOrder.indexOf(targetAccountId);
    if (fromIndex < 0 || toIndex < 0) return;

    currentOrder.splice(fromIndex, 1);
    currentOrder.splice(toIndex, 0, draggedAccountId);
    onReorder(currentOrder);
    setDraggedAccountId(null);
  };

  if (visibleAccounts.length === 0) return null;

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-3 min-w-max">
        {visibleAccounts.map((account) => {
          const isSelected = selectedAccount === account.id;
          const pendingCount = pendingCounts[account.id] || 0;
          const displayName = getAccountDisplayName(account);
          const lastFour = account.account_number_last4 || account.last4;

          return (
            <Card
              key={account.id}
              draggable
              onDragStart={() => setDraggedAccountId(account.id)}
              onDragEnd={() => setDraggedAccountId(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => handleDrop(account.id)}
              onClick={() => onSelect(account.id)}
              className={`relative w-[248px] h-[108px] shrink-0 cursor-pointer select-none transition-all ${
                isSelected
                  ? 'border-emerald-600 ring-1 ring-emerald-600 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              } ${draggedAccountId === account.id ? 'opacity-60' : ''}`}
              aria-pressed={isSelected}
            >
              <div className="flex h-full flex-col justify-between p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {displayName}{lastFour ? ` (...${lastFour})` : ''}
                    </p>
                  </div>
                  {isSelected && (
                    <button
                      type="button"
                      aria-label={`Edit ${displayName}`}
                      title="Edit account"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(account);
                      }}
                      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">Savvy Balance</span>
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        {pendingCount} pending
                      </span>
                    </div>
                    <p className="text-base font-semibold leading-5 text-slate-900">
                      {formatCurrency(getAccountBalance(account, transactions))}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-[10px] text-slate-400">{getSyncAge(account.last_synced_at || account.updated_at || account.created_at)}</span>
                    <button
                      type="button"
                      aria-label={`Sync ${displayName}`}
                      title="Sync all accounts"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSyncAll();
                      }}
                      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

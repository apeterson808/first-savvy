import React, { useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { RefreshCw, Check, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';
import { toast } from 'sonner';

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
    .filter(t => t.status === 'posted' && t.bank_account_id === account.id)
    .reduce((total, t) => total + Number(t.amount || 0), 0);
}

function getSyncAge(lastSyncedAt) {
  if (!lastSyncedAt) return 'Not synced';
  const elapsedMs = Math.max(0, Date.now() - new Date(lastSyncedAt).getTime());
  const minutes = Math.floor(elapsedMs / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return `${Math.max(1, Math.floor(days / 30))}mo ago`;
}

function isBankAccount(account) {
  const accountType = String(account.account_type || '').toLowerCase();
  return (
    (account.class === 'asset' && BANK_ACCOUNT_DETAILS.has(account.account_detail)) ||
    (account.class === 'liability' && (accountType === 'credit_card' || accountType === 'credit card'))
  );
}

function AccountCard({ account, isSelected, pendingCount, transactions, onSelect, onSyncAll, onRenameSaved, draggedAccountId, onDragStart, onDragEnd, onDragOver, onDrop }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const inputRef = useRef(null);

  const displayName = getAccountDisplayName(account);
  const lastFour = account.account_number_last4 || account.last4;

  const renameMutation = useMutation({
    mutationFn: async (name) => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Name is required');
      return firstsavvy.entities.ChartAccount.update(account.id, { display_name: trimmed });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account', account.id] });
      toast.success('Account renamed');
      setIsEditing(false);
      onRenameSaved?.();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to rename account');
    },
  });

  const startEdit = (event) => {
    event.stopPropagation();
    setEditName(displayName);
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const commitEdit = () => {
    if (editName.trim() && editName.trim() !== displayName) {
      renameMutation.mutate(editName);
    } else {
      setIsEditing(false);
    }
  };

  const cancelEdit = (event) => {
    event?.stopPropagation();
    setIsEditing(false);
  };

  const handleOpenDetails = (event) => {
    event.stopPropagation();
    navigate(`/Banking/account/${account.id}?from=${encodeURIComponent('?tab=transactions')}`);
  };

  return (
    <Card
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={() => !isEditing && onSelect(account.id)}
      className={`relative w-[230px] shrink-0 select-none transition-all mt-1 ml-1 ${
        isEditing ? 'cursor-default' : 'cursor-pointer'
      } ${
        isSelected
          ? 'border-emerald-600 ring-1 ring-emerald-600 shadow-sm'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
      } ${draggedAccountId === account.id ? 'opacity-60' : ''}`}
      aria-pressed={isSelected}
    >
      {/* Pending count badge — top right */}
      {pendingCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-slate-500 text-[10px] font-semibold text-white shadow-sm">
          {pendingCount > 99 ? '99+' : pendingCount}
        </span>
      )}

      <div className="flex h-full flex-col gap-2 p-3">
        {/* Top row: edit pencil (left) + name (flex) */}
        <div className="flex items-center gap-1.5 min-w-0">
          {isSelected && !isEditing && (
            <button
              type="button"
              aria-label="Rename account"
              title="Rename account"
              onClick={startEdit}
              className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              {/* pencil svg inline to avoid lucide import weight */}
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
          )}

          {isEditing ? (
            <div className="flex flex-1 items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
              <Input
                ref={inputRef}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') cancelEdit();
                }}
                className="h-6 flex-1 min-w-0 border-slate-300 px-1.5 text-xs"
              />
              <button
                type="button"
                onClick={commitEdit}
                disabled={renameMutation.isPending}
                className="shrink-0 rounded p-0.5 text-emerald-600 transition-colors hover:bg-emerald-50"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <p className="flex-1 truncate text-sm font-medium text-slate-700 min-w-0">
              {displayName}{lastFour ? ` (…${lastFour})` : ''}
            </p>
          )}
        </div>

        {/* Bottom row: balance left, sync + details right */}
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] text-slate-500">Savvy Balance</p>
            <p className="text-base font-semibold leading-5 text-slate-900">
              {formatCurrency(getAccountBalance(account, transactions))}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-slate-400">
                {getSyncAge(account.last_synced_at || account.updated_at || account.created_at)}
              </span>
              <button
                type="button"
                aria-label="Sync accounts"
                title="Sync all accounts"
                onClick={(e) => { e.stopPropagation(); onSyncAll(); }}
                className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleOpenDetails}
              className="text-[10px] font-medium text-slate-400 transition-colors hover:text-blue-600 underline-offset-2 hover:underline"
            >
              Details
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function TransactionAccountCards({
  accounts,
  pendingTransactions,
  transactions,
  selectedAccount,
  onSelect,
  onSyncAll,
  accountOrder,
  onReorder,
}) {
  const [draggedAccountId, setDraggedAccountId] = useState(null);
  const queryClient = useQueryClient();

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
    const currentOrder = visibleAccounts.map(a => a.id);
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
    <div className="overflow-x-auto pb-4 pl-1 pt-1">
      <div className="flex gap-4 min-w-max">
        {visibleAccounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            isSelected={selectedAccount === account.id}
            pendingCount={pendingCounts[account.id] || 0}
            transactions={transactions}
            onSelect={onSelect}
            onSyncAll={onSyncAll}
            onRenameSaved={() => {
              queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
            }}
            draggedAccountId={draggedAccountId}
            onDragStart={() => setDraggedAccountId(account.id)}
            onDragEnd={() => setDraggedAccountId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(account.id)}
          />
        ))}
      </div>
    </div>
  );
}

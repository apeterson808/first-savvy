import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { RefreshCw, Check, ChevronDown, Plus, Pencil } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';
import { toast } from 'sonner';

const ALL_ID = 'all';

function getAccountBalance(account, transactions) {
  const stored = account.bank_balance ?? account.balance ?? account.current_balance ?? account.savvy_balance;
  if (stored !== null && stored !== undefined && Number.isFinite(Number(stored))) {
    return Number(stored);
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

function PendingBadge({ count, variant = 'slate' }) {
  if (count === 0) {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <Check className="h-3 w-3" />
      </span>
    );
  }
  const colorClasses = {
    slate: 'bg-slate-500 text-white',
    red: 'bg-red-500 text-white',
    white: 'bg-white text-slate-700',
  };
  return (
    <span className={`flex h-5 min-w-5 px-1 items-center justify-center rounded-full text-[10px] font-semibold shadow-sm ${colorClasses[variant]}`}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

export default function AccountWallet({
  accounts,
  pendingTransactions,
  transactions,
  activeId,
  onChange,
  onSyncAll,
  onLinkAccount,
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [editName, setEditName] = useState('');
  const triggerRef = useRef(null);
  const overlayRef = useRef(null);

  const pendingCounts = useMemo(() => {
    const counts = {};
    pendingTransactions.forEach(t => {
      counts[t.bank_account_id] = (counts[t.bank_account_id] || 0) + 1;
    });
    return counts;
  }, [pendingTransactions]);

  const totalPending = useMemo(
    () => accounts.reduce((sum, a) => sum + (pendingCounts[a.id] || 0), 0),
    [accounts, pendingCounts]
  );

  const netBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + getAccountBalance(a, transactions), 0),
    [accounts, transactions]
  );

  const activeAccount = activeId === ALL_ID ? null : accounts.find(a => a.id === activeId);
  const activeName = activeAccount ? getAccountDisplayName(activeAccount) : 'All Accounts';
  const activePending = activeAccount ? (pendingCounts[activeAccount.id] || 0) : totalPending;

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Close on click-away
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target) &&
          triggerRef.current && !triggerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const renameMutation = useMutation({
    mutationFn: async ({ id, name }) => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Account name is required');
      return firstsavvy.entities.ChartAccount.update(id, { display_name: trimmed });
    },
    onSuccess: (_data, { id, name }) => {
      queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      setRenamingId(null);
      toast.success('Account name updated');
    },
    onError: (error) => {
      toast.error(error.message || 'Unable to update account name');
    },
  });

  const saveRename = (id) => {
    const trimmed = editName.trim();
    const account = accounts.find(a => a.id === id);
    if (!trimmed || trimmed === getAccountDisplayName(account) || renameMutation.isPending) {
      setRenamingId(null);
      return;
    }
    renameMutation.mutate({ id, name: trimmed });
  };

  const handleSelect = (id) => {
    onChange(id);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleOpenDetails = (account) => {
    setIsOpen(false);
    navigate(`/Banking/account/${account.id}?from=${encodeURIComponent('?tab=transactions')}`);
  };

  const isAllActive = activeId === ALL_ID;

  return (
    <div className="relative shrink-0">
      {/* Trigger */}
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls="account-wallet-overlay"
        aria-label={`${activeName}, ${activePending} pending. ${isOpen ? 'Close' : 'Open'} wallet`}
        onClick={() => setIsOpen(prev => !prev)}
        className={`flex h-9 w-[244px] items-center justify-between rounded-lg border px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 ${
          isAllActive
            ? 'border-transparent bg-[#2B4466] text-white hover:bg-[#2B4466]/90'
            : 'border-emerald-600 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <span className="truncate">{activeName}</span>
        <div className="flex items-center gap-1.5 pl-2">
          {isAllActive ? (
            <PendingBadge count={activePending} variant="white" />
          ) : (
            <PendingBadge count={activePending} variant={activePending > 0 ? 'red' : 'slate'} />
          )}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          ref={overlayRef}
          id="account-wallet-overlay"
          className="absolute left-0 top-11 z-50 w-[244px] rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          {/* All Accounts card */}
          <WalletCard
            id={ALL_ID}
            name="All Accounts"
            balanceLabel="Net balance"
            balance={netBalance}
            pendingCount={totalPending}
            isActive={isAllActive}
            isNavy
            onSelect={handleSelect}
          />

          {/* Individual accounts */}
          {accounts.map((account) => {
            const isActive = activeId === account.id;
            const isRenaming = renamingId === account.id;
            return (
              <WalletCard
                key={account.id}
                id={account.id}
                name={getAccountDisplayName(account)}
                lastFour={account.account_number_last4 || account.last4}
                balanceLabel="Savvy Balance"
                balance={getAccountBalance(account, transactions)}
                pendingCount={pendingCounts[account.id] || 0}
                syncAge={getSyncAge(account.last_synced_at || account.updated_at || account.created_at)}
                isActive={isActive}
                isRenaming={isRenaming}
                editName={editName}
                onEditNameChange={setEditName}
                onSaveRename={() => saveRename(account.id)}
                onCancelRename={() => setRenamingId(null)}
                onSelect={handleSelect}
                onSyncAll={onSyncAll}
                onOpenDetails={() => handleOpenDetails(account)}
                onStartRename={() => {
                  setRenamingId(account.id);
                  setEditName(getAccountDisplayName(account));
                }}
              />
            );
          })}

          {/* Link account ghost card */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onLinkAccount?.();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 px-3 py-2.5 text-xs font-medium text-slate-500 transition-colors hover:border-emerald-400 hover:text-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Link account
          </button>
        </div>
      )}
    </div>
  );
}

function WalletCard({
  id,
  name,
  lastFour,
  balanceLabel,
  balance,
  pendingCount,
  syncAge,
  isActive,
  isNavy,
  isRenaming,
  editName,
  onEditNameChange,
  onSaveRename,
  onCancelRename,
  onSelect,
  onSyncAll,
  onOpenDetails,
  onStartRename,
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      aria-current={isActive}
      className={`flex w-full flex-col gap-1.5 border-b border-slate-100 px-3 py-2.5 text-left transition-colors last:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-inset ${
        isNavy
          ? 'bg-[#2B4466] text-white'
          : isActive
            ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-600'
            : 'bg-white hover:bg-slate-50'
      }`}
    >
      {/* Top row: name + badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isActive && !isNavy && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
          {isRenaming ? (
            <input
              autoFocus
              value={editName}
              onChange={(e) => onEditNameChange(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); onSaveRename(); }
                if (e.key === 'Escape') { e.preventDefault(); onCancelRename(); }
              }}
              className="h-6 min-w-0 flex-1 rounded border border-emerald-500 bg-white px-1.5 text-xs font-medium text-slate-700 ring-1 ring-emerald-500"
              aria-label="Account name"
            />
          ) : (
            <span className={`truncate text-sm font-medium ${isNavy ? 'text-white' : 'text-slate-700'}`}>
              {name}{lastFour ? ` (…${lastFour})` : ''}
            </span>
          )}
        </div>
        {isNavy ? (
          <PendingBadge count={pendingCount} variant="white" />
        ) : (
          <PendingBadge count={pendingCount} variant={pendingCount > 0 ? 'red' : 'slate'} />
        )}
      </div>

      {/* Balance row */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-[10px] ${isNavy ? 'text-white/70' : 'text-slate-500'}`}>{balanceLabel}</p>
          <p className={`text-base font-semibold leading-5 ${isNavy ? 'text-white' : 'text-slate-900'}`}>
            {formatCurrency(balance)}
          </p>
        </div>

        {/* Actions for active card only */}
        {isActive && !isNavy && (
          <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {isRenaming ? (
              <>
                <button
                  type="button"
                  onClick={onSaveRename}
                  className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={onCancelRename}
                  className="text-[10px] font-medium text-slate-400 transition-colors hover:text-slate-600"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onStartRename}
                  aria-label="Rename account"
                  title="Rename"
                  className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={onOpenDetails}
                  className="text-[10px] font-medium text-slate-400 transition-colors hover:text-blue-600 underline-offset-2 hover:underline"
                >
                  Details
                </button>
              </>
            )}
          </div>
        )}

        {/* Sync for All Accounts */}
        {isNavy && onSyncAll && (
          <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <span className="text-[10px] text-white/70">Sync all</span>
            <button
              type="button"
              onClick={onSyncAll}
              aria-label="Sync all accounts"
              title="Sync all accounts"
              className="rounded p-0.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Sync age for individual accounts */}
        {!isNavy && syncAge && !isActive && (
          <span className="shrink-0 text-[10px] text-slate-400">{syncAge}</span>
        )}
      </div>
    </button>
  );
}

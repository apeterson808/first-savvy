import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { RefreshCw, Check, ChevronDown, Plus, Pencil } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';
import { toast } from 'sonner';

const ALL_ID = 'all';

const PEEK_HEIGHT = 44;
const PEEK_OFFSET = 32;
const CARD_HEIGHT = 152;
const CARD_WIDTH = 280;
const CARD_GAP = 8;

function isWalletEligible(account) {
  const type = (account.account_type || '').toLowerCase();
  const subType = (account.sub_type || account.account_detail || '').toLowerCase();
  if (type === 'bank account' && (subType === 'checking' || subType === 'savings')) return true;
  if (type === 'credit card') return true;
  return false;
}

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

function getCardColor(account) {
  if (account.color) return account.color;
  const type = (account.account_type || '').toLowerCase();
  if (type === 'credit card') return '#6D1F42';
  return '#2B4466';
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
    white: 'bg-white/20 text-white',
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
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [editName, setEditName] = useState('');
  const triggerRef = useRef(null);
  const overlayRef = useRef(null);

  const walletAccounts = useMemo(
    () => (accounts || []).filter(isWalletEligible),
    [accounts]
  );

  const pendingCounts = useMemo(() => {
    const counts = {};
    pendingTransactions.forEach(t => {
      counts[t.bank_account_id] = (counts[t.bank_account_id] || 0) + 1;
    });
    return counts;
  }, [pendingTransactions]);

  const totalPending = useMemo(
    () => pendingTransactions.length,
    [pendingTransactions]
  );

  const activeAccount = activeId === ALL_ID ? null : accounts.find(a => a.id === activeId);
  const activeIsEligible = activeAccount ? isWalletEligible(activeAccount) : false;
  const displayActiveId = (!activeAccount || !activeIsEligible) ? ALL_ID : activeId;
  const activeName = activeIsEligible ? getAccountDisplayName(activeAccount) : 'All Accounts';
  const activePending = activeIsEligible ? (pendingCounts[activeAccount.id] || 0) : totalPending;
  const activeColor = activeIsEligible ? getCardColor(activeAccount) : '#2B4466';
  const activeBalance = activeIsEligible ? getAccountBalance(activeAccount, transactions) : null;
  const activeLastFour = activeIsEligible ? (activeAccount.account_number_last4 || activeAccount.last4) : null;
  const activeSyncAge = activeIsEligible ? getSyncAge(activeAccount.last_synced_at || activeAccount.updated_at || activeAccount.created_at) : null;

  const cardList = useMemo(() => {
    const items = [];

    items.push({
      type: 'all',
      name: 'All Accounts',
      subtitle: 'All transactions',
      color: '#2B4466',
      pendingCount: totalPending,
      isActive: displayActiveId === ALL_ID,
    });

    walletAccounts.forEach((account) => {
      items.push({
        type: 'account',
        id: account.id,
        account,
        name: getAccountDisplayName(account),
        lastFour: account.account_number_last4 || account.last4,
        color: getCardColor(account),
        balance: getAccountBalance(account, transactions),
        pendingCount: pendingCounts[account.id] || 0,
        syncAge: getSyncAge(account.last_synced_at || account.updated_at || account.created_at),
        isActive: displayActiveId === account.id,
      });
    });

    return items;
  }, [walletAccounts, totalPending, pendingCounts, transactions, displayActiveId]);

  const stackCards = useMemo(
    () => cardList.filter(card => !card.isActive),
    [cardList]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setExpandedIndex(null);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target) &&
          triggerRef.current && !triggerRef.current.contains(e.target)) {
        setIsOpen(false);
        setExpandedIndex(null);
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
    setExpandedIndex(null);
    triggerRef.current?.focus();
  };

  const handleOpenDetails = (account) => {
    setIsOpen(false);
    setExpandedIndex(null);
    navigate(`/Banking/account/${account.id}?from=${encodeURIComponent('?tab=transactions')}`);
  };

  const handleToggle = () => {
    setIsOpen(prev => !prev);
    setExpandedIndex(null);
  };

  return (
    <div className="relative shrink-0">
      {/* Trigger - full Apple Wallet-style card */}
      <div
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-controls="account-wallet-overlay"
        aria-label={`${activeName}, ${activePending} pending. ${isOpen ? 'Close' : 'Open'} wallet`}
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        }}
        className="group flex w-[280px] cursor-pointer flex-col justify-between rounded-2xl p-4 text-left shadow-md transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1"
        style={{
          backgroundColor: activeColor,
          height: `${CARD_HEIGHT}px`,
          backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.12) 100%)',
        }}
      >
        {/* Top row: name + badge + chevron */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {activeIsEligible && (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400">
                <Check className="h-2.5 w-2.5 text-white" />
              </span>
            )}
            <span className="truncate text-sm font-bold text-white">
              {activeName}
            </span>
            {activeLastFour && (
              <span className="shrink-0 text-[10px] text-white/50">…{activeLastFour}</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <PendingBadge count={activePending} variant="white" />
            <ChevronDown className={`h-4 w-4 text-white/70 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </div>
        </div>

        {/* Balance and actions */}
        <div className="flex items-end justify-between gap-2">
          {activeIsEligible ? (
            <div className="min-w-0">
              <p className="text-[10px] leading-tight text-white/50">Balance</p>
              <p className="text-2xl font-bold leading-8 text-white">
                {formatCurrency(activeBalance)}
              </p>
              {activeSyncAge && (
                <span className="text-[10px] text-white/50">Updated {activeSyncAge}</span>
              )}
            </div>
          ) : (
            <p className="text-sm text-white/60">{totalPending} pending transactions</p>
          )}

          {activeIsEligible ? (
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setRenamingId(activeAccount.id);
                  setEditName(getAccountDisplayName(activeAccount));
                }}
                className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleOpenDetails(activeAccount)}
                className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
              >
                Details
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSyncAll?.(); }}
              className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </button>
          )}
        </div>

        {renamingId === activeAccount?.id && (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); saveRename(activeAccount.id); }
                if (e.key === 'Escape') { e.preventDefault(); setRenamingId(null); }
              }}
              className="h-8 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-2 text-xs font-medium text-slate-700"
              aria-label="Account name"
            />
            <button type="button" onClick={() => saveRename(activeAccount.id)} className="rounded-lg bg-white/20 px-2.5 py-1.5 text-[10px] font-semibold text-white">Save</button>
            <button type="button" onClick={() => setRenamingId(null)} className="text-[10px] text-white/70">Cancel</button>
          </div>
        )}
      </div>

      {/* Overlay - Apple Wallet cascading card stack */}
      {isOpen && (
        <div
          ref={overlayRef}
          id="account-wallet-overlay"
          className="absolute left-0 z-50"
          style={{ top: `${CARD_HEIGHT + CARD_GAP}px` }}
        >
          <div
            className="relative"
            style={{
              width: `${CARD_WIDTH}px`,
              height: stackCards.length * PEEK_OFFSET + CARD_HEIGHT + 56,
            }}
          >
            {stackCards.map((card, index) => {
              const isExpanded = expandedIndex === index;
              const topOffset = index * PEEK_OFFSET;
              const height = isExpanded ? 'auto' : `${PEEK_HEIGHT}px`;
              const zIndex = isExpanded ? 60 : 50 - index;
              const shadowStrength = isExpanded ? '0 8px 24px rgba(0,0,0,0.25)' : `0 ${2 + index}px ${8 + index}px rgba(0,0,0,${0.12 + index * 0.03})`;

              return (
                <div
                  key={card.type === 'all' ? 'all' : card.id}
                  className="absolute left-0 right-0 transition-all duration-300 ease-out"
                  style={{
                    top: `${topOffset}px`,
                    zIndex,
                  }}
                >
                  <WalletCard
                    card={card}
                    isExpanded={isExpanded}
                    isRenaming={renamingId === card.id}
                    editName={editName}
                    onEditNameChange={setEditName}
                    onSaveRename={() => saveRename(card.id)}
                    onCancelRename={() => setRenamingId(null)}
                    onSelect={() => handleSelect(card.type === 'all' ? ALL_ID : card.id)}
                    onSyncAll={card.type === 'all' ? onSyncAll : undefined}
                    onOpenDetails={card.type === 'account' ? () => handleOpenDetails(card.account) : undefined}
                    onStartRename={card.type === 'account' ? () => {
                      setRenamingId(card.id);
                      setEditName(getAccountDisplayName(card.account));
                    } : undefined}
                    onHover={() => {
                      if (!isExpanded) setExpandedIndex(index);
                    }}
                    onLeave={() => {
                      if (expandedIndex === index) setExpandedIndex(null);
                    }}
                    height={height}
                    shadow={shadowStrength}
                  />
                </div>
              );
            })}

            {/* Link account ghost card */}
            <div
              className="absolute left-0 right-0 transition-all duration-300 ease-out"
              style={{
                top: `${stackCards.length * PEEK_OFFSET}px`,
                zIndex: 1,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setExpandedIndex(null);
                  onLinkAccount?.();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 px-3 py-3 text-xs font-medium text-slate-500 transition-colors hover:border-emerald-400 hover:text-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Link account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function WalletCard({
  card,
  isExpanded,
  isTopActive,
  isRenaming,
  editName,
  onEditNameChange,
  onSaveRename,
  onCancelRename,
  onSelect,
  onSyncAll,
  onOpenDetails,
  onStartRename,
  onHover,
  onLeave,
  height,
  shadow,
}) {
  const { color, name, pendingCount, isActive } = card;
  const lastFour = card.lastFour;
  const balance = card.balance;
  const syncAge = card.syncAge;
  const isAll = card.type === 'all';

  return (
    <div
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className="block w-full cursor-pointer overflow-hidden rounded-2xl transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      style={{
        backgroundColor: color,
        height,
        minHeight: isExpanded ? `${CARD_HEIGHT}px` : `${PEEK_HEIGHT}px`,
        boxShadow: shadow,
        backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.12) 100%)',
      }}
    >
      {/* Collapsed peek - only the top edge of the card remains visible */}
      {!isExpanded && (
        <div className="flex h-full items-center p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {isActive && (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400">
                  <Check className="h-2.5 w-2.5 text-white" />
                </span>
              )}
              <span className="truncate text-sm font-bold text-white">
                {name}
              </span>
              {lastFour && (
                <span className="shrink-0 text-[10px] text-white/50">…{lastFour}</span>
              )}
            </div>
            <PendingBadge count={pendingCount} variant="white" />
          </div>
        </div>
      )}

      {/* Expanded full card */}
      {isExpanded && (
        <div className="flex flex-col gap-2 p-3.5">
          {/* Top row: name + check + badge */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {isActive && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400">
                  <Check className="h-3 w-3 text-white" />
                </span>
              )}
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
                  className="h-7 min-w-0 flex-1 rounded border border-white/30 bg-white px-2 text-xs font-medium text-slate-700"
                  aria-label="Account name"
                />
              ) : (
                <span className="truncate text-sm font-bold text-white">
                  {name}{lastFour ? ` (…${lastFour})` : ''}
                </span>
              )}
            </div>
            <PendingBadge count={pendingCount} variant="white" />
          </div>

          {/* All Accounts subtitle */}
          {isAll && (
            <p className="text-[11px] text-white/60">{card.subtitle}</p>
          )}

          {/* Balance row for individual accounts */}
          {!isAll && (
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] text-white/50">Balance</p>
                <p className="text-lg font-bold leading-6 text-white">
                  {formatCurrency(balance)}
                </p>
              </div>
              {syncAge && (
                <span className="shrink-0 text-[10px] text-white/50">{syncAge}</span>
              )}
            </div>
          )}

          {/* Actions for active individual account */}
          {isActive && !isAll && (
            <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
              {isRenaming ? (
                <>
                  <button
                    type="button"
                    onClick={onSaveRename}
                    className="rounded-md bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-white/30"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={onCancelRename}
                    className="text-[10px] font-medium text-white/60 transition-colors hover:text-white"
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
                    className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDetails}
                    className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    Details
                  </button>
                </>
              )}
            </div>
          )}

          {/* Sync all for All Accounts */}
          {isAll && onSyncAll && (
            <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
              <span className="text-[10px] text-white/60">Sync all accounts</span>
              <button
                type="button"
                onClick={onSyncAll}
                aria-label="Sync all accounts"
                title="Sync all accounts"
                className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
              >
                <RefreshCw className="h-3 w-3" />
                Sync
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

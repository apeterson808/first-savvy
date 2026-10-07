import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { firstsavvy } from '@/api/firstsavvyClient';
import { RefreshCw, Check, ChevronDown, Pencil } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';
import { toast } from 'sonner';
import { useIsMobile } from '@/hooks/use-mobile';

const ALL_ID = 'all';

// How many px of each stacked card peek out above the one in front of it
const PEEK_GAP = 48;
const CARD_HEIGHT = 96;
const CARD_WIDTH = 280;
const ROW_CARD_WIDTH = 200;
// Active card z-index — must be highest so it always sits on top when closed
const ACTIVE_Z = 60;

const SPRING = { type: 'spring', stiffness: 340, damping: 30, mass: 1 };
const springFor = (index) => ({
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 1,
  delay: 0.035 * index,
});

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
  if (type === 'credit card') return '#5D3A5D';
  return '#5B9EA6';
}

function cardShadow(depth, isOpen = false) {
  if (!isOpen && depth === 0) {
    // Active card at rest — very subtle
    return '0 2px 8px rgba(0,0,0,0.12)';
  }
  if (!isOpen) {
    // Stack cards hidden — no shadow needed
    return 'none';
  }
  // Open state — graduated depth
  const blur = 10 + depth * 5;
  const alpha = 0.18 + depth * 0.04;
  return `0 ${4 + depth * 2}px ${blur}px rgba(0,0,0,${alpha})`;
}

function PendingBadge({ count }) {
  if (count === 0) {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <Check className="h-3 w-3" />
      </span>
    );
  }
  return (
    <span className="flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-white/20 text-white text-[10px] font-semibold shadow-sm">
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
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();
  const isMobile = useIsMobile();
  const [isOpen, setIsOpen] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [editName, setEditName] = useState('');
  const wrapperRef = useRef(null);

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

  const totalPending = useMemo(() => pendingTransactions.length, [pendingTransactions]);

  const activeAccount = activeId === ALL_ID ? null : accounts.find(a => a.id === activeId);
  const activeIsEligible = activeAccount ? isWalletEligible(activeAccount) : false;
  const displayActiveId = (!activeAccount || !activeIsEligible) ? ALL_ID : activeId;

  const cardList = useMemo(() => {
    const items = [];
    items.push({
      type: 'all',
      name: 'All Accounts',
      color: '#7B8A8E',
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

  // Active card first, then rest in original order
  const orderedCards = useMemo(() => {
    const active = cardList.find(c => c.isActive);
    const rest = cardList.filter(c => !c.isActive);
    return [active, ...rest].filter(Boolean);
  }, [cardList]);

  const activeCard = orderedCards[0];
  // stackCards[0] = topmost card in the fan (furthest from active)
  // stackCards[last] = closest card to the active card in the fan
  const stackCards = orderedCards.slice(1);
  const n = stackCards.length;

  // Active card slides down by this much, revealing the stack above it
  const openShift = n * PEEK_GAP;

  // Wrapper always occupies only CARD_HEIGHT in flow; expanded fan overlays content

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') { setIsOpen(false); }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      setRenamingId(null);
      toast.success('Account name updated');
    },
    onError: (error) => toast.error(error.message || 'Unable to update account name'),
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
  };

  const handleOpenDetails = (account) => {
    setIsOpen(false);
    navigate(`/Banking/account/${account.id}?from=${encodeURIComponent('?tab=transactions')}`);
  };

  if (!activeCard) return null;

  const activeIsAll = activeCard.type === 'all';
  const activeEditMode = renamingId === activeCard.id;

  // Desktop: render all cards in a horizontal row, no stacking
  if (!isMobile) {
    return (
      <div className="flex items-center gap-3 overflow-x-auto scrollbar-none pb-1">
        {cardList.map((card) => {
          const isAll = card.type === 'all';
          const cardId = card.type === 'all' ? 'all' : card.id;
          const isActive = card.isActive;
          return (
            <div
              key={cardId}
              role="button"
              tabIndex={0}
              onClick={() => handleSelect(card.type === 'all' ? ALL_ID : card.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelect(card.type === 'all' ? ALL_ID : card.id);
                }
              }}
              className="relative flex shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              style={{
                width: ROW_CARD_WIDTH,
                height: CARD_HEIGHT,
                backgroundColor: card.color,
                backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.10) 100%)',
                boxShadow: isActive ? '0 4px 14px rgba(0,0,0,0.16)' : '0 2px 6px rgba(0,0,0,0.10)',
                border: isActive ? '2px solid rgba(255,255,255,0.45)' : '1px solid rgba(255,255,255,0.10)',
                opacity: isActive ? 1 : 0.72,
              }}
            >
              {/* Top highlight */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent)' }}
              />

              {/* Header row */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-sm font-bold text-white">{card.name}</span>
                  {card.lastFour && (
                    <span className="shrink-0 text-[10px] text-white/50">…{card.lastFour}</span>
                  )}
                </div>
                <PendingBadge count={card.pendingCount} />
              </div>

              {/* Bottom row */}
              <div className="flex items-end justify-between gap-2">
                {!isAll ? (
                  <div className="min-w-0">
                    <p className="text-[10px] leading-tight text-white/50">Posted balance</p>
                    <p className="text-xl font-bold leading-6 text-white">{formatCurrency(card.balance)}</p>
                  </div>
                ) : (
                  <p className="text-sm text-white/60">{totalPending} pending</p>
                )}
                {!isAll && card.syncAge && (
                  <span
                    className="flex items-center gap-1 text-[10px] text-white/55"
                    aria-label={`Last synced ${card.syncAge}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                    {card.syncAge}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Mobile: stacked wallet with fan-out animation
  return (
    <div
      ref={wrapperRef}
      className="relative shrink-0"
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT, overflow: 'visible' }}
    >
      {/*
        Stack cards sit BELOW the active card in the container (lower y positions).
        They are revealed as the active card slides down.

        Z-index key:
          - stackCards[0] (topmost, furthest from active): z = ACTIVE_Z - n     (lowest in stack)
          - stackCards[i]:                                  z = ACTIVE_Z - n + i (increases toward active)
          - active card:                                    z = ACTIVE_Z          (always on top)

        This ensures each peek strip is in front of the card above it,
        so every card's top PEEK_GAP pixels are visible.
      */}

      {/* Stack cards — rendered behind the active card */}
      {stackCards.map((card, i) => {
        const cardId = card.type === 'all' ? 'all' : card.id;
        // When open: card i sits at y = i * PEEK_GAP (fanning upward)
        // When closed: all stack cards sit at y = 0 (hidden behind active card)
        const yTarget = isOpen ? i * PEEK_GAP : 0;
        // Higher index = higher z, so peek strips are always visible
        const zIndex = ACTIVE_Z - n + i;

        return (
          <motion.div
            key={cardId}
            className="absolute left-0"
            style={{ top: 0, zIndex, width: CARD_WIDTH }}
            animate={
              shouldReduceMotion
                ? { y: yTarget, opacity: isOpen ? 1 : 0 }
                : { y: yTarget }
            }
            initial={false}
            whileHover={isOpen && !shouldReduceMotion ? { boxShadow: cardShadow(n - i, true), scale: 1.005 } : undefined}
            transition={shouldReduceMotion ? { duration: 0.15 } : springFor(n - 1 - i)}
          >
            <StackCard
              card={card}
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
              shadow={cardShadow(n - i, isOpen)}
              isOpen={isOpen}
            />
          </motion.div>
        );
      })}

      {/* Active card — always on top, slides down when open */}
      <motion.div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-label={`${activeCard.name}, ${activeCard.pendingCount} pending. ${isOpen ? 'Close' : 'Open'} wallet`}
        onClick={() => setIsOpen(p => !p)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsOpen(p => !p); }
        }}
        className="absolute left-0 top-0 flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1"
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          zIndex: ACTIVE_Z,
          backgroundColor: activeCard.color,
          backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.10) 100%)',
          boxShadow: cardShadow(0, isOpen),
          border: '1px solid rgba(255,255,255,0.10)',
        }}
        animate={shouldReduceMotion ? {} : { y: isOpen ? openShift : 0, scale: isOpen ? 1.01 : 1 }}
        whileHover={shouldReduceMotion ? undefined : { boxShadow: cardShadow(0, true) }}
        transition={SPRING}
      >
        {/* Top highlight */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent)' }}
        />

        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-bold text-white">{activeCard.name}</span>
            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={shouldReduceMotion ? { duration: 0 } : SPRING}
            >
              <ChevronDown className="h-4 w-4 text-white/70" />
            </motion.div>
            {activeCard.lastFour && (
              <span className="shrink-0 text-[10px] text-white/50">…{activeCard.lastFour}</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <PendingBadge count={activeCard.pendingCount} />
          </div>
        </div>

        {/* Bottom row */}
        <div className="flex items-end justify-between gap-2">
          {!activeIsAll ? (
            <div className="min-w-0">
              <p className="text-[10px] leading-tight text-white/50">Posted balance</p>
              <p className="text-xl font-bold leading-6 text-white">{formatCurrency(activeCard.balance)}</p>

            </div>
          ) : (
            <p className="text-sm text-white/60">{totalPending} pending transactions</p>
          )}

          {!activeIsAll ? (
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              {activeCard.syncAge && (
                <span className="flex items-center gap-1 text-[10px] text-white/55" aria-label={`Last synced ${activeCard.syncAge}`}>
                  <RefreshCw className="h-2.5 w-2.5" />
                  {activeCard.syncAge}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setRenamingId(activeCard.id);
                  setEditName(getAccountDisplayName(activeCard.account));
                }}
                aria-label="Edit account"
                className="p-1 text-white/75 hover:text-white transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              {activeEditMode && (
                <button
                  type="button"
                  onClick={() => handleOpenDetails(activeCard.account)}
                  className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-medium text-white/80 hover:bg-white/20 hover:text-white transition-colors"
                >
                  View full details
                </button>
              )}
            </div>
          ) : null}
        </div>

        {/* Rename inline field */}
        {renamingId === activeCard?.id && (
          <div className="flex items-center gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); saveRename(activeCard.id); }
                if (e.key === 'Escape') { e.preventDefault(); setRenamingId(null); }
              }}
              className="h-8 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-2 text-xs font-medium text-slate-700"
              aria-label="Account name"
            />
            <button type="button" onClick={() => saveRename(activeCard.id)} className="rounded-lg bg-white/20 px-2.5 py-1.5 text-[10px] font-semibold text-white">Save</button>
            <button type="button" onClick={() => setRenamingId(null)} className="text-[10px] text-white/70">Cancel</button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function StackCard({
  card,
  isRenaming,
  editName,
  onEditNameChange,
  onSaveRename,
  onCancelRename,
  onSelect,
  onSyncAll,
  onOpenDetails,
  onStartRename,
  shadow,
  isOpen,
}) {
  const { color, name, pendingCount } = card;
  const isAll = card.type === 'all';

  return (
    <div
      onClick={(e) => { e.stopPropagation(); onSelect(); }}
      role="button"
      tabIndex={isOpen ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); }
      }}
      className="relative flex w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      style={{
        height: CARD_HEIGHT,
        backgroundColor: color,
        backgroundImage: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.10) 100%)',
        boxShadow: shadow,
        border: '1px solid rgba(255,255,255,0.10)',
      }}
    >
      {/* Top highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)' }}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isRenaming ? (
            <input
              autoFocus
              value={editName}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onEditNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); onSaveRename(); }
                if (e.key === 'Escape') { e.preventDefault(); onCancelRename(); }
              }}
              className="h-7 min-w-0 flex-1 rounded border border-white/30 bg-white px-2 text-xs font-medium text-slate-700"
              aria-label="Account name"
            />
          ) : (
            <span className="truncate text-sm font-bold text-white">{name}</span>
          )}
          {card.lastFour && !isRenaming && (
            <span className="shrink-0 text-[10px] text-white/50">…{card.lastFour}</span>
          )}
        </div>
        <PendingBadge count={pendingCount} />
      </div>

      {/* Bottom */}
      {!isAll ? (
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] leading-tight text-white/50">Posted balance</p>
            <p className="text-xl font-bold leading-6 text-white">{formatCurrency(card.balance)}</p>

          </div>
          {!isRenaming ? (
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {card.syncAge && (
                <span className="flex items-center gap-1 text-[10px] text-white/55" aria-label={`Last synced ${card.syncAge}`}>
                  <RefreshCw className="h-2.5 w-2.5" />
                  {card.syncAge}
                </span>
              )}
              <button
                type="button"
                onClick={onStartRename}
                aria-label="Edit account"
                className="p-1 text-white/75 hover:text-white transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={onSaveRename} className="rounded-lg bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white">Save</button>
              <button type="button" onClick={onCancelRename} className="text-[10px] font-medium text-white/60">Cancel</button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-end justify-between gap-2">
          <p className="text-sm font-medium text-white/80">All transactions</p>

        </div>
      )}
    </div>
  );
}

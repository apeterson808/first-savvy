import React, { useState, useMemo, useEffect } from 'react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ClickThroughSelect, ClickThroughSelectItem, ClickThroughSelectSeparator } from '@/components/ui/ClickThroughSelect';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ClickThroughDropdownMenu,
  ClickThroughDropdownMenuContent,
  ClickThroughDropdownMenuItem,
  ClickThroughDropdownMenuTrigger,
} from "@/components/ui/ClickThroughDropdownMenu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, ChevronDown, SlidersHorizontal, Printer, Download, Settings, Loader2, Info, Plus, Unlink, MoreHorizontal, X } from 'lucide-react';
import { subDays, subMonths, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter, startOfYear, endOfYear, isWithinInterval, parseISO, format, differenceInDays } from 'date-fns';
import TransactionFilterPanel from './TransactionFilterPanel';
import PlaidLinkModal from './PlaidLinkModal';
import { validateAmount, sanitizeForLLM, validateDate } from '../utils/validation';
import { withRetry, showErrorToast, logError } from '../utils/errorHandler';
import { formatTransactionDescription } from '../utils/formatters';
import ChartAccountDropdown from '../common/ChartAccountDropdown';
import AccountDropdown from '../common/AccountDropdown';
import ContactDropdown from '../common/ContactDropdown';
import CategoryDropdown from '../common/CategoryDropdown';
import AddContactSheet from '../contacts/AddContactSheet';
import { getAccountDisplayName } from '../utils/constants';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { getTransactionSplits, createTransactionSplits, updateTransactionSplits, deleteTransactionSplits } from '@/api/transactionSplits';
import CalculatorAmountInput from '../common/CalculatorAmountInput';
import { Trash2 } from 'lucide-react';
import * as transactionService from '@/api/transactionService';
import * as transferMatchingService from '@/api/transferMatching';
import { TransactionReviewDialog } from './TransactionReviewDialog';
import { RuleDialog } from '../rules/RuleDialog';
import { usePersistedViewState } from '@/hooks/usePersistedViewState';
import { deleteViewPreferences } from '@/api/viewPreferences';
import { useAuth } from '@/contexts/AuthContext';
import { findSimilarUncategorized, findSimilarWithoutContact } from '@/utils/similarTransactions';
import { autoLearnRule } from '@/utils/autoLearnRule';
import { buildCategorySuggestions } from '@/utils/categorySuggester';
import { buildContactSuggestions } from '@/utils/contactSuggester';
import { logHouseholdAction, AUDIT_ACTIONS } from '@/api/auditLog';
import { EditJournalEntryDialog } from '../accounting/EditJournalEntryDialog';
import { getUserChartOfAccounts, getCategoryAccounts, resolveLibraryCategoryId, activateTemplateAccount } from '@/api/chartOfAccounts';
import { Checkbox } from '@/components/ui/checkbox';
import { HandCoins } from 'lucide-react';

export default function TransactionsTab({ initialFilters, onFiltersApplied }) {
  const { activeProfile } = useProfile();
  const { user } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = usePersistedViewState(
    'transactions_status',
    'pending',
    activeProfile?.id,
    initialFilters?.status
  );
  const [sortBy, setSortBy] = usePersistedViewState(
    'transactions_sort',
    '-date',
    activeProfile?.id
  );
  const [selectedAccount, setSelectedAccount] = usePersistedViewState(
    'transactions_account',
    'all',
    activeProfile?.id,
    initialFilters?.account
  );
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [addAccountSheetOpen, setAddAccountSheetOpen] = useState(false);
  const [categorySearchTerm, setCategorySearchTerm] = useState('');
  const [triggeringTransactionId, setTriggeringTransactionId] = useState(null);
  const [triggeringTransactionType, setTriggeringTransactionType] = useState(null);
  const [addContactSheetOpen, setAddContactSheetOpen] = useState(false);
  const [contactSearchTerm, setContactSearchTerm] = useState('');
  const [triggeringContactTransactionId, setTriggeringContactTransactionId] = useState(null);
  const [autoContactSuggestionIds, setAutoContactSuggestionIds] = useState(new Set());
  const [currentMatchType, setCurrentMatchType] = useState('transfer');
  const [isPostingTransfer, setIsPostingTransfer] = useState(false);
  const [expandedTransactionId, setExpandedTransactionId] = useState(null);
  const [manualActionOverrides, setManualActionOverrides] = useState({});
  const [selectedMatches, setSelectedMatches] = useState({});
  const [pairedTransferCache, setPairedTransferCache] = useState({});
  const [manualMatchSearch, setManualMatchSearch] = useState({});
  const [manualMatchFilters, setManualMatchFilters] = useState({});
  const [manualMatchFilterInputs, setManualMatchFilterInputs] = useState({});
  const [showMatchFilters, setShowMatchFilters] = useState({});
  const [splitModeTransactions, setSplitModeTransactions] = useState(new Set());
  const [splitLineItems, setSplitLineItems] = useState({});
  const [loadingSplits, setLoadingSplits] = useState(new Set());
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [suggestedMatches, setSuggestedMatches] = useState({});
  const [quickRuleDialogOpen, setQuickRuleDialogOpen] = useState(false);
  const [ruleSourceTransaction, setRuleSourceTransaction] = useState(null);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleMode, setRuleMode] = useState('create');
  const [editJournalEntryDialogOpen, setEditJournalEntryDialogOpen] = useState(false);
  const [editingJournalEntryId, setEditingJournalEntryId] = useState(null);
  const [matchingTransfer, setMatchingTransfer] = useState(null);
  const [pairedTransfer, setPairedTransfer] = useState(null);
  const [transferPostPreviewOpen, setTransferPostPreviewOpen] = useState(false);
  const [matchingTransaction, setMatchingTransaction] = useState(null);
  const [potentialMatches, setPotentialMatches] = useState([]);
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);

  const getTransactionAccountId = (transaction) => {
    return transaction.bank_account_id;
  };

  const getAccountDetails = (accountId) => {
    return accounts.find(acc => acc.id === accountId);
  };

  const isSplitMode = (transactionId) => {
    return splitModeTransactions.has(transactionId);
  };

  // Determine if a transfer/CC payment represents money leaving this account
  // (outflow/spent) vs money arriving (inflow/received), based on description.
  // "TO SAVINGS" on checking = leaving; "FROM CHECKING" on savings = arriving;
  // "RECEIVED FROM" on credit card = arriving; "PAYMENT" on checking = leaving.
  const isTransferOutflow = (transaction) => {
    const desc = (transaction.description || '').toUpperCase();
    if (desc.includes('RECEIVED')) return false;
    if (desc.includes(' TO ')) return true;
    if (desc.includes('FROM')) return false;
    return true;
  };

  // Transfer matching functions
  const isMatched = (transaction) => {
    return transaction?.paired_transfer_id != null ||
           transaction?.is_transfer_pair === true;
  };

  const findPairedTransfer = (transaction) => {
    if (!transaction) return null;
    if (transaction.paired_transfer_id) {
      return transactions.find(t => t.id === transaction.paired_transfer_id) || pairedTransferCache[transaction.paired_transfer_id] || null;
    }

    const pairId = transaction.transfer_pair_id || transaction.cc_payment_pair_id;
    if (pairId) {
      return transactions.find(t => t.id !== transaction.id && (t.transfer_pair_id === pairId || t.cc_payment_pair_id === pairId)) || null;
    }

    return transactions.find(t => t.paired_transfer_id === transaction.id && t.id !== transaction.id) ||
           Object.values(pairedTransferCache).find(t => t.paired_transfer_id === transaction.id) ||
           null;
  };

  const findPotentialMatches = (transaction) => {
    if (!transaction) return [];
    return transactions.filter(t => {
      if (t.id === transaction.id) return false;
      if (t.status === 'excluded') return false;
      if (isMatched(t)) return false;
      if (!activeAccountIds.includes(t.bank_account_id)) return false;
      if (t.bank_account_id === transaction.bank_account_id) return false;
      if (Math.abs(t.amount) !== Math.abs(transaction.amount)) return false;
      const isTransfer = t.type === 'transfer' || transaction.type === 'transfer'
        || t.type === 'credit_card_payment' || transaction.type === 'credit_card_payment';
      if (!isTransfer && Math.sign(t.amount) === Math.sign(transaction.amount)) return false;
      return true;
    });
  };

  const findOppositeAmountMatches = (transaction) => {
    return findPotentialMatches(transaction);
  };

  const calculateMatchConfidence = (transaction, match) => {
    if (Math.abs(Math.abs(transaction.amount) - Math.abs(match.amount)) > 0.01) return 0;

    const dateDiff = Math.abs(new Date(transaction.date) - new Date(match.date));
    const daysDiff = dateDiff / (1000 * 60 * 60 * 24);

    if (daysDiff === 0) return 100;
    if (daysDiff <= 3) return 95;
    if (daysDiff <= 7) return 85;
    if (daysDiff <= 14) return 70;
    return 50;
  };

  const unpairTransactions = async (transaction, pairedTransaction) => {
    const originalType1 = transaction.original_type || (transaction.amount > 0 ? 'income' : 'expense');
    const originalType2 = pairedTransaction.original_type || (pairedTransaction.amount > 0 ? 'income' : 'expense');

    // Call the database unpair function — it clears paired_transfer_id and
    // is_transfer_pair on both rows and restores the original transaction types.
    const { error: rpcError } = await firstsavvy.rpc('unpair_transfer_transactions', {
      p_tx_id: transaction.id
    });
    if (rpcError) throw rpcError;

    // Restore the original transaction types (the RPC doesn't touch the type column)
    await Promise.all([
      updateMutation.mutateAsync({ id: transaction.id, data: { type: originalType1, original_type: null } }),
      updateMutation.mutateAsync({ id: pairedTransaction.id, data: { type: originalType2, original_type: null } })
    ]);

    // Refresh the transaction list so isMatched() reflects the unpaired state
    queryClient.invalidateQueries(['fullPendingTransactions']);
    queryClient.invalidateQueries(['fullPostedTransactions']);
    queryClient.invalidateQueries(['fullExcludedTransactions']);

    setSelectedMatches(prev => {
      const next = { ...prev };
      delete next[transaction.id];
      delete next[pairedTransaction.id];
      return next;
    });

    setSuggestedMatches(prev => {
      const next = { ...prev };
      delete next[transaction.id];
      delete next[pairedTransaction.id];
      return next;
    });
  };

  const handlePairClick = async (transaction, matchedTransaction) => {
    try {
      const currentPairId = selectedMatches[transaction.id];
      if (currentPairId && currentPairId !== matchedTransaction.id) {
        const currentPair = transactions.find(t => t.id === currentPairId);
        if (currentPair) {
          await unpairTransactions(transaction, currentPair);
        }
      }

      const transactionAccount = allActiveAccounts.find(a => a.id === transaction.bank_account_id) || accounts.find(a => a.id === transaction.bank_account_id);
      const matchedAccount = allActiveAccounts.find(a => a.id === matchedTransaction.bank_account_id) || accounts.find(a => a.id === matchedTransaction.bank_account_id);
      const isCC = (transactionAccount?.account_type?.toLowerCase().includes('credit card') || transactionAccount?.account_detail?.toLowerCase().includes('credit'))
        || (matchedAccount?.account_type?.toLowerCase().includes('credit card') || matchedAccount?.account_detail?.toLowerCase().includes('credit'));
      const transferType = isCC ? 'credit_card_payment' : 'transfer';

      const originalType1 = transaction.original_type || transaction.type;
      const originalType2 = matchedTransaction.original_type || matchedTransaction.type;

      // Use the database pairing function — it sets paired_transfer_id,
      // is_transfer_pair, and type (transfer or credit_card_payment) on both rows.
      const { error: pairError } = await firstsavvy.rpc('pair_transfer_transactions', {
        p_tx_id_1: transaction.id,
        p_tx_id_2: matchedTransaction.id
      });
      if (pairError) throw pairError;

      // The RPC now sets the correct type on both rows; just save original_type
      await Promise.all([
        updateMutation.mutateAsync({
          id: transaction.id,
          data: { original_type: originalType1 }
        }),
        updateMutation.mutateAsync({
          id: matchedTransaction.id,
          data: { original_type: originalType2 }
        })
      ]);

      setSelectedMatches(prev => ({
        ...prev,
        [transaction.id]: matchedTransaction.id,
        [matchedTransaction.id]: transaction.id
      }));

      setManualActionOverrides(prev => ({
        ...prev,
        [transaction.id]: 'match',
        [matchedTransaction.id]: 'match'
      }));

      setSuggestedMatches(prev => {
        const next = { ...prev };
        delete next[transaction.id];
        delete next[matchedTransaction.id];
        return next;
      });

    } catch (error) {
      toast.error('Failed to pair transactions');
    }
  };

  const handleUnpairClick = async (transaction, pairedTransaction) => {
    try {
      await unpairTransactions(transaction, pairedTransaction);
      toast.success('Transactions unpaired');
    } catch (error) {
      toast.error('Failed to unpair transactions');
    }
  };

  const handleMatchClick = async (transaction) => {
    try {
      const pairedTransaction = findPairedTransfer(transaction)
        || (selectedMatches[transaction.id] ? transactions.find(t => t.id === selectedMatches[transaction.id]) : null);

      if (!pairedTransaction) {
        toast.error('Please select a transaction to match');
        return;
      }

      const posted = await postTransaction(transaction);
      if (!posted) return;

      setSelectedMatches(prev => {
        const next = { ...prev };
        delete next[transaction.id];
        delete next[pairedTransaction.id];
        return next;
      });

      setManualActionOverrides(prev => {
        const next = { ...prev };
        delete next[transaction.id];
        delete next[pairedTransaction.id];
        return next;
      });

      setExpandedTransactionId(null);
      toast.success('Transfers matched and posted');
    } catch (error) {
      toast.error('Failed to match transfers');
    }
  };

  const initializeSplitMode = async (transaction) => {
    setSplitModeTransactions(prev => new Set(prev).add(transaction.id));

    if (transaction.is_split) {
      setLoadingSplits(prev => new Set(prev).add(transaction.id));
      try {
        const existingSplits = await getTransactionSplits(transaction.id);
        setSplitLineItems(prev => ({
          ...prev,
          [transaction.id]: existingSplits.map(split => ({
            id: split.id,
            description: split.description || transaction.description,
            amount: Math.abs(split.amount).toFixed(2),
            category_account_id: split.category_account_id
          }))
        }));
      } catch (error) {
        toast.error('Failed to load split data');
      } finally {
        setLoadingSplits(prev => {
          const next = new Set(prev);
          next.delete(transaction.id);
          return next;
        });
      }
    } else {
      const totalAmount = Math.abs(transaction.amount);
      setSplitLineItems(prev => ({
        ...prev,
        [transaction.id]: [
          {
            id: `temp-${Date.now()}-1`,
            description: transaction.description,
            amount: '',
            category_account_id: transaction.category_account_id || null
          },
          {
            id: `temp-${Date.now()}-2`,
            description: transaction.description,
            amount: '',
            category_account_id: null
          }
        ]
      }));
    }
  };

  const cancelSplitMode = async (transactionId, transaction) => {
    if (transaction && transaction.is_split) {
      try {
        await deleteTransactionSplits(transactionId);
        queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
        queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
        queryClient.invalidateQueries({ queryKey: ['fullExcludedTransactions'] });
        toast.success('Split removed');
      } catch (error) {
        toast.error('Failed to remove split');
        return;
      }
    }
    setSplitModeTransactions(prev => {
      const next = new Set(prev);
      next.delete(transactionId);
      return next;
    });
    setSplitLineItems(prev => {
      const next = { ...prev };
      delete next[transactionId];
      return next;
    });
  };

  const updateSplitLine = (transactionId, lineIndex, field, value) => {
    setSplitLineItems(prev => {
      const lines = [...(prev[transactionId] || [])];
      lines[lineIndex] = { ...lines[lineIndex], [field]: value };

      if (field === 'amount' && lines.length === 2) {
        const amount1 = parseFloat(lines[0].amount) || 0;
        const totalAmount = Math.abs(transactions.find(t => t.id === transactionId)?.amount || 0);
        const remaining = totalAmount - amount1;
        if (lineIndex === 0 && remaining >= 0) {
          lines[1] = { ...lines[1], amount: remaining.toFixed(2) };
        }
      }

      return { ...prev, [transactionId]: lines };
    });
  };

  const addSplitLine = (transactionId, transaction) => {
    setSplitLineItems(prev => {
      const lines = [...(prev[transactionId] || [])];
      lines.push({
        id: `temp-${Date.now()}-${lines.length + 1}`,
        description: transaction.description,
        amount: '',
        category_account_id: null
      });
      return { ...prev, [transactionId]: lines };
    });
  };

  const removeSplitLine = (transactionId, lineIndex) => {
    setSplitLineItems(prev => {
      const lines = [...(prev[transactionId] || [])];
      if (lines.length <= 2) return prev;
      lines.splice(lineIndex, 1);
      return { ...prev, [transactionId]: lines };
    });
  };

  const getRemainingAmount = (transaction, currentLineIndex) => {
    const lines = splitLineItems[transaction.id] || [];
    const totalAmount = Math.abs(transaction.amount);
    const allocatedSoFar = lines.reduce((sum, line, idx) => {
      if (idx < currentLineIndex) {
        return sum + (parseFloat(line.amount) || 0);
      }
      return sum;
    }, 0);
    return totalAmount - allocatedSoFar;
  };

  const getSplitValidation = (transaction) => {
    const lines = splitLineItems[transaction.id] || [];
    const totalAmount = Math.abs(transaction.amount);
    const splitTotal = lines.reduce((sum, line) => sum + (parseFloat(line.amount) || 0), 0);
    const diff = Math.abs(totalAmount - splitTotal);

    const isValid = diff < 0.01 && lines.length >= 2 && lines.every(line =>
      line.category_account_id && parseFloat(line.amount) > 0
    );

    return {
      isValid,
      totalAmount,
      splitTotal,
      difference: totalAmount - splitTotal,
      hasAllCategories: lines.every(line => line.category_account_id),
      hasAllAmounts: lines.every(line => parseFloat(line.amount) > 0)
    };
  };

  const handleResetViewSettings = async () => {
    if (!activeProfile?.id) return;

    try {
      await Promise.all([
        deleteViewPreferences(activeProfile.id, 'transactions_filters'),
        deleteViewPreferences(activeProfile.id, 'transactions_status'),
        deleteViewPreferences(activeProfile.id, 'transactions_sort'),
        deleteViewPreferences(activeProfile.id, 'transactions_account')
      ]);

      setFilters(defaultFilters);
      setStatusFilter('pending');
      setSortBy('-date');
      setSelectedAccount('all');

      toast.success('View settings reset to defaults');
    } catch (error) {
      toast.error('Failed to reset view settings');
    }
  };


  const handlePostWithSplit = async (transaction) => {
    if (isSplitMode(transaction.id)) {
      const lines = splitLineItems[transaction.id] || [];
      const validation = getSplitValidation(transaction);

      if (!validation.isValid) {
        toast.error('Please ensure all split lines have categories and amounts that sum to the transaction total');
        return false;
      }

      try {
        const resolvedSplits = await Promise.all(lines.map(async (line) => {
          const resolvedId = await resolveLibraryCategoryId(line.category_account_id, activeProfile.id);
          return {
            category_account_id: resolvedId,
            amount: parseFloat(line.amount),
            description: line.description
          };
        }));

        if (transaction.is_split) {
          await updateTransactionSplits(transaction.id, activeProfile.id, transaction.user_id, resolvedSplits);
        } else {
          await createTransactionSplits(transaction.id, activeProfile.id, transaction.user_id, resolvedSplits);
        }

        cancelSplitMode(transaction.id, transaction);
        return true;
      } catch (error) {
        toast.error('Failed to save split');
        return false;
      }
    }
    return true;
  };

  // Compute filter override from initialFilters (chart click) or URL params
  const computeFilterOverride = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlCategory = urlParams.get('category');

    if (initialFilters?.date) {
      return {
        datePreset: 'custom',
        dateFrom: initialFilters.date,
        dateTo: initialFilters.date,
        account: initialFilters.account || 'all',
        category: initialFilters.category || urlCategory || 'all',
        type: 'all',
        amountMin: '',
        amountMax: '',
        paymentMethod: 'all'
      };
    }
    if (initialFilters?.category) {
      const monthOffset = parseInt(initialFilters.month || '0');
      const today = new Date();
      const targetDate = new Date(today.getFullYear(), today.getMonth() - monthOffset, 1);
      const monthStart = format(startOfMonth(targetDate), 'yyyy-MM-dd');
      const monthEnd = format(endOfMonth(targetDate), 'yyyy-MM-dd');

      return {
        datePreset: 'custom',
        dateFrom: monthStart,
        dateTo: monthEnd,
        account: initialFilters.account || 'all',
        category: initialFilters.category,
        type: 'expense',
        amountMin: '',
        amountMax: '',
        paymentMethod: 'all'
      };
    }
    return null;
  };

  const defaultFilters = {
    datePreset: 'all',
    dateFrom: '',
    dateTo: '',
    account: 'all',
    category: (() => {
      const urlParams = new URLSearchParams(window.location.search);
      return urlParams.get('category') || 'all';
    })(),
    type: 'all',
    amountMin: '',
    amountMax: '',
    paymentMethod: 'all'
  };

  const [filters, setFilters] = usePersistedViewState(
    'transactions_filters',
    defaultFilters,
    activeProfile?.id,
    computeFilterOverride()
  );

  // Clear parent's transactionFilters after initial load
  React.useEffect(() => {
    if (initialFilters?.date && onFiltersApplied) {
      // Call after a short delay to ensure filters are applied
      const timer = setTimeout(() => onFiltersApplied(), 100);
      return () => clearTimeout(timer);
    }
  }, []);
  const [columnWidths, setColumnWidths] = useState({
    account: 140,
    description: 200,
    spent: 96,
    received: 96,
    fromTo: 150,
    categorize: 150
  });
  const [resizing, setResizing] = useState(null);
  const tableContainerRef = React.useRef(null);
  const queryClient = useQueryClient();

  const { data: fullPendingTransactions = [] } = useQuery({
    queryKey: ['fullPendingTransactions', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('transactions')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('status', 'pending')
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .limit(10000);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id
  });

  const { data: fullPostedTransactions = [] } = useQuery({
    queryKey: ['fullPostedTransactions', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('transactions')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('status', 'posted')
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .limit(10000);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id
  });

  const { data: fullExcludedTransactions = [] } = useQuery({
    queryKey: ['fullExcludedTransactions', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('transactions')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('status', 'excluded')
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .limit(10000);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id
  });

  const transactions = [...fullPendingTransactions, ...fullPostedTransactions, ...fullExcludedTransactions];

  // Fetch JE entry numbers for display in transaction rows
  const { data: jeNumberRows = [] } = useQuery({
    queryKey: ['je-entry-numbers', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('journal_entries')
        .select('id, entry_number, status')
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id
  });
  const jeNumberMap = React.useMemo(() => {
    const map = {};
    jeNumberRows.forEach(je => { map[je.id] = je; });
    return map;
  }, [jeNumberRows]);

  const [matchSuggestions, setMatchSuggestions] = React.useState({});

  React.useEffect(() => {
    const fetchMissingPairedTransfers = async () => {
      if (!activeProfile?.id) return;

      const matched = transactions.filter(t => isMatched(t));
      const missingIds = [];
      for (const t of matched) {
        const paired = findPairedTransfer(t);
        if (!paired) {
          if (t.paired_transfer_id) {
            missingIds.push(t.paired_transfer_id);
          } else if (t.transfer_pair_id) {
            const { data } = await firstsavvy
              .from('transactions')
              .select('*')
              .eq('transfer_pair_id', t.transfer_pair_id)
              .neq('id', t.id)
              .maybeSingle();
            if (data) {
              setPairedTransferCache(prev => ({ ...prev, [data.id]: data }));
            }
          } else if (t.cc_payment_pair_id) {
            const { data } = await firstsavvy
              .from('transactions')
              .select('*')
              .eq('cc_payment_pair_id', t.cc_payment_pair_id)
              .neq('id', t.id)
              .maybeSingle();
            if (data) {
              setPairedTransferCache(prev => ({ ...prev, [data.id]: data }));
            }
          }
        }
      }

      if (missingIds.length > 0) {
        const { data, error } = await firstsavvy
          .from('transactions')
          .select('*')
          .in('id', missingIds);
        if (!error && data) {
          setPairedTransferCache(prev => {
            const next = { ...prev };
            data.forEach(t => { next[t.id] = t; });
            return next;
          });
        }
      }
    };

    fetchMissingPairedTransfers();
  }, [transactions, activeProfile?.id]);

  React.useEffect(() => {
    const fetchSuggestions = async () => {
      if (!activeProfile?.id) return;

      const transferTransactions = transactions.filter(t =>
        t.type === 'transfer' &&
        t.status === 'pending' &&
        !t.paired_transfer_id
      );

      if (transferTransactions.length === 0) {
        setMatchSuggestions({});
        return;
      }

      const suggestions = {};

      for (const transaction of transferTransactions) {
        try {
          const matches = await transferMatchingService.findTransferMatches(
            transaction.id,
            activeProfile.id
          );
          if (matches.length > 0) {
            suggestions[transaction.id] = matches;
          }
        } catch (error) {
        }
      }

      setMatchSuggestions(suggestions);
    };

    fetchSuggestions();
  }, [fullPendingTransactions, activeProfile?.id]);

  const { data: fetchedAccounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['activeAccounts', activeProfile?.id],
    queryFn: async () => {
      const accounts = await getUserChartOfAccounts(activeProfile.id);
      return accounts.filter(a => a.is_active);
    },
    enabled: !!activeProfile?.id,
    staleTime: 60000
  });

  const accounts = fetchedAccounts.map(acc => ({
    ...acc,
    account_name: acc.display_name || acc.account_name,
    institution: acc.institution_name,
    entityType: (acc.account_type === 'credit_card' || acc.account_type === 'Credit Card') ? 'CreditCard' : 'BankAccount'
  }));

  // Auto-pair high-confidence transfer matches as soon as transactions load,
  // without requiring the user to expand a row.
  const autoPairRunRef = React.useRef(new Set());
  React.useEffect(() => {
    if (!activeProfile?.id || !fullPendingTransactions || fullPendingTransactions.length === 0) return;

    const unmatchedTransfers = fullPendingTransactions.filter(t =>
      t.status === 'pending' &&
      !isMatched(t) &&
      !autoPairRunRef.current.has(t.id)
    );

    if (unmatchedTransfers.length === 0) return;

    const pairs = [];
    for (const transaction of unmatchedTransfers) {
      if (autoPairRunRef.current.has(transaction.id)) continue;

      const potentialMatches = findPotentialMatches(transaction);
      if (potentialMatches.length === 0) continue;

      const bestMatch = potentialMatches.reduce((best, match) => {
        const conf = calculateMatchConfidence(transaction, match);
        const bestConf = calculateMatchConfidence(transaction, best);
        return conf > bestConf ? match : best;
      });

      const confidence = calculateMatchConfidence(transaction, bestMatch);
      if (confidence >= 90) {
        pairs.push({ transaction, match: bestMatch });
        autoPairRunRef.current.add(transaction.id);
        autoPairRunRef.current.add(bestMatch.id);
      }
    }

    if (pairs.length === 0) return;

    pairs.forEach(({ transaction, match }) => {
      handlePairClick(transaction, match);
    });
  }, [fullPendingTransactions, activeProfile?.id, fetchedAccounts]);

  // Reset saved account filter if the account no longer exists
  React.useEffect(() => {
    if (!accountsLoading && fetchedAccounts.length > 0 && selectedAccount !== 'all' && !accounts.some(a => a.id === selectedAccount)) {
      setSelectedAccount('all');
    }
  }, [accountsLoading, fetchedAccounts, selectedAccount, accounts, setSelectedAccount]);

  // Fetch all active accounts for Match tab dropdown (from unified chart of accounts)
  const { data: allActiveAccounts = [] } = useQuery({
    queryKey: ['allActiveAccountsForMatch', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const accounts = await getUserChartOfAccounts(activeProfile.id);

      return accounts
        .filter(a => a.is_active && ['asset', 'liability'].includes(a.class))
        .map(a => ({
          ...a,
          account_name: a.display_name || a.account_name,
          institution: a.institution_name,
          // Preserve account_detail from database (e.g., 'CreditCard', 'Checking', 'Savings')
          // This is critical for CC payment matching logic
          entityType: (a.account_type === 'credit_card' || a.account_type === 'Credit Card') ? 'CreditCard' :
                      a.class === 'asset' ? 'Asset' :
                      a.class === 'liability' ? 'Liability' : 'BankAccount'
        }));
    },
    enabled: !!activeProfile?.id
  });

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chart-accounts-income-expense', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .in('class', ['income', 'expense'])
        .eq('is_active', true)
        .order('account_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id,
    refetchOnMount: true
  });

  const { data: reimbursablesAccount } = useQuery({
    queryKey: ['reimbursables-account', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('account_number', 1850)
        .eq('sub_account_order', 2)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!activeProfile?.id,
  });

  const { data: categorizationRules = [] } = useQuery({
    queryKey: ['categorizationRules', activeProfile?.id],
    queryFn: () => firstsavvy.entities.TransactionRule.list('created_at'),
    enabled: !!activeProfile?.id
  });

  const autoLearnedRuleIds = new Set(
    categorizationRules.filter(r => r.created_from_transaction_id).map(r => r.id)
  );

  const categoryRuleIds = new Set(
    categorizationRules.filter(r => r.action_set_category_id).map(r => r.id)
  );

  const categorySuggestions = useMemo(() => {
    return buildCategorySuggestions(fullPendingTransactions, {
      postedTransactions: fullPostedTransactions,
      rules: categorizationRules,
    });
  }, [fullPendingTransactions, fullPostedTransactions, categorizationRules]);

  const contactSuggestions = useMemo(() => {
    return buildContactSuggestions(fullPendingTransactions, {
      postedTransactions: fullPostedTransactions,
      rules: categorizationRules,
    });
  }, [fullPendingTransactions, fullPostedTransactions, categorizationRules]);

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Contact.list('name', 1000),
    enabled: !!activeProfile?.id
  });


  const createMutation = useMutation({
    mutationFn: (data) => withRetry(() => firstsavvy.entities.Transaction.create(data), { maxRetries: 2 }),
    onSuccess: (createdTransaction) => {
      queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullExcludedTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['journal-lines-paginated'] });
      queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });

      if (createdTransaction?.id) {
        detectNewTransactions([createdTransaction.id]);
        if (createdTransaction.status === 'posted') {
          detectNewPayments([createdTransaction.id]);
        }
      }
    },
    onError: (error) => {
      logError(error, { action: 'createTransaction' });
      showErrorToast(error);
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => {
      return withRetry(() => firstsavvy.entities.Transaction.update(id, data), { maxRetries: 2 });
    },
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['fullPendingTransactions'] });
      await queryClient.cancelQueries({ queryKey: ['fullPostedTransactions'] });
      await queryClient.cancelQueries({ queryKey: ['fullExcludedTransactions'] });

      const previousPending = queryClient.getQueryData(['fullPendingTransactions']);
      const previousPosted = queryClient.getQueryData(['fullPostedTransactions']);
      const previousExcluded = queryClient.getQueryData(['fullExcludedTransactions']);

      if (data.status) {
        const findAndUpdate = (transactions) => {
          if (!transactions) return null;
          const transaction = transactions.find(t => t.id === id);
          return transaction ? { ...transaction, ...data } : null;
        };

        const updatedTransaction = findAndUpdate(previousPending) || findAndUpdate(previousPosted) || findAndUpdate(previousExcluded);

        if (updatedTransaction) {
          queryClient.setQueryData(['fullPendingTransactions'],
            data.status === 'pending'
              ? [...(previousPending || []).filter(t => t.id !== id), updatedTransaction]
              : (previousPending || []).filter(t => t.id !== id)
          );
          queryClient.setQueryData(['fullPostedTransactions'],
            data.status === 'posted'
              ? [...(previousPosted || []).filter(t => t.id !== id), updatedTransaction]
              : (previousPosted || []).filter(t => t.id !== id)
          );
          queryClient.setQueryData(['fullExcludedTransactions'],
            data.status === 'excluded'
              ? [...(previousExcluded || []).filter(t => t.id !== id), updatedTransaction]
              : (previousExcluded || []).filter(t => t.id !== id)
          );
        }
      } else {
        const updateInCache = (transactions) => {
          if (!transactions) return transactions;
          const updated = transactions.map(t => t.id === id ? { ...t, ...data } : t);
          return updated.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            if (dateB.getTime() !== dateA.getTime()) {
              return dateB - dateA;
            }
            return a.id.localeCompare(b.id);
          });
        };

        queryClient.setQueryData(['fullPendingTransactions'], updateInCache(previousPending));
        queryClient.setQueryData(['fullPostedTransactions'], updateInCache(previousPosted));
        queryClient.setQueryData(['fullExcludedTransactions'], updateInCache(previousExcluded));
      }

      return { previousPending, previousPosted, previousExcluded };
    },
    onError: (error, variables, context) => {
      if (context?.previousPending) {
        queryClient.setQueryData(['fullPendingTransactions'], context.previousPending);
      }
      if (context?.previousPosted) {
        queryClient.setQueryData(['fullPostedTransactions'], context.previousPosted);
      }
      if (context?.previousExcluded) {
        queryClient.setQueryData(['fullExcludedTransactions'], context.previousExcluded);
      }
      logError(error, { action: 'updateTransaction' });
      showErrorToast(error);
    },
    onSettled: (updatedTransaction, error, variables) => {
      const isStatusChange = 'status' in (variables?.data || {});

      queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullExcludedTransactions'] });

      // Only invalidate balance/account data when status changes (posting/unposting)
      // Category and contact changes don't affect balances or journal entries
      if (isStatusChange) {
        queryClient.invalidateQueries({ queryKey: ['accounts'] });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['journal-lines-paginated'] });
        queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });
      }

      if (!error && updatedTransaction?.id && variables?.data?.status === 'posted') {
        detectNewPayments([updatedTransaction.id]);
      }

      if (!error && variables?.data?.category_account_id) {
        const catId = variables.data.category_account_id;
        const isLibraryOnly = typeof catId === 'string' && catId.startsWith('library-');
        const allTxns = [
          ...(queryClient.getQueryData(['fullPendingTransactions']) || []),
          ...(queryClient.getQueryData(['fullPostedTransactions']) || []),
        ];
        const source = allTxns.find(t => t.id === variables.id) || { id: variables.id, description: '', original_description: '' };
        if (!isLibraryOnly) {
          const similar = findSimilarUncategorized(source, allTxns);
          if (similar.length > 0) {
            const similarIds = similar.map(t => t.id);
            // Batch-update all similar transactions in a single server call
            // instead of N individual mutations that each trigger a full refetch cascade
            const updateInCache = (transactions) => {
              if (!transactions) return transactions;
              return transactions.map(t =>
                similarIds.includes(t.id) ? { ...t, category_account_id: catId } : t
              );
            };
            queryClient.setQueryData(['fullPendingTransactions'], updateInCache(queryClient.getQueryData(['fullPendingTransactions'])));
            queryClient.setQueryData(['fullPostedTransactions'], updateInCache(queryClient.getQueryData(['fullPostedTransactions'])));

            firstsavvy
              .from('transactions')
              .update({ category_account_id: catId })
              .in('id', similarIds)
              .then(() => {
                queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
                queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
              })
              .catch(() => {});
          }
        }
        if (activeProfile?.id) {
          autoLearnRule(activeProfile.id, source, { categoryId: catId });
        }
        // Audit: record who categorized this transaction
        if (user && activeProfile?.id) {
          logHouseholdAction({
            profileId: activeProfile.id,
            userId: user.id,
            actorName: user.user_metadata?.full_name || user.email || 'Unknown',
            action: AUDIT_ACTIONS.CATEGORIZE_TRANSACTION,
            entityType: 'transaction',
            entityId: variables.id,
            description: `Categorized transaction: ${source.description || source.original_description || ''}`,
          });
        }
      }

      if (!error && variables?.data?.contact_id && variables?.data?.contact_manually_set) {
        const allTxns = [
          ...(queryClient.getQueryData(['fullPendingTransactions']) || []),
          ...(queryClient.getQueryData(['fullPostedTransactions']) || []),
        ];
        const source = allTxns.find(t => t.id === variables.id) || { id: variables.id, description: '', original_description: '' };
        const similar = findSimilarWithoutContact(source, allTxns);
        if (similar.length > 0) {
          const similarIds = similar.map(t => t.id);
          const updateInCache = (transactions) => {
            if (!transactions) return transactions;
            return transactions.map(t =>
              similarIds.includes(t.id) ? { ...t, contact_id: variables.data.contact_id, contact_manually_set: true } : t
            );
          };
          queryClient.setQueryData(['fullPendingTransactions'], updateInCache(queryClient.getQueryData(['fullPendingTransactions'])));
          queryClient.setQueryData(['fullPostedTransactions'], updateInCache(queryClient.getQueryData(['fullPostedTransactions'])));

          firstsavvy
            .from('transactions')
            .update({ contact_id: variables.data.contact_id, contact_manually_set: true })
            .in('id', similarIds)
            .then(() => {
              queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
              queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
            })
            .catch(() => {});
        }
        if (activeProfile?.id) {
          autoLearnRule(activeProfile.id, source, { contactId: variables.data.contact_id });
        }
      }
    }
  });

  const getDateRange = () => {
    const today = new Date();
    switch (filters.datePreset) {
      case 'today':
        return { from: today, to: today };
      case 'yesterday':
        const yesterday = subDays(today, 1);
        return { from: yesterday, to: yesterday };
      case 'last7':
        return { from: subDays(today, 7), to: today };
      case 'last30':
        return { from: subDays(today, 30), to: today };
      case 'thisMonth':
        return { from: startOfMonth(today), to: endOfMonth(today) };
      case 'lastMonth':
        const lastMonth = subMonths(today, 1);
        return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
      case 'thisQuarter':
        return { from: startOfQuarter(today), to: endOfQuarter(today) };
      case 'thisYear':
        return { from: startOfYear(today), to: endOfYear(today) };
      case 'custom':
        return { 
          from: filters.dateFrom || null, 
          to: filters.dateTo || null 
        };
      default:
        return { from: null, to: null };
    }
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (filters.datePreset !== 'all') count++;
    if (filters.account !== 'all') count++;
    if (filters.category !== 'all') count++;
    if (filters.type !== 'all') count++;
    if (filters.amountMin || filters.amountMax) count++;
    if (filters.paymentMethod !== 'all') count++;
    return count;
  };

  // Get all accounts (including inactive) to check if transaction belongs to an active account
  const activeAccountIds = accounts.map(a => a.id);

  const filteredTransactions = (statusFilter === 'pending' ? fullPendingTransactions :
                                  statusFilter === 'posted' ? fullPostedTransactions :
                                  fullExcludedTransactions)
  .filter(t => {
    // Only show transactions from active accounts — but skip this filter
    // while accounts are still loading to avoid hiding all transactions
    const transactionAccountId = getTransactionAccountId(t);
    if (!accountsLoading && activeAccountIds.length > 0 && !activeAccountIds.includes(transactionAccountId)) return false;

    const category = chartAccounts.find(c => c.id === t.category_account_id);
    const categoryName = category?.name || '';
    const matchesSearch = searchTerm === '' ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      categoryName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAccount = (selectedAccount === 'all' && filters.account === 'all') ||
      transactionAccountId === selectedAccount ||
      transactionAccountId === filters.account;
    
    // Date filter
    const dateRange = getDateRange();
    let matchesDate = true;
    if (!t.date) {
      matchesDate = false;
    } else if (dateRange.from && dateRange.to) {
      // For custom dates, compare strings directly; for presets, format Date objects
      const fromStr = typeof dateRange.from === 'string' ? dateRange.from : format(dateRange.from, 'yyyy-MM-dd');
      const toStr = typeof dateRange.to === 'string' ? dateRange.to : format(dateRange.to, 'yyyy-MM-dd');
      // Extract just the date portion (yyyy-MM-dd) from transaction date for comparison
      const tDateStr = t.date.substring(0, 10);
      matchesDate = tDateStr >= fromStr && tDateStr <= toStr;
    } else if (dateRange.from) {
      const fromStr = typeof dateRange.from === 'string' ? dateRange.from : format(dateRange.from, 'yyyy-MM-dd');
      const tDateStr = t.date.substring(0, 10);
      matchesDate = tDateStr >= fromStr;
    } else if (dateRange.to) {
      const toStr = typeof dateRange.to === 'string' ? dateRange.to : format(dateRange.to, 'yyyy-MM-dd');
      const tDateStr = t.date.substring(0, 10);
      matchesDate = tDateStr <= toStr;
    }
    
    // Category filter
    const matchesCategory = filters.category === 'all' || t.category_account_id === filters.category;
    
    // Type filter - handle 'expense_income' for showing both but not transfers
    let matchesType = true;
    if (filters.type === 'all') {
      matchesType = true;
    } else if (filters.type === 'expense_income') {
      matchesType = t.type === 'expense' || t.type === 'income';
    } else {
      matchesType = t.type === filters.type;
    }
    
    // Amount filter
    let matchesAmount = true;
    if (filters.amountMin) matchesAmount = t.amount >= parseFloat(filters.amountMin);
    if (filters.amountMax && matchesAmount) matchesAmount = t.amount <= parseFloat(filters.amountMax);
    
    // Payment method filter
    const matchesPaymentMethod = filters.paymentMethod === 'all' || t.payment_method === filters.paymentMethod;
    
    return matchesSearch && matchesAccount && matchesDate && matchesCategory && matchesType && matchesAmount && matchesPaymentMethod;
  });

  // Group categories by type for display
  const expenseCategories = chartAccounts.filter(c => c.class === 'expense');
  const incomeCategories = chartAccounts.filter(c => c.class === 'income');

  const getCategoryById = (id) => chartAccounts.find(c => c.id === id);


  const pendingCount = fullPendingTransactions.filter(t => {
    const isFromActiveAccount = accountsLoading || activeAccountIds.length === 0 || activeAccountIds.includes(t.bank_account_id);
    const matchesAccount = selectedAccount === 'all' || t.bank_account_id === selectedAccount;
    return isFromActiveAccount && matchesAccount;
  }).length;

  const postedCount = fullPostedTransactions.filter(t => {
    const isFromActiveAccount = accountsLoading || activeAccountIds.length === 0 || activeAccountIds.includes(t.bank_account_id);
    const matchesAccount = selectedAccount === 'all' || t.bank_account_id === selectedAccount;
    return isFromActiveAccount && matchesAccount;
  }).length;

  const excludedCount = fullExcludedTransactions.filter(t => {
    const isFromActiveAccount = accountsLoading || activeAccountIds.length === 0 || activeAccountIds.includes(t.bank_account_id);
    const matchesAccount = selectedAccount === 'all' || t.bank_account_id === selectedAccount;
    return isFromActiveAccount && matchesAccount;
  }).length;


  // Unified function to post transaction(s) - handles both single transactions and transfer pairs atomically
  const postTransaction = async (transaction) => {
    // Validate splits first
    const canPost = await handlePostWithSplit(transaction);
    if (!canPost) return false;

    // Validate category requirement (except for transfers and credit card payments)
    const isTransfer = transaction.type === 'transfer';
    const isCCPayment = transaction.type === 'credit_card_payment';
    const isSplit = transaction.is_split;

    const pendingCategoryId = transaction.pending_category_id || transaction.category_account_id;

    if (!isTransfer && !isCCPayment && !isSplit && !transaction.is_transfer_pair && !pendingCategoryId) {
      const suggestion = categorySuggestions[transaction.id];
      if (suggestion?.categoryId) {
        const suggestedId = suggestion.categoryId;
        if (typeof suggestedId === 'string' && suggestedId.startsWith('library-')) {
          const realId = await resolveLibraryCategoryId(suggestedId, activeProfile.id);
          if (realId) {
            await firstsavvy.entities.Transaction.update(transaction.id, { category_account_id: realId, pending_category_id: null });
            transaction = { ...transaction, category_account_id: realId, pending_category_id: null };
          }
        } else {
          await firstsavvy.entities.Transaction.update(transaction.id, { category_account_id: suggestedId, pending_category_id: null });
          transaction = { ...transaction, category_account_id: suggestedId, pending_category_id: null };
        }
      } else {
        toast.error('Please select a category before posting');
        return false;
      }
    }

    if (pendingCategoryId && typeof pendingCategoryId === 'string' && pendingCategoryId.startsWith('library-')) {
      const realId = await resolveLibraryCategoryId(pendingCategoryId, activeProfile.id);
      if (!realId) {
        toast.error('Failed to activate category. Please try again.');
        return false;
      }
      await firstsavvy.entities.Transaction.update(transaction.id, { category_account_id: realId, pending_category_id: null });
      transaction = { ...transaction, category_account_id: realId, pending_category_id: null };
    }

    // Optimistically move the transaction to posted in the cache for instant UI feedback
    const previousPending = queryClient.getQueryData(['fullPendingTransactions']);
    const previousPosted = queryClient.getQueryData(['fullPostedTransactions']);

    const updatedTransaction = { ...transaction, status: 'posted' };
    queryClient.setQueryData(['fullPendingTransactions'],
      (previousPending || []).filter(t => t.id !== transaction.id)
    );
    queryClient.setQueryData(['fullPostedTransactions'],
      [...(previousPosted || []).filter(t => t.id !== transaction.id), updatedTransaction]
    );

    // Post single transaction
    const result = await transactionService.postTransaction(transaction.id);
    if (result.error) {
      queryClient.setQueryData(['fullPendingTransactions'], previousPending);
      queryClient.setQueryData(['fullPostedTransactions'], previousPosted);
      toast.error('Failed to post transaction. Please try again.');
      return false;
    }

    queryClient.invalidateQueries(['fullPendingTransactions']);
    queryClient.invalidateQueries(['fullPostedTransactions']);
    queryClient.invalidateQueries(['je-entry-numbers']);
    toast.success('Transaction posted');
    return true;
  };

  const handleImportComplete = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
    toast.success('Transactions imported successfully');
    setReviewDialogOpen(false);
    setExtractedData(null);
  };

  const startResize = (column, e) => {
    e.preventDefault();
    setResizing({ column, startX: e.clientX, startWidth: columnWidths[column] });
  };

  React.useEffect(() => {
    if (!resizing) return;

    const handleMouseMove = (e) => {
      const diff = e.clientX - resizing.startX;
      const newWidth = Math.max(50, resizing.startWidth + diff);
      setColumnWidths(prev => ({ ...prev, [resizing.column]: newWidth }));
    };

    const handleMouseUp = () => {
      setResizing(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizing]);

  React.useEffect(() => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  }, [selectedAccount]);

  // Set match mode when expanded if there are potential matches or existing relationship
  React.useEffect(() => {
    if (expandedTransactionId) {
      const transaction = transactions.find(t => t.id === expandedTransactionId);
      if (transaction) {
        // Only set defaults if user hasn't manually overridden for this transaction
        const hasManualOverride = manualActionOverrides[expandedTransactionId];

        if (!hasManualOverride) {
          // Check for existing database relationship first (using isMatched)
          if (isMatched(transaction)) {
            const paired = findPairedTransfer(transaction);

            if (paired) {
              setManualActionOverrides(prev => ({
                ...prev,
                [expandedTransactionId]: 'match'
              }));
              setSelectedMatches(prev => ({
                ...prev,
                [expandedTransactionId]: paired.id,
                [paired.id]: expandedTransactionId
              }));
            }
          } else {
            // No existing relationship - check for potential matches
            const potentialMatches = findPotentialMatches(transaction);
            if (potentialMatches.length > 0) {
              // Set to match mode to show the suggestions
              setManualActionOverrides(prev => ({
                ...prev,
                [expandedTransactionId]: 'match'
              }));

              // Auto-select the best (highest confidence) potential match
              const bestMatch = potentialMatches.reduce((best, match) => {
                const conf = calculateMatchConfidence(transaction, match);
                const bestConf = calculateMatchConfidence(transaction, best);
                return conf > bestConf ? match : best;
              });

              setSuggestedMatches(prev => ({
                ...prev,
                [expandedTransactionId]: bestMatch.id,
              }));

              setSelectedMatches(prev => ({
                ...prev,
                [expandedTransactionId]: bestMatch.id,
                [bestMatch.id]: expandedTransactionId,
              }));
            }
          }
        }
      }
    }
  }, [expandedTransactionId]);


  return (
      <>
        <Card className="shadow-sm border-slate-200">
        <CardContent className="p-0">
          {/* Tabs & Top Actions */}
          <div className="border-b border-slate-200 px-4 pt-4">

            {/* Row 1: all controls — desktop */}
            <div className="hidden sm:flex items-center gap-2 mb-3">
              <AccountDropdown
                value={selectedAccount}
                onValueChange={setSelectedAccount}
                showPendingCounts={true}
                transactions={fullPendingTransactions}
                accounts={accounts}
                className="w-48 shrink-0"
                triggerClassName="w-full h-9 hover:bg-slate-50"
              />
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-9 w-full"
                />
              </div>

              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 relative shrink-0"
                onClick={() => setFilterPanelOpen(true)}
              >
                <SlidersHorizontal className="w-4 h-4" />
                {getActiveFilterCount() > 0 && (
                  <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-semibold">
                    {getActiveFilterCount()}
                  </span>
                )}
              </Button>

              <div className="flex items-center gap-1 ml-auto shrink-0">
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Printer className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Download className="w-4 h-4" />
                </Button>
                <ClickThroughDropdownMenu>
                  <ClickThroughDropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Settings className="w-4 h-4" />
                    </Button>
                  </ClickThroughDropdownMenuTrigger>
                  <ClickThroughDropdownMenuContent align="end">
                    <ClickThroughDropdownMenuItem onClick={handleResetViewSettings}>
                      Reset View Settings
                    </ClickThroughDropdownMenuItem>
                  </ClickThroughDropdownMenuContent>
                </ClickThroughDropdownMenu>
              </div>
            </div>

            {/* Row 2: status tabs only — desktop */}
            <div className="hidden sm:flex items-center pb-3">
              <Tabs value={statusFilter} onValueChange={setStatusFilter}>
                <TabsList>
                  <TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger>
                  <TabsTrigger value="posted">Posted</TabsTrigger>
                  <TabsTrigger value="excluded">Excluded</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Row 1: account + actions — mobile */}
            <div className="flex sm:hidden items-center gap-2 mb-3 min-w-0">
              <AccountDropdown
                value={selectedAccount}
                onValueChange={setSelectedAccount}
                showPendingCounts={true}
                transactions={fullPendingTransactions}
                accounts={accounts}
                className="flex-1 min-w-0"
                triggerClassName="w-full h-9 hover:bg-slate-50"
              />
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 relative shrink-0"
                onClick={() => setFilterPanelOpen(true)}
              >
                <SlidersHorizontal className="w-4 h-4" />
                {getActiveFilterCount() > 0 && (
                  <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-semibold">
                    {getActiveFilterCount()}
                  </span>
                )}
              </Button>
              <ClickThroughDropdownMenu>
                <ClickThroughDropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="h-9 w-9">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </ClickThroughDropdownMenuTrigger>
                <ClickThroughDropdownMenuContent align="end">
                  <ClickThroughDropdownMenuItem>
                    <Printer className="w-4 h-4 mr-2" />
                    Print
                  </ClickThroughDropdownMenuItem>
                  <ClickThroughDropdownMenuItem>
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </ClickThroughDropdownMenuItem>
                  <ClickThroughDropdownMenuItem onClick={handleResetViewSettings}>
                    <Settings className="w-4 h-4 mr-2" />
                    Reset View Settings
                  </ClickThroughDropdownMenuItem>
                </ClickThroughDropdownMenuContent>
              </ClickThroughDropdownMenu>
            </div>

            {/* Search & Filters — mobile */}
            <div className="flex sm:hidden items-center gap-2 pb-3">
              {mobileSearchOpen ? (
                <>
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      autoFocus
                      placeholder="Search transactions"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 h-9 w-full"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={() => { setMobileSearchOpen(false); setSearchTerm(''); }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Tabs value={statusFilter} onValueChange={setStatusFilter} className="flex-1 min-w-0 block">
                    <TabsList className="w-full flex">
                      <TabsTrigger value="pending" className="flex-1 text-xs px-2">Pending ({pendingCount})</TabsTrigger>
                      <TabsTrigger value="posted" className="flex-1 text-xs px-2">Posted</TabsTrigger>
                      <TabsTrigger value="excluded" className="flex-1 text-xs px-2">Excl.</TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={() => setMobileSearchOpen(true)}
                  >
                    <Search className="w-4 h-4" />
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Table */}
          <div ref={tableContainerRef} className="max-h-[520px] overflow-auto relative">
            <table className="w-max min-w-full" style={{ tableLayout: 'auto' }}>
              <colgroup>
                <col style={{ width: 70, minWidth: 70 }} />
                {selectedAccount === 'all' && <col style={{ width: columnWidths.account, minWidth: 50 }} />}
                <col style={{ width: columnWidths.description, minWidth: 100 }} />
                <col style={{ width: 1 }} />
                                      <col style={{ width: 1 }} />
                <col style={{ width: columnWidths.fromTo, minWidth: 100 }} />
                <col style={{ width: columnWidths.categorize, minWidth: 100 }} />
                <col style={{ width: 20, minWidth: 20, maxWidth: 20 }} />
              </colgroup>
              <thead className="sticky top-0 z-30 bg-slate-100 shadow-sm">
                <tr className="bg-slate-100 h-8">
                  <th className="font-semibold text-slate-700 border-r border-slate-200 bg-slate-100 text-left pl-2 pr-1 py-2">
                   Date
                  </th>
                  {selectedAccount === 'all' && (
                                           <th className="font-semibold text-slate-700 border-r border-slate-200 relative bg-slate-100 text-left px-4 pl-2 py-2" style={{ width: columnWidths.account }}>
                                             Account
                                             <div 
                                               className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-400"
                                               onMouseDown={(e) => startResize('account', e)}
                                             />
                                           </th>
                                          )}
                  <th className="font-semibold text-slate-700 border-r border-slate-200 relative bg-slate-100 text-left px-4 pl-2 py-2" style={{ width: columnWidths.description }}>
                   Description
                   <div 
                     className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-400"
                     onMouseDown={(e) => startResize('description', e)}
                   />
                  </th>
                  <th className="font-semibold text-slate-700 border-r border-slate-200 bg-slate-100 text-left pl-2 py-2 whitespace-nowrap">
                   Spent
                  </th>
                  <th className="font-semibold text-slate-700 border-r border-slate-200 bg-slate-100 text-left pl-2 py-2 whitespace-nowrap">
                   Received
                  </th>
                  <th className="font-semibold text-slate-700 border-r border-slate-200 relative bg-slate-100 text-left px-4 pl-2 py-2" style={{ width: columnWidths.fromTo }}>
                   From/To
                   <div 
                     className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-400"
                     onMouseDown={(e) => startResize('fromTo', e)}
                   />
                  </th>
                  <th className="font-semibold text-slate-700 border-r border-slate-200 relative bg-slate-100 text-left px-4 pl-2 py-2" style={{ width: columnWidths.categorize }}>
                   Categorize
                   <div 
                     className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-400"
                     onMouseDown={(e) => startResize('categorize', e)}
                   />
                  </th>
                  <th className="font-semibold text-slate-700 bg-slate-100 text-left pl-2 pr-0 py-2 whitespace-nowrap">
                   Action
                  </th>
                  </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={selectedAccount === 'all' ? 9 : 8} className="text-center py-12 text-slate-500">
                      No transactions found
                    </td>
                  </tr>
                  ) : (
                  filteredTransactions.map((transaction, index) => {
                    const transactionAccountId = getTransactionAccountId(transaction);
                    const account = accounts.find(a => a.id === transactionAccountId);
                    return (
                      <React.Fragment key={transaction.id}>
                        <tr
                          className={`${index % 2 === 0 ? 'bg-white' : 'bg-slate-50'} h-8 ${statusFilter === 'pending' ? 'cursor-pointer' : ''} ${expandedTransactionId === transaction.id ? 'bg-slate-100 border-t border-l border-r border-blue-500' : ''}`}
                          onClick={(e) => {
                            if (statusFilter !== 'pending') return;
                            const targetNode = e.target;
                            if (targetNode.closest('input') || targetNode.closest('button') || targetNode.closest('[role="combobox"]') || targetNode.closest('[data-dropdown-menu]')) {
                              return;
                            }
                            const newExpandedId = expandedTransactionId === transaction.id ? null : transaction.id;
                            setExpandedTransactionId(newExpandedId);
                          }}
                        >
                          <td className="text-sm border-r border-slate-200 py-1 pl-2 pr-1">
                            <div className="flex flex-col gap-0.5">
                              <span>
                                {transaction.date && !isNaN(new Date(transaction.date).getTime())
                                  ? format(parseISO(transaction.date), 'MM/dd/yy')
                                  : 'Invalid'}
                              </span>
                            </div>
                          </td>
                        {selectedAccount === 'all' && (
                                                        <td className="text-sm border-r border-slate-200 py-1 px-4 pl-2 whitespace-nowrap overflow-hidden text-ellipsis" style={{ width: columnWidths.account, minWidth: columnWidths.account, maxWidth: columnWidths.account }}>
                                                          {account ? `${getAccountDisplayName(account)}${account.account_number ? ` (${account.account_number})` : ''}` : 'N/A'}
                                                        </td>
                                                      )}
                        <td className="text-sm border-r border-slate-200 py-1 px-4 pl-2" style={{ width: columnWidths.description, minWidth: columnWidths.description, maxWidth: columnWidths.description }}>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              {isSplitMode(transaction.id) ? (
                                <span className="text-xs px-1 text-blue-600 font-medium">Split</span>
                              ) : transaction.is_split ? (
                                <span className="text-xs px-1 text-blue-600 font-medium">Split</span>
                              ) : statusFilter === 'pending' || statusFilter === 'posted' ? (
                                <Input
                                  defaultValue={formatTransactionDescription(transaction.description)}
                                  disabled={!activeAccountIds.includes(transaction.bank_account_id)}
                                  className="h-7 text-xs border-transparent bg-transparent shadow-none hover:border-slate-300 hover:bg-white focus:border-slate-300 focus:bg-white transition-colors px-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                  onBlur={(e) => {
                                    if (e.target.value !== formatTransactionDescription(transaction.description)) {
                                      updateMutation.mutate({
                                        id: transaction.id,
                                        data: { description: e.target.value }
                                      });
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.target.blur();
                                    }
                                  }}
                                />
                              ) : (
                                <span className="text-xs px-1">{formatTransactionDescription(transaction.description)}</span>
                              )}
                            </div>
                          </div>
                        </td>
                                                    <td className="text-right text-sm border-r border-slate-200 py-1 pl-1 pr-2 whitespace-nowrap">
                                                      {(transaction.type === 'expense' || ((transaction.type === 'transfer' || transaction.type === 'credit_card_payment') && isTransferOutflow(transaction))) && (
                                                        <span>
                                                          ${Math.abs(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </span>
                                                      )}
                                                    </td>
                                                    <td className="text-right text-sm border-r border-slate-200 py-1 pl-1 pr-2 whitespace-nowrap">
                                                      {(transaction.type === 'income' || ((transaction.type === 'transfer' || transaction.type === 'credit_card_payment') && !isTransferOutflow(transaction))) && (
                                                        <span>
                                                          ${Math.abs(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </span>
                                                      )}
                                                    </td>
                        <td className="border-r border-slate-200 py-1 px-4 pl-2" style={{ width: columnWidths.fromTo, minWidth: columnWidths.fromTo, maxWidth: columnWidths.fromTo }}>
                          {(() => {
                            // For transfers/credit card payments that are actually paired, show the paired account name (not editable)
                            if (isMatched(transaction) && (transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || transaction.is_transfer_pair)) {
                              const paired = findPairedTransfer(transaction);
                              if (paired) {
                                const pairedAccount = allActiveAccounts.find(a => a.id === paired.bank_account_id) || accounts.find(a => a.id === paired.bank_account_id);
                                return <span className="text-xs px-1">{pairedAccount ? getAccountDisplayName(pairedAccount) : '—'}</span>;
                              }
                            }

                            // Determine if we're in Match mode (same logic as the tabs)
                            const isInMatchMode = statusFilter === 'pending' && (() => {
                              const override = manualActionOverrides[transaction.id];
                              if (override === 'match') return true;
                              if (override === 'post') return false;

                              // Default logic
                              if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))) {
                                return !!findPairedTransfer(transaction);
                              }

                              // Check if there are potential matches
                              const matches = findPotentialMatches(transaction);
                              const oppositeMatches = findOppositeAmountMatches(transaction);
                              return matches.length > 0 || oppositeMatches.length > 0;
                            })();

                            if (isInMatchMode) {
                              const pairedTransactionId = selectedMatches[transaction.id];
                              const pairedTransaction = pairedTransactionId ? transactions.find(t => t.id === pairedTransactionId) : null;

                              // If there's a matched pair (checkbox selected), show the paired account automatically
                              if (pairedTransaction) {
                                const pairedAccountId = pairedTransaction.bank_account_id;

                                return (
                                  <div onClick={(e) => e.stopPropagation()}>
                                    <AccountDropdown
                                      value={pairedAccountId || ''}
                                      onValueChange={(accountId) => {
                                        // Account is automatically determined by the paired transaction
                                      }}
                                      accounts={allActiveAccounts}
                                      showAllOption={false}
                                      disabled={true}
                                      triggerClassName="w-full h-7 border-transparent bg-transparent shadow-none text-xs pointer-events-none"
                                      placeholder="Select account"
                                    />
                                  </div>
                                );
                              }

                              // If in match mode but no pair selected, show account dropdown
                              return (
                                <div onClick={(e) => e.stopPropagation()}>
                                  <AccountDropdown
                                    value={''}
                                    onValueChange={(accountId) => {
                                      // Account selection handled through checkboxes in match suggestions
                                    }}
                                    accounts={allActiveAccounts}
                                    showAllOption={false}
                                    disabled={true}
                                    triggerClassName="w-full h-7 border-transparent bg-transparent shadow-none hover:border-slate-300 hover:bg-white focus:border-slate-300 focus:bg-white transition-colors text-xs"
                                    placeholder="Select account"
                                  />
                                </div>
                              );
                            }

                            // For regular transactions, show editable contact dropdown
                            return (
                              <div onClick={(e) => e.stopPropagation()}>
                                <ContactDropdown
                                  value={transaction.contact_id}
                                  aiSuggestionId={contactSuggestions[transaction.id]?.contactId}
                                  aiSuggestionIds={contactSuggestions[transaction.id]?.allSuggestions}
                                  onValueChange={(value) => {
                                    if (!activeAccountIds.includes(transaction.bank_account_id)) return;
                                    updateMutation.mutate({
                                      id: transaction.id,
                                      data: {
                                        contact_id: value,
                                        contact_manually_set: true
                                      }
                                    });
                                  }}
                                  transactionDescription={transaction.description}
                                  disabled={!activeAccountIds.includes(transaction.bank_account_id)}
                                  onAddNew={(searchTerm) => {
                                    setContactSearchTerm(searchTerm);
                                    setTriggeringContactTransactionId(transaction.id);
                                    setAddContactSheetOpen(true);
                                  }}
                                  triggerClassName="w-full h-7 border-transparent bg-transparent shadow-none hover:border-slate-300 hover:bg-white focus:border-slate-300 focus:bg-white transition-colors text-xs"
                                  placeholder="Select contact"
                                />
                              </div>
                            );
                          })()}
                        </td>
                        <td className="border-r border-slate-200 py-1 px-4 pl-2" style={{ width: columnWidths.categorize, minWidth: columnWidths.categorize, maxWidth: columnWidths.categorize }}>
                          {(() => {
                            if (isSplitMode(transaction.id)) {
                              return <span className="text-xs px-1 text-blue-600 font-medium">Split</span>;
                            }

                            if (transaction.is_split && !isSplitMode(transaction.id)) {
                              return <span className="text-xs px-1 text-blue-600 font-medium">Split</span>;
                            }


                            // For refunds, show refund indicator
                            if (transaction.type === 'income' && transaction.original_type === 'expense') {
                              return <span className="text-xs px-1 text-emerald-600 font-medium">Refund</span>;
                            }


                            // For transfers and credit card payments in posted, show read-only labels
                            if (statusFilter === 'posted' && (transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction)))) {
                              if (transaction.type === 'credit_card_payment') {
                                return <span className="text-xs px-1">Credit Card Payment</span>;
                              }
                              return <span className="text-xs px-1">Bank Transfer</span>;
                            }

                            // Determine if we're in Match mode
                            const isInMatchMode = statusFilter === 'pending' && (() => {
                              const override = manualActionOverrides[transaction.id];
                              if (override === 'match') return true;
                              if (override === 'post') return false;

                              // Default logic
                              if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))) {
                                return !!findPairedTransfer(transaction);
                              }

                              // Check if there are potential matches
                              const matches = findPotentialMatches(transaction);
                              const oppositeMatches = findOppositeAmountMatches(transaction);
                              return matches.length > 0 || oppositeMatches.length > 0;
                            })();

                            return (
                              <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 w-full min-w-0">
                                {transaction.applied_rule_id && !autoLearnedRuleIds.has(transaction.applied_rule_id) && categoryRuleIds.has(transaction.applied_rule_id) && (
                                  <Badge variant="secondary" className="h-4 px-1 text-[9px] font-normal bg-blue-50 text-blue-700 border-blue-200 flex-shrink-0">
                                    RULE
                                  </Badge>
                                )}
                                <div className="flex-1 min-w-0">
                                  <CategoryDropdown
                                    value={(transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))) ? (transaction.type === 'credit_card_payment' ? 'credit_card_payment' : 'transfer') : (transaction.pending_category_id || transaction.category_account_id)}
                                    aiSuggestionId={categorySuggestions[transaction.id]?.categoryId}
                                    aiSuggestionIds={categorySuggestions[transaction.id]?.allSuggestions}
                                    matchMode={isInMatchMode}
                                    onValueChange={async (value) => {
                                      if (!activeAccountIds.includes(transaction.bank_account_id)) return;

                                      if (value === 'transfer' || value === 'credit_card_payment') {
                                        const updateData = { type: value, category_account_id: null };
                                        const pairId = transaction.cc_payment_pair_id || transaction.transfer_pair_id;

                                        if (transaction.type === 'credit_card_payment' && value === 'transfer') {
                                          updateData.transfer_pair_id = transaction.cc_payment_pair_id;
                                          updateData.cc_payment_pair_id = null;
                                          updateData.cc_payment_review_status = null;

                                          if (pairId) {
                                            const { data: paired } = await firstsavvy
                                              .from('transactions')
                                              .select('*')
                                              .eq('cc_payment_pair_id', pairId)
                                              .neq('id', transaction.id)
                                              .maybeSingle();

                                            if (paired) {
                                              updateMutation.mutate({
                                                id: paired.id,
                                                data: {
                                                  transfer_pair_id: pairId,
                                                  cc_payment_pair_id: null,
                                                  type: 'transfer',
                                                  cc_payment_review_status: null
                                                }
                                              });
                                            }
                                          }
                                        } else if (transaction.type === 'transfer' && value === 'credit_card_payment') {
                                          updateData.cc_payment_pair_id = transaction.transfer_pair_id;
                                          updateData.transfer_pair_id = null;
                                          updateData.cc_payment_review_status = 'unreviewed';

                                          if (pairId) {
                                            const { data: paired } = await firstsavvy
                                              .from('transactions')
                                              .select('*')
                                              .eq('transfer_pair_id', pairId)
                                              .neq('id', transaction.id)
                                              .maybeSingle();

                                            if (paired) {
                                              updateMutation.mutate({
                                                id: paired.id,
                                                data: {
                                                  cc_payment_pair_id: pairId,
                                                  transfer_pair_id: null,
                                                  type: 'credit_card_payment',
                                                  cc_payment_review_status: 'unreviewed'
                                                }
                                              });
                                            }
                                          }
                                        }

                                        updateMutation.mutate({
                                          id: transaction.id,
                                          data: updateData
                                        });
                                        return;
                                      }

                                      let categoryValue = value === '' ? null : value;

                                      let updateData;
                                      if (categoryValue && typeof categoryValue === 'string' && categoryValue.startsWith('library-')) {
                                        updateData = { pending_category_id: categoryValue, category_account_id: null };
                                      } else {
                                        updateData = { category_account_id: categoryValue, pending_category_id: null };
                                      }

                                      if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment') {
                                        updateData.type = null;
                                        updateData.transfer_pair_id = null;
                                        updateData.cc_payment_pair_id = null;
                                        updateData.cc_payment_review_status = null;
                                        updateData.paired_transfer_id = null;
                                        updateData.is_transfer_pair = false;

                                        // Also unlink the paired transaction so it doesn't stay orphaned
                                        const pairId = transaction.transfer_pair_id || transaction.cc_payment_pair_id || transaction.paired_transfer_id;
                                        if (pairId) {
                                          firstsavvy
                                            .from('transactions')
                                            .update({
                                              type: null,
                                              transfer_pair_id: null,
                                              cc_payment_pair_id: null,
                                              cc_payment_review_status: null,
                                              paired_transfer_id: null,
                                              is_transfer_pair: false
                                            })
                                            .or(`transfer_pair_id.eq.${pairId},cc_payment_pair_id.eq.${pairId},paired_transfer_id.eq.${transaction.id}`)
                                            .neq('id', transaction.id)
                                            .then(() => {
                                              queryClient.invalidateQueries(['transactions']);
                                            });
                                        }
                                      }

                                      updateMutation.mutate({
                                        id: transaction.id,
                                        data: updateData
                                      });
                                    }}
                                    transactionType={transaction.type}
                                    disabled={!activeAccountIds.includes(transaction.bank_account_id)}
                                    onAddNew={(searchTerm) => {
                                      setCategorySearchTerm(searchTerm);
                                      setTriggeringTransactionId(transaction.id);
                                      setTriggeringTransactionType(transaction.type);
                                      setAddAccountSheetOpen(true);
                                    }}
                                    triggerClassName="w-full h-7 border-transparent bg-transparent shadow-none hover:border-slate-300 hover:bg-white focus:border-slate-300 focus:bg-white transition-colors text-xs"
                                    placeholder="Select category"
                                    isTransactionTransfer={transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))}
                                    transactionAmount={transaction.amount}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-1 pl-2 pr-1 whitespace-nowrap text-left">
                        {(() => {
                          const isInactiveAccount = !activeAccountIds.includes(transaction.bank_account_id);
                          if (isInactiveAccount) {
                            return <span className="text-xs text-slate-400 italic">Inactive</span>;
                          }

                          if (statusFilter === 'pending') {
                            return (
                              <div className="flex items-center justify-start gap-1 pl-1">
                                {(() => {
                                  const manualAction = manualActionOverrides[transaction.id];

                                  // Determine current tab
                                  const currentTab = (() => {
                                    if (isMatched(transaction)) return 'match';
                                    if (manualActionOverrides[transaction.id]) return manualActionOverrides[transaction.id];
                                    if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))) {
                                      return findPairedTransfer(transaction) ? 'match' : 'post';
                                    }
                                    const matches = findPotentialMatches(transaction);
                                    const oppositeMatches = findOppositeAmountMatches(transaction);
                                    return (matches.length > 0 || oppositeMatches.length > 0) ? 'match' : 'post';
                                  })();

                                  let actionText, actionHandler;

                                  if (currentTab === 'match') {
                                    actionText = 'Match';
                                    actionHandler = () => {
                                      const isPairedTransfer = transaction.type === 'transfer' || transaction.type === 'credit_card_payment';
                                      const hasSelection = selectedMatches[transaction.id];
                                      if (isPairedTransfer || hasSelection) {
                                        handleMatchClick(transaction);
                                      } else {
                                        const matches = findPotentialMatches(transaction);
                                        setMatchingTransaction(transaction);
                                        setPotentialMatches(matches);
                                        setMatchDialogOpen(true);
                                      }
                                    };
                                  } else {
                                    actionText = 'Post';
                                    actionHandler = async () => {
                                      // Use unified postTransaction function to handle transfer pairs atomically
                                      await postTransaction(transaction);
                                    };
                                  }

                                  const rowMatches = (transaction.type === 'transfer' || transaction.type === 'credit_card_payment')
                                    ? [findPairedTransfer(transaction)].filter(Boolean)
                                    : findPotentialMatches(transaction);
                                  const rowHasSelection = selectedMatches[transaction.id];

                                  return (
                                    <button
                                      className="text-xs text-blue-600 hover:underline"
                                      onClick={(e) => {
                                        e?.stopPropagation();
                                        if (actionText === 'Match') {
                                          const isPairedTransfer = transaction.type === 'transfer' || transaction.type === 'credit_card_payment';
                                          if (isPairedTransfer || rowHasSelection || rowMatches.length === 0) {
                                            handleMatchClick(transaction);
                                          } else {
                                            actionHandler();
                                          }
                                        } else {
                                          actionHandler();
                                        }
                                      }}
                                    >
                                      {actionText}
                                    </button>
                                  );
                                })()}
                                  <div className="border-l border-slate-300 h-4" />
                                  <div data-dropdown-menu className="px-2">
                                    <ClickThroughDropdownMenu>
                                      <ClickThroughDropdownMenuTrigger asChild>
                                        <button
                                          className="text-slate-600 hover:text-slate-900 p-1"
                                          onClick={(e) => e?.stopPropagation()}
                                        >
                                          <ChevronDown className="w-4 h-4" />
                                        </button>
                                      </ClickThroughDropdownMenuTrigger>
                                    <ClickThroughDropdownMenuContent>
                                      <ClickThroughDropdownMenuItem
                                        onClick={(e) => {
                                          e?.stopPropagation();
                                          setExpandedTransactionId(expandedTransactionId === transaction.id ? null : transaction.id);
                                        }}
                                      >
                                        Edit
                                      </ClickThroughDropdownMenuItem>
                                      <ClickThroughDropdownMenuItem
                                        onClick={(e) => {
                                          e?.stopPropagation();
                                          if (isSplitMode(transaction.id)) {
                                            cancelSplitMode(transaction.id, transaction);
                                          } else {
                                            initializeSplitMode(transaction);
                                            setExpandedTransactionId(transaction.id);
                                          }
                                        }}
                                        disabled={isMatched(transaction) || transaction.type === 'transfer' || transaction.type === 'credit_card_payment'}
                                      >
                                        Split
                                      </ClickThroughDropdownMenuItem>
                                      <ClickThroughDropdownMenuItem
                                        onClick={(e) => {
                                          e?.stopPropagation();
                                          updateMutation.mutate({
                                            id: transaction.id,
                                            data: { status: 'excluded' }
                                          });
                                        }}
                                      >
                                        Exclude
                                      </ClickThroughDropdownMenuItem>
                                      <ClickThroughDropdownMenuItem
                                        onClick={async (e) => {
                                          e?.stopPropagation();
                                          if (transaction.applied_rule_id) {
                                            try {
                                              const { data: rule, error } = await firstsavvy
                                                .from('transaction_rules')
                                                .select('*')
                                                .eq('id', transaction.applied_rule_id)
                                                .single();

                                              if (error) throw error;

                                              setEditingRule(rule);
                                              setRuleMode('edit');
                                              setRuleSourceTransaction(transaction);
                                              setQuickRuleDialogOpen(true);
                                            } catch (error) {
                                              toast.error('Failed to load rule');
                                            }
                                          } else {
                                            setRuleMode('create');
                                            setEditingRule(null);
                                            setRuleSourceTransaction(transaction);
                                            setQuickRuleDialogOpen(true);
                                          }
                                        }}
                                        disabled={transaction.type === 'transfer' || transaction.type === 'credit_card_payment'}
                                      >
                                        {transaction.applied_rule_id ? 'Edit Rule' : 'Create Rule'}
                                      </ClickThroughDropdownMenuItem>
                                    </ClickThroughDropdownMenuContent>
                                  </ClickThroughDropdownMenu>
                                  </div>
                                </div>
                              );
                            }

                            if (statusFilter === 'posted') {
                              return (
                                <button
                                  className="text-xs text-blue-600 hover:underline"
                                  onClick={async (e) => {
                                    e?.stopPropagation();
                                    try {
                                      const { data, error } = await firstsavvy.rpc('undo_posted_transaction', {
                                        p_transaction_id: transaction.id
                                      });

                                      if (error) {
                                        console.error('RPC Error:', error);
                                        toast.error(error.message || 'Failed to undo transaction');
                                        return;
                                      }

                                      if (data?.success) {
                                        toast.success(`Transaction moved back to pending`);
                                        queryClient.invalidateQueries(['transactions']);
                                        queryClient.invalidateQueries(['journal-entries']);
                                      } else {
                                        console.error('Function returned error:', data);
                                        toast.error(data?.error || 'Failed to undo transaction');
                                      }
                                    } catch (error) {
                                      console.error('Error undoing transaction:', error);
                                      toast.error(error.message || 'Failed to undo transaction');
                                    }
                                  }}
                                >
                                  Undo
                                </button>
                              );
                            }

                            if (statusFilter === 'excluded') {
                              return (
                                <button
                                  className="text-xs text-blue-600 hover:underline"
                                  onClick={(e) => {
                                    e?.stopPropagation();
                                    updateMutation.mutate({
                                      id: transaction.id,
                                      data: { status: 'pending' }
                                    });
                                    if (isMatched(transaction)) {
                                      const pairedTransaction = findPairedTransfer(transaction);
                                      if (pairedTransaction) {
                                        updateMutation.mutate({
                                          id: pairedTransaction.id,
                                          data: { status: 'pending' }
                                        });
                                      }
                                    }
                                    if (transaction.is_split) {
                                      initializeSplitMode(transaction);
                                    }
                                  }}
                                >
                                  Undo
                                </button>
                              );
                            }

                            return null;
                          })()}
                        </td>
                        </tr>

                        {expandedTransactionId === transaction.id && (
                          <tr className={`${index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                            <td colSpan={selectedAccount === 'all' ? 9 : 8} className="p-0 border-l border-r border-b border-blue-500">
                              <div className="bg-slate-50">
                                {activeAccountIds.includes(transaction.bank_account_id) ? (
                                  <div>
                                    {/* Toggle Section */}
                                    <div className="pt-2 px-4">
                                    {/* Split Mode UI */}
                                    {isSplitMode(transaction.id) ? (
                                      <div>
                                        <div className="flex items-center justify-between mb-2">
                                          <Label className="text-sm font-semibold text-slate-700">Split Transaction</Label>
                                          {loadingSplits.has(transaction.id) && (
                                            <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                                          )}
                                        </div>

                                        <div className="flex gap-4">
                                          {(() => {
                                            const validation = getSplitValidation(transaction);
                                            let statusColor = 'text-slate-600';
                                            let statusText = 'Enter amounts';

                                            if (validation.splitTotal > 0) {
                                              if (Math.abs(validation.difference) < 0.01) {
                                                statusColor = 'text-emerald-600';
                                                statusText = 'Valid';
                                              } else if (validation.splitTotal > validation.totalAmount) {
                                                statusColor = 'text-red-600';
                                                statusText = `Over by $${Math.abs(validation.difference).toFixed(2)}`;
                                              } else {
                                                statusColor = 'text-amber-600';
                                                statusText = `Remaining: $${validation.difference.toFixed(2)}`;
                                              }
                                            }

                                            return (
                                              <div className="bg-slate-100 rounded-md p-2 space-y-1 flex-shrink-0 w-48">
                                                <div className="flex items-center justify-between text-xs">
                                                  <span className="text-slate-600">Transaction Total:</span>
                                                  <span className="font-semibold">${validation.totalAmount.toFixed(2)}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-xs">
                                                  <span className="text-slate-600">Split Total:</span>
                                                  <span className="font-semibold">${validation.splitTotal.toFixed(2)}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-xs font-semibold pt-1 border-t border-slate-300">
                                                  <span className={statusColor}>Status:</span>
                                                  <span className={statusColor}>{statusText}</span>
                                                </div>
                                              </div>
                                            );
                                          })()}

                                          <div className="flex-1 space-y-1">
                                            <div className="grid grid-cols-[1fr_120px_1fr_40px] gap-2">
                                              <Label className="text-xs text-slate-600">Description</Label>
                                              <Label className="text-xs text-slate-600">Amount</Label>
                                              <Label className="text-xs text-slate-600">Category</Label>
                                              <div></div>
                                            </div>

                                            {splitLineItems[transaction.id]?.map((line, lineIndex) => (
                                              <div key={line.id} className="grid grid-cols-[1fr_120px_1fr_40px] gap-2 items-center">
                                                <Input
                                                  value={line.description || ''}
                                                  onChange={(e) => updateSplitLine(transaction.id, lineIndex, 'description', e.target.value)}
                                                  className="h-8 text-xs"
                                                  placeholder="Description"
                                                />
                                                <CalculatorAmountInput
                                                  value={parseFloat(line.amount) || 0}
                                                  onChange={(value) => updateSplitLine(transaction.id, lineIndex, 'amount', value)}
                                                  className="h-8 text-xs"
                                                  placeholder={(() => {
                                                    const remaining = getRemainingAmount(transaction, lineIndex);
                                                    return remaining > 0 ? remaining.toFixed(2) : '0.00';
                                                  })()}
                                                />
                                                <CategoryDropdown
                                                  value={line.category_account_id || ''}
                                                  onValueChange={(value) => updateSplitLine(transaction.id, lineIndex, 'category_account_id', value)}
                                                  transactionType={transaction.type}
                                                  triggerClassName="h-8 text-xs border-slate-300"
                                                  placeholder="Select category"
                                                  onAddNew={(searchTerm) => {
                                                    setCategorySearchTerm(searchTerm);
                                                    setTriggeringTransactionId(transaction.id);
                                                    setTriggeringTransactionType(transaction.type);
                                                    setAddAccountSheetOpen(true);
                                                  }}
                                                />
                                                {splitLineItems[transaction.id].length > 2 && (
                                                  <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-8 w-8 p-0 text-slate-400 hover:text-red-600"
                                                    onClick={() => removeSplitLine(transaction.id, lineIndex)}
                                                  >
                                                    <Trash2 className="w-3 h-3" />
                                                  </Button>
                                                )}
                                              </div>
                                            ))}

                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="h-8 text-xs"
                                              onClick={() => addSplitLine(transaction.id, transaction)}
                                            >
                                              <Plus className="w-3 h-3 mr-1" />
                                              Add Split Line
                                            </Button>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        {statusFilter === 'pending' && (
                                          <div className="flex items-center gap-2">
                                            <Tabs
                                              value={(() => {
                                                if (isMatched(transaction)) return 'match';
                                                if (manualActionOverrides[transaction.id]) return manualActionOverrides[transaction.id];
                                                if (transaction.type === 'transfer') {
                                                  return findPairedTransfer(transaction) ? 'match' : 'post';
                                                }
                                                const matches = findPotentialMatches(transaction);
                                                const oppositeMatches = findOppositeAmountMatches(transaction);
                                                return (matches.length > 0 || oppositeMatches.length > 0) ? 'match' : 'post';
                                              })()}
                                              onValueChange={(val) => {
                                                setManualActionOverrides(prev => ({
                                                  ...prev,
                                                  [transaction.id]: val
                                                }));
                                              }}
                                              className="h-8"
                                            >
                                              <TabsList className="h-8">
                                                <TooltipProvider>
                                                  <Tooltip>
                                                    <TooltipTrigger asChild>
                                                      <div>
                                                        <TabsTrigger
                                                          value="post"
                                                          className="h-7 text-xs"
                                                        >
                                                          Categorize
                                                        </TabsTrigger>
                                                      </div>
                                                    </TooltipTrigger>
                                                  </Tooltip>
                                                </TooltipProvider>
                                                <TabsTrigger value="match" className="h-7 text-xs">Match</TabsTrigger>
                                              </TabsList>
                                            </Tabs>
                                          </div>
                                        )}
                                      </>
                                    )}
                                    </div>

                                    {/* Matched Transaction Row */}
                                    {(() => {
                                      const currentlyPaired = isMatched(transaction) ? findPairedTransfer(transaction) : null;
                                      if (!currentlyPaired) return null;

                                      const isTransfer = transaction.transfer_pair_id != null;
                                      const isCCPayment = transaction.cc_payment_pair_id != null;

                                      return (
                                        <>
                                          <div className="pt-2 pb-1 px-4">
                                            <p className="text-xs text-slate-600">Suggested Match</p>
                                          </div>
                                          <div className="bg-blue-50/50">
                                            <table className="w-max min-w-full" style={{ tableLayout: 'auto' }}>
                                              <colgroup>
                                                <col style={{ width: 32, minWidth: 32 }} />
                                                <col style={{ width: 70, minWidth: 70 }} />
                                                {selectedAccount === 'all' && <col style={{ width: columnWidths.account, minWidth: 50 }} />}
                                                <col style={{ width: columnWidths.description, minWidth: 100 }} />
                                                <col style={{ width: 1 }} />
                                                <col style={{ width: 1 }} />
                                                <col style={{ width: columnWidths.fromTo, minWidth: 100 }} />
                                                <col style={{ width: columnWidths.categorize, minWidth: 100 }} />
                                                <col style={{ width: 20, minWidth: 20, maxWidth: 20 }} />
                                              </colgroup>
                                              <tbody>
                                                <tr>
                                                  {/* Checkbox */}
                                                  <td className="border-r border-blue-200 text-center">
                                                    <input
                                                      type="checkbox"
                                                      checked={isMatched(transaction)}
                                                      onChange={async (e) => {
                                                        e.stopPropagation();
                                                        if (!e.target.checked) {
                                                          try {
                                                            await unpairTransactions(transaction, currentlyPaired);
                                                            setManualActionOverrides(prev => {
                                                              const next = { ...prev };
                                                              next[transaction.id] = 'match';
                                                              delete next[currentlyPaired.id];
                                                              return next;
                                                            });
                                                            toast.success('Transfer unmatched');
                                                          } catch (error) {
                                                            toast.error('Failed to unmatch transfer. Please try again.');
                                                          }
                                                        }
                                                      }}
                                                      className="rounded w-3.5 h-3.5"
                                                    />
                                                  </td>

                                                  {/* Date */}
                                                  <td className="border-r border-blue-200 py-1 pl-2 pr-1 text-xs">
                                                    {format(parseISO(currentlyPaired.date), 'MM/dd/yy')}
                                                  </td>

                                                  {/* Account (if showing all) */}
                                                  {selectedAccount === 'all' && (
                                                    <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                      {getAccountDisplayName(accounts.find(a => a.id === currentlyPaired.bank_account_id))}
                                                    </td>
                                                  )}

                                                  {/* Description - Editable */}
                                                  <td className="border-r border-blue-200 py-1 px-4 pl-2 text-xs" style={{ width: columnWidths.description, minWidth: columnWidths.description, maxWidth: columnWidths.description }}>
                                                    <Input
                                                      defaultValue={currentlyPaired.description || ''}
                                                      className="h-6 text-xs border-0 bg-transparent px-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                                      onBlur={(e) => {
                                                        if (e.target.value !== (currentlyPaired.description || '')) {
                                                          updateMutation.mutate({
                                                            id: currentlyPaired.id,
                                                            data: { description: e.target.value }
                                                          });
                                                        }
                                                      }}
                                                      onClick={(e) => e.stopPropagation()}
                                                    />
                                                  </td>

                                                {/* Spent */}
                                                <td className="border-r border-blue-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                  {(currentlyPaired.type === 'expense' || ((currentlyPaired.type === 'transfer' || currentlyPaired.type === 'credit_card_payment') && isTransferOutflow(currentlyPaired))) && (
                                                    <span className="font-medium">
                                                      ${Math.abs(currentlyPaired.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                  )}
                                                </td>

                                                {/* Received */}
                                                <td className="border-r border-blue-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                  {(currentlyPaired.type === 'income' || ((currentlyPaired.type === 'transfer' || currentlyPaired.type === 'credit_card_payment') && !isTransferOutflow(currentlyPaired))) && (
                                                    <span className="font-medium">
                                                      ${Math.abs(currentlyPaired.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                  )}
                                                </td>

                                                {/* From/To */}
                                                <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                  {(() => {
                                                    if (currentlyPaired.type === 'transfer') {
                                                      const otherAccount = accounts.find(a => a.id === transaction.bank_account_id);
                                                      return otherAccount ? getAccountDisplayName(otherAccount) : '—';
                                                    }
                                                    const contact = contacts.find(c => c.id === currentlyPaired.contact_id);
                                                    return contact ? contact.display_name : '—';
                                                  })()}
                                                </td>

                                                {/* Category */}
                                                <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                  {(() => {
                                                    const transactionAccount = chartAccounts.find(a => a.id === transaction.bank_account_id);
                                                    const pairedAccount = chartAccounts.find(a => a.id === currentlyPaired.bank_account_id);

                                                    if (transactionAccount && pairedAccount) {
                                                      const isCreditCard = transactionAccount.account_type === 'credit_card' || transactionAccount.account_type === 'Credit Card' || pairedAccount.account_type === 'credit_card' || pairedAccount.account_type === 'Credit Card';
                                                      if (isCreditCard) {
                                                        return 'Credit Card Payment';
                                                      }
                                                      return 'Transfer';
                                                    }

                                                    if (currentlyPaired.type === 'transfer') return 'Transfer';
                                                    if (currentlyPaired.type === 'credit_card_payment') return 'Credit Card Payment';
                                                    const category = chartAccounts.find(c => c.id === currentlyPaired.category_account_id);
                                                    return category?.display_name || '—';
                                                  })()}
                                                </td>

                                                {/* Matched Badge */}
                                                <td className="py-1 text-xs text-blue-600 font-medium whitespace-nowrap text-center">
                                                  ✓
                                                </td>
                                              </tr>
                                            </tbody>
                                          </table>
                                        </div>
                                        </>
                                      );
                                    })()}

                                    {/* Tab Content Section */}
                                    <div className="px-4 pb-4 space-y-2">
                                    {/* Categorize Tab Content */}
                                    {!isSplitMode(transaction.id) && (() => {
                                      const override = manualActionOverrides[transaction.id];
                                      if (override === 'match') return false;
                                      if (override === 'post') return true;
                                      // Check default
                                      if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment') {
                                        return !findPairedTransfer(transaction);
                                      }
                                      return findPotentialMatches(transaction).length === 0;
                                    })() && (
                                      <div className="space-y-3">
                                        <div className="grid grid-cols-2 gap-3">
                                          {(() => {
                                          const override = manualActionOverrides[transaction.id];
                                          const isCategorizeMode = override === 'post' || (override !== 'match' && !findPairedTransfer(transaction));
                                          return isCategorizeMode || (transaction.type !== 'transfer' && transaction.type !== 'credit_card_payment');
                                        })() && (
                                            <div>
                                              <Label className="text-xs mb-1 block">Payment Method</Label>
                                              {(getAccountDetails(transaction.bank_account_id)?.account_type === 'credit_card' || getAccountDetails(transaction.bank_account_id)?.account_type === 'Credit Card') ? (
                                                <Input value="Credit Card" readOnly className="h-8 text-xs bg-slate-50" />
                                              ) : (
                                                <ClickThroughSelect
                                                  value={transaction.payment_method || 'debit_card'}
                                                  onValueChange={(val) => {
                                                    updateMutation.mutate({
                                                      id: transaction.id,
                                                      data: { payment_method: val }
                                                    });
                                                  }}
                                                  triggerClassName="h-8 text-xs"
                                                >
                                                  <ClickThroughSelectItem value="cash">Cash</ClickThroughSelectItem>
                                                  <ClickThroughSelectItem value="debit_card">Debit Card</ClickThroughSelectItem>
                                                  <ClickThroughSelectItem value="bank_transfer">ACH / Bank Transfer</ClickThroughSelectItem>
                                                  <ClickThroughSelectItem value="check">Check</ClickThroughSelectItem>
                                                  <ClickThroughSelectItem value="online_bank_payment">Online Bank Payment</ClickThroughSelectItem>
                                                  <ClickThroughSelectItem value="other">Other</ClickThroughSelectItem>
                                                </ClickThroughSelect>
                                              )}
                                            </div>
                                          )}

                                          {(() => {
                                          const override = manualActionOverrides[transaction.id];
                                          const isCategorizeMode = override === 'post' || (override !== 'match' && !findPairedTransfer(transaction));
                                          return isCategorizeMode || (transaction.type !== 'transfer' && transaction.type !== 'credit_card_payment');
                                        })() && (
                                            <div>
                                              <Label className="text-xs mb-1 block">Bank Memo</Label>
                                              <Input
                                                value={transaction.original_description || 'No bank memo'}
                                                readOnly
                                                className="h-8 text-xs bg-slate-50 text-slate-600"
                                                title={transaction.original_description || 'No bank memo'}
                                              />
                                            </div>
                                          )}
                                        </div>

                                        {(transaction.type === 'transfer' || transaction.type === 'credit_card_payment' || (transaction.is_transfer_pair && isMatched(transaction))) && (() => {
                                          const override = manualActionOverrides[transaction.id];
                                          const isCategorizeMode = override === 'post' || (override !== 'match' && !findPairedTransfer(transaction));
                                          return !isCategorizeMode;
                                        })() && (
                                          <div className="grid grid-cols-2 gap-3">
                                            <div>
                                              <Label className="text-xs mb-1 block">From Account</Label>
                                              <Input
                                                value={(() => {
                                                  const fromAccount = accounts.find(a => a.id === transaction.bank_account_id);
                                                  return fromAccount ? getAccountDisplayName(fromAccount) : 'Unknown';
                                                })()}
                                                readOnly
                                                className="h-8 text-xs bg-slate-50"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs mb-1 block">To Account</Label>
                                              <AccountDropdown
                                                value={(() => {
                                                  const paired = findPairedTransfer(transaction);
                                                  return paired?.bank_account_id || '';
                                                })()}
                                                onValueChange={(val) => {
                                                  // Account changes for transfers should be handled through the transfer matching flow
                                                  // This is read-only display
                                                }}
                                                showAllOption={false}
                                                showPendingCounts={false}
                                                triggerClassName="h-8 text-xs bg-slate-50"
                                                placeholder="Select account..."
                                                filterAccounts={(acc) => acc.id !== transaction.bank_account_id}
                                                readOnly
                                              />
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {/* Match Tab Content */}
                                    {!isSplitMode(transaction.id) && (() => {
                                      const override = manualActionOverrides[transaction.id];
                                      if (override === 'post') return false;
                                      if (override === 'match') return true;
                                      // Check default - show Match tab if already paired OR if potential matches exist OR if opposite amount matches exist
                                      return !!findPairedTransfer(transaction) || findPotentialMatches(transaction).length > 0 || findOppositeAmountMatches(transaction).length > 0;
                                    })() && (
                                      <>
                                        {/* Opposite Amount Suggested Matches */}
                                        {(() => {
                                          const currentlyPaired = isMatched(transaction) ? findPairedTransfer(transaction) : null;
                                          if (currentlyPaired) return null;

                                          const oppositeMatches = findOppositeAmountMatches(transaction);
                                          if (oppositeMatches.length === 0) return null;

                                          return (
                                            <>
                                            <div className="pt-2 pb-1 px-4">
                                              <p className="text-xs text-slate-600">Suggested Match</p>
                                            </div>
                                            <div className="bg-blue-50/50">
                                              <table className="w-max min-w-full" style={{ tableLayout: 'auto' }}>
                                                <colgroup>
                                                  <col style={{ width: 32, minWidth: 32 }} />
                                                  <col style={{ width: 70, minWidth: 70 }} />
                                                  {selectedAccount === 'all' && <col style={{ width: columnWidths.account, minWidth: 50 }} />}
                                                  <col style={{ width: columnWidths.description, minWidth: 100 }} />
                                                  <col style={{ width: 1 }} />
                                                  <col style={{ width: 1 }} />
                                                  <col style={{ width: columnWidths.fromTo, minWidth: 100 }} />
                                                  <col style={{ width: columnWidths.categorize, minWidth: 100 }} />
                                                  <col style={{ width: 20, minWidth: 20, maxWidth: 20 }} />
                                                </colgroup>
                                                  <tbody>
                                                    {oppositeMatches.map(match => {
                                                      const matchAccount = allActiveAccounts.find(a => a.id === match.bank_account_id) || accounts.find(a => a.id === match.bank_account_id);
                                                      const isSelected = selectedMatches[transaction.id] === match.id;
                                                      const matchCategory = chartAccounts.find(c => c.id === match.category_account_id);

                                                      return (
                                                        <tr
                                                          key={match.id}
                                                          className="cursor-pointer transition-colors"
                                                          onClick={() => {
                                                            if (!isSelected) {
                                                              handlePairClick(transaction, match);
                                                            } else {
                                                              handleUnpairClick(transaction, match);
                                                            }
                                                          }}
                                                        >
                                                          <td className="border-r border-blue-200 text-center">
                                                            <input
                                                              type="checkbox"
                                                              checked={isSelected}
                                                              onChange={() => {}}
                                                              className="rounded w-3.5 h-3.5"
                                                            />
                                                          </td>
                                                          <td className="border-r border-blue-200 py-1 pl-2 pr-1 text-xs">
                                                            {format(parseISO(match.date), 'MM/dd/yy')}
                                                          </td>
                                                          {selectedAccount === 'all' && (
                                                            <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                              {getAccountDisplayName(matchAccount)}
                                                            </td>
                                                          )}
                                                          <td className="border-r border-blue-200 py-1 px-4 pl-2 text-xs" style={{ width: columnWidths.description, minWidth: columnWidths.description, maxWidth: columnWidths.description }}>
                                                            <Input
                                                              defaultValue={match.description || ''}
                                                              className="h-6 text-xs border-0 bg-transparent px-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                                              onBlur={(e) => {
                                                                if (e.target.value !== (match.description || '')) {
                                                                  updateMutation.mutate({
                                                                    id: match.id,
                                                                    data: { description: e.target.value }
                                                                  });
                                                                }
                                                              }}
                                                              onClick={(e) => e.stopPropagation()}
                                                            />
                                                          </td>
                                                          <td className="border-r border-blue-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                            {(match.type === 'expense' || ((match.type === 'transfer' || match.type === 'credit_card_payment') && isTransferOutflow(match))) && (
                                                              <span className="font-medium">
                                                                ${Math.abs(match.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                              </span>
                                                            )}
                                                          </td>
                                                          <td className="border-r border-blue-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                            {(match.type === 'income' || ((match.type === 'transfer' || match.type === 'credit_card_payment') && !isTransferOutflow(match))) && (
                                                              <span className="font-medium">
                                                                ${Math.abs(match.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                              </span>
                                                            )}
                                                          </td>
                                                          <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                            {(() => {
                                                              if (match.type === 'transfer' || match.type === 'credit_card_payment') {
                                                                const otherAccount = accounts.find(a => a.id === match.bank_account_id);
                                                                return otherAccount ? getAccountDisplayName(otherAccount) : '—';
                                                              }
                                                              const contact = contacts.find(c => c.id === match.contact_id);
                                                              return contact ? contact.display_name : '—';
                                                            })()}
                                                          </td>
                                                          <td className="border-r border-blue-200 py-1 px-4 pl-2 truncate text-xs">
                                                            {(() => {
                                                              const transactionAccount = chartAccounts.find(a => a.id === transaction.bank_account_id);
                                                              const pairedAccount = chartAccounts.find(a => a.id === match.bank_account_id);
                                                              if (transactionAccount && pairedAccount) {
                                                                const isCreditCard = transactionAccount.account_type === 'credit_card' || transactionAccount.account_type === 'Credit Card' || pairedAccount.account_type === 'credit_card' || pairedAccount.account_type === 'Credit Card';
                                                                if (isCreditCard) return 'Credit Card Payment';
                                                                return 'Transfer';
                                                              }
                                                              if (match.type === 'transfer') return 'Transfer';
                                                              if (match.type === 'credit_card_payment') return 'Credit Card Payment';
                                                              return matchCategory?.display_name || '—';
                                                            })()}
                                                          </td>
                                                          <td className="py-1 text-xs text-blue-600 font-medium whitespace-nowrap text-center">
                                                            {isSelected ? '✓' : ''}
                                                          </td>
                                                        </tr>
                                                      );
                                                    })}
                                                  </tbody>
                                                </table>
                                              </div>
                                            </>
                                          );
                                        })()}

                                        {/* Potential Matches */}
                                        {(() => {
                                        // Always show potential matches in expanded view, regardless of whether currently paired
                                        const autoMatches = findPotentialMatches(transaction);
                                        const filters = manualMatchFilters[transaction.id] || {};
                                        const filterInputs = manualMatchFilterInputs[transaction.id] || {};
                                        const hasFilters = filters.account || filters.amountMin || filters.amountMax || filters.dateFrom || filters.dateTo;

                                        // If filtering manually, apply filters to all transactions
                                        const manualMatches = hasFilters ? transactions.filter(t => {
                                          if (t.id === transaction.id) return false;
                                          if (t.status === 'excluded') return false;
                                          if (!activeAccountIds.includes(t.bank_account_id)) return false;

                                          // Account filter
                                          if (filters.account && t.bank_account_id !== filters.account) return false;

                                          // Amount filter
                                          if (filters.amountMin && Math.abs(t.amount) < parseFloat(filters.amountMin)) return false;
                                          if (filters.amountMax && Math.abs(t.amount) > parseFloat(filters.amountMax)) return false;

                                          // Date filter
                                          if (filters.dateFrom && t.date < filters.dateFrom) return false;
                                          if (filters.dateTo && t.date > filters.dateTo) return false;

                                          return true;
                                        }) : [];

                                        let matches = hasFilters ? manualMatches : autoMatches;

                                        // Check if there's a suggested match (previously unmatched transaction)
                                        const suggestedMatchId = suggestedMatches[transaction.id];
                                        const suggestedMatch = suggestedMatchId ? transactions.find(t => t.id === suggestedMatchId) : null;

                                        // If there's a suggested match, prioritize it at the top
                                        if (suggestedMatch && !hasFilters) {
                                          // Remove from matches if it's already there
                                          matches = matches.filter(m => m.id !== suggestedMatch.id);
                                          // Add to the beginning
                                          matches = [suggestedMatch, ...matches];
                                        }



                                        const currentlyPaired = isMatched(transaction) ? findPairedTransfer(transaction) : null;

                                        return (
                                          <div className="text-xs">
                                            {!currentlyPaired && (
                                              <>
                                                <div className="mb-3">
                                                  <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 text-xs"
                                                    onClick={() => {
                                                      setShowMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: !prev[transaction.id]
                                                      }));
                                                    }}
                                                  >
                                                    <Search className="w-3 h-3 mr-1" />
                                                    {showMatchFilters[transaction.id] ? 'Hide Search' : 'Search for Other Transactions'}
                                                  </Button>
                                                </div>

                                                {showMatchFilters[transaction.id] && (
                                                <div className="mb-3">
                                                  <div className="flex gap-2">
                                                <div className="flex-1">
                                                  <Label className="text-xs mb-1 block">Account</Label>
                                                  <AccountDropdown
                                                    value={filterInputs.account || 'all'}
                                                    onValueChange={(val) => {
                                                      const newVal = val === 'all' ? null : val;
                                                      setManualMatchFilterInputs(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          account: newVal
                                                        }
                                                      }));
                                                      setManualMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          account: newVal
                                                        }
                                                      }));
                                                    }}
                                                    showAllOption={true}
                                                    showPendingCounts={false}
                                                    triggerClassName="h-8 text-xs"
                                                    placeholder="All Accounts"
                                                  />
                                                </div>
                                                <div className="w-32">
                                                  <Label className="text-xs mb-1 block">Min</Label>
                                                  <CalculatorAmountInput
                                                    value={parseFloat(filterInputs.amountMin) || 0}
                                                    onChange={(value) => {
                                                      setManualMatchFilterInputs(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          amountMin: value.toString()
                                                        }
                                                      }));
                                                    }}
                                                    onBlur={(value) => {
                                                      setManualMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          amountMin: value.toString()
                                                        }
                                                      }));
                                                    }}
                                                    className="h-8 text-xs"
                                                    placeholder="0.00"
                                                  />
                                                </div>
                                                <div className="w-32">
                                                  <Label className="text-xs mb-1 block">Max</Label>
                                                  <CalculatorAmountInput
                                                    value={parseFloat(filterInputs.amountMax) || 0}
                                                    onChange={(value) => {
                                                      setManualMatchFilterInputs(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          amountMax: value.toString()
                                                        }
                                                      }));
                                                    }}
                                                    onBlur={(value) => {
                                                      setManualMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          amountMax: value.toString()
                                                        }
                                                      }));
                                                    }}
                                                    className="h-8 text-xs"
                                                    placeholder="0.00"
                                                  />
                                                </div>
                                                <div className="w-36">
                                                  <Label className="text-xs mb-1 block">Date From</Label>
                                                  <Input
                                                    type="date"
                                                    value={filterInputs.dateFrom || ''}
                                                    onChange={(e) => {
                                                      setManualMatchFilterInputs(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          dateFrom: e.target.value
                                                        }
                                                      }));
                                                    }}
                                                    onBlur={(e) => {
                                                      setManualMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          dateFrom: e.target.value
                                                        }
                                                      }));
                                                    }}
                                                    className="h-8 text-xs"
                                                  />
                                                </div>
                                                <div className="w-36">
                                                  <Label className="text-xs mb-1 block">Date To</Label>
                                                  <Input
                                                    type="date"
                                                    value={filterInputs.dateTo || ''}
                                                    onChange={(e) => {
                                                      setManualMatchFilterInputs(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          dateTo: e.target.value
                                                        }
                                                      }));
                                                    }}
                                                    onBlur={(e) => {
                                                      setManualMatchFilters(prev => ({
                                                        ...prev,
                                                        [transaction.id]: {
                                                          ...prev[transaction.id],
                                                          dateTo: e.target.value
                                                        }
                                                      }));
                                                    }}
                                                    className="h-8 text-xs"
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                                )}

                                            {/* Always show heading and results section in Match mode */}
                                            {showMatchFilters[transaction.id] && (
                                              <>
                                            <div className="mb-2">
                                              <p className="text-xs font-semibold text-slate-700 mb-2">
                                                {hasFilters ? 'Filtered Results:' : (autoMatches.length > 0 || suggestedMatch) ? 'Suggested Matches:' : 'No Matches Found'}
                                              </p>
                                              {autoMatches.length === 0 && !hasFilters && !suggestedMatch && (
                                                <p className="text-xs text-slate-500">
                                                  Use the filters above to search for matching transactions, or check browser console for debugging info.
                                                </p>
                                              )}
                                            </div>

                                            {(autoMatches.length > 0 || hasFilters || suggestedMatch) && (
                                                <>
                                                  <div className="max-h-64 overflow-y-auto">
                                                  {matches.length === 0 && hasFilters ? (
                                                    <p className="text-slate-500 text-center py-2">No transactions found matching filters</p>
                                                  ) : (
                                                    <table className="w-max min-w-full" style={{ tableLayout: 'auto' }}>
                                                      <colgroup>
                                                        <col style={{ width: 32, minWidth: 32 }} />
                                                        <col style={{ width: 70, minWidth: 70 }} />
                                                        {selectedAccount === 'all' && <col style={{ width: columnWidths.account, minWidth: 50 }} />}
                                                        <col style={{ width: columnWidths.description, minWidth: 100 }} />
                                                        <col style={{ width: 1 }} />
                                                        <col style={{ width: 1 }} />
                                                        <col style={{ width: columnWidths.fromTo, minWidth: 100 }} />
                                                        <col style={{ width: columnWidths.categorize, minWidth: 100 }} />
                                                        <col style={{ width: 20, minWidth: 20, maxWidth: 20 }} />
                                                      </colgroup>
                                                      <tbody>
                                                        {matches.filter(match => !currentlyPaired || match.id !== currentlyPaired.id).map(match => {
                                                          const matchAccount = allActiveAccounts.find(a => a.id === match.bank_account_id) || accounts.find(a => a.id === match.bank_account_id);

                                                          // Use stored confidence from auto-detection if available, otherwise calculate
                                                          let confidence;
                                                          if ((transaction.type === 'transfer' || transaction.type === 'credit_card_payment') && !hasFilters) {
                                                            confidence = 100;
                                                          } else if (match.cc_payment_match_confidence && match.cc_payment_pair_id === transaction.cc_payment_pair_id) {
                                                            // Use stored confidence for auto-detected CC payment matches
                                                            confidence = match.cc_payment_match_confidence;
                                                          } else if (match.transfer_match_confidence && match.transfer_pair_id === transaction.transfer_pair_id) {
                                                            // Use stored confidence for auto-detected transfer matches
                                                            confidence = match.transfer_match_confidence;
                                                          } else {
                                                            // Calculate confidence for manual suggestions
                                                            confidence = calculateMatchConfidence(transaction, match);
                                                          }

                                                          const isSelected = selectedMatches[transaction.id] === match.id;
                                                          const isSuggestedMatch = suggestedMatch && match.id === suggestedMatch.id;
                                                          const matchCategory = chartAccounts.find(c => c.id === match.category_account_id);

                                                          return (
                                                            <tr
                                                              key={match.id}
                                                              className={`cursor-pointer transition-colors ${
                                                                isSelected ? 'bg-blue-50' : 'bg-white hover:bg-slate-50'
                                                              }`}
                                                              onClick={() => {
                                                                if (!isSelected) {
                                                                  handlePairClick(transaction, match);
                                                                } else {
                                                                  handleUnpairClick(transaction, match);
                                                                }
                                                              }}
                                                            >
                                                              {/* Checkbox */}
                                                              <td className="border-r border-slate-200 text-center">
                                                                <input
                                                                  type="checkbox"
                                                                  checked={isSelected}
                                                                  onChange={() => {}}
                                                                  className="rounded w-3.5 h-3.5"
                                                                />
                                                              </td>

                                                              {/* Date */}
                                                              <td className="border-r border-slate-200 py-1 pl-2 pr-1 text-xs">
                                                                {format(parseISO(match.date), 'MM/dd/yy')}
                                                              </td>

                                                              {/* Account (if showing all) */}
                                                              {selectedAccount === 'all' && (
                                                                <td className="border-r border-slate-200 py-1 px-4 pl-2 truncate text-xs">
                                                                  {getAccountDisplayName(matchAccount)}
                                                                </td>
                                                              )}

                                                              {/* Description */}
                                                              <td className="border-r border-slate-200 py-1 px-4 pl-2 text-xs">
                                                                {formatTransactionDescription(match.description)}
                                                              </td>

                                                              {/* Spent */}
                                                              <td className="border-r border-slate-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                                {(match.type === 'expense' || ((match.type === 'transfer' || match.type === 'credit_card_payment') && isTransferOutflow(match))) && (
                                                                  <span className="font-medium">
                                                                    ${Math.abs(match.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                  </span>
                                                                )}
                                                              </td>

                                                              {/* Received */}
                                                              <td className="border-r border-slate-200 py-1 pl-2 text-left whitespace-nowrap text-xs">
                                                                {(match.type === 'income' || ((match.type === 'transfer' || match.type === 'credit_card_payment') && !isTransferOutflow(match))) && (
                                                                  <span className="font-medium">
                                                                    ${Math.abs(match.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                  </span>
                                                                )}
                                                              </td>

                                                              {/* From/To */}
                                                              <td className="border-r border-slate-200 py-1 px-4 pl-2 truncate text-xs">
                                                                {(() => {
                                                                  if (match.type === 'transfer') {
                                                                    const otherAccount = accounts.find(a => a.id === transaction.bank_account_id);
                                                                    return otherAccount ? getAccountDisplayName(otherAccount) : '—';
                                                                  }
                                                                  const contact = contacts.find(c => c.id === match.contact_id);
                                                                  return contact ? contact.display_name : '—';
                                                                })()}
                                                              </td>

                                                              {/* Category */}
                                                              <td className="border-r border-slate-200 py-1 px-4 pl-2 truncate text-xs">
                                                                {(() => {
                                                                  if (match.type === 'transfer') return 'Transfer';
                                                                  if (match.type === 'credit_card_payment') return 'Credit Card Payment';
                                                                  return matchCategory?.display_name || '—';
                                                                })()}
                                                              </td>

                                                              {/* Match Badge */}
                                                              <td className="py-1 text-xs text-center">
                                                                {isSuggestedMatch ? (
                                                                  <span className="text-blue-600 font-medium">✓</span>
                                                                ) : (
                                                                  !hasFilters && (
                                                                    <span className="text-blue-600 font-medium">{confidence}%</span>
                                                                  )
                                                                )}
                                                              </td>
                                                            </tr>
                                                          );
                                                        })}
                                                      </tbody>
                                                    </table>
                                                  )}
                                                </div>
                                                </>
                                              )}
                                              </>
                                            )}
                                              </>
                                            )}
                                          </div>
                                        );
                                        })()}
                                      </>
                                    )}

                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                        <Label className="text-xs mb-1 block">Notes</Label>
                                        <Textarea
                                          defaultValue={transaction.notes || ''}
                                          className="text-xs min-h-[60px] resize-none"
                                          placeholder="Add notes..."
                                          onBlur={(e) => {
                                            if (e.target.value !== (transaction.notes || '')) {
                                              updateMutation.mutate({
                                                id: transaction.id,
                                                data: { notes: e.target.value }
                                              });
                                            }
                                          }}
                                          onClick={(e) => e.stopPropagation()}
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs mb-1 block">Receipt / Files</Label>
                                        <div 
                                          className="border-2 border-dashed border-slate-300 rounded-md p-3 text-center hover:border-slate-400 transition-colors cursor-pointer h-[60px] flex items-center justify-center"
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            e.currentTarget.classList.add('border-blue-400', 'bg-blue-50');
                                          }}
                                          onDragLeave={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            e.currentTarget.classList.remove('border-blue-400', 'bg-blue-50');
                                          }}
                                          onDrop={async (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            e.currentTarget.classList.remove('border-blue-400', 'bg-blue-50');
                                            const file = e.dataTransfer.files?.[0];
                                            if (file) {
                                              const { file_url } = await firstsavvy.integrations.Core.UploadFile({ file });
                                              updateMutation.mutate({
                                                id: transaction.id,
                                                data: { receipt_url: file_url }
                                              });
                                            }
                                          }}
                                        >
                                          <input
                                            type="file"
                                            className="hidden"
                                            id={`file-${transaction.id}`}
                                            onChange={async (e) => {
                                              const file = e.target.files?.[0];
                                              if (file) {
                                                const { file_url } = await firstsavvy.integrations.Core.UploadFile({ file });
                                                updateMutation.mutate({
                                                  id: transaction.id,
                                                  data: { receipt_url: file_url }
                                                });
                                              }
                                            }}
                                          />
                                          <label htmlFor={`file-${transaction.id}`} className="text-xs text-slate-500 cursor-pointer">
                                            {transaction.receipt_url ? 'Change file' : 'Drag & drop or click to upload'}
                                          </label>
                                        </div>
                                        {transaction.receipt_url && (
                                          <a href={transaction.receipt_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline mt-1 block">
                                            View attached file
                                          </a>
                                        )}
                                      </div>
                                    </div>

                                    {/* Reimbursable Checkbox */}
                                    {!isSplitMode(transaction.id) && transaction.type !== 'transfer' && transaction.type !== 'credit_card_payment' && !isMatched(transaction) && (
                                      <div className="px-4 pb-2 pt-2 border-t border-slate-200/70">
                                        <div className="flex items-center gap-3">
                                          <div className="flex items-center gap-2">
                                            <Checkbox
                                              id={`reimbursable-${transaction.id}`}
                                              checked={reimbursablesAccount && transaction.category_account_id === reimbursablesAccount.id}
                                              onCheckedChange={async (checked) => {
                                                if (checked) {
                                                  let accountId = reimbursablesAccount?.id;
                                                  if (!accountId) {
                                                    try {
                                                      accountId = await resolveLibraryCategoryId('library-1850-2', activeProfile.id);
                                                      queryClient.invalidateQueries(['reimbursables-account', activeProfile.id]);
                                                    } catch (err) {
                                                      toast.error('Could not activate Reimbursables account');
                                                      return;
                                                    }
                                                  }
                                                  updateMutation.mutate({
                                                    id: transaction.id,
                                                    data: { category_account_id: accountId, pending_category_id: null }
                                                  });
                                                } else {
                                                  updateMutation.mutate({
                                                    id: transaction.id,
                                                    data: { category_account_id: null }
                                                  });
                                                }
                                              }}
                                            />
                                            <Label htmlFor={`reimbursable-${transaction.id}`} className="text-xs font-medium text-slate-700 cursor-pointer flex items-center gap-1">
                                              <HandCoins className="w-3.5 h-3.5 text-slate-500" />
                                              Reimbursable
                                            </Label>
                                            <TooltipProvider>
                                              <Tooltip>
                                                <TooltipTrigger asChild>
                                                  <button className="text-slate-400 hover:text-slate-600">
                                                    <Info className="w-3.5 h-3.5" />
                                                  </button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                  <p className="max-w-xs text-xs">Mark this expense as reimbursable. It will be routed to your Reimbursables account and excluded from your budget. When you are paid back, categorize the payment to the same Reimbursables account.</p>
                                                </TooltipContent>
                                              </Tooltip>
                                            </TooltipProvider>
                                          </div>
                                          {reimbursablesAccount && transaction.category_account_id === reimbursablesAccount.id && (
                                            <div className="flex-1 min-w-0 max-w-xs">
                                              <Label className="text-xs mb-1 block text-slate-600">Who owes you?</Label>
                                              <ContactDropdown
                                                value={transaction.contact_id}
                                                onValueChange={(value) => {
                                                  updateMutation.mutate({
                                                    id: transaction.id,
                                                    data: { contact_id: value, contact_manually_set: true }
                                                  });
                                                }}
                                                transactionDescription={transaction.description}
                                                onAddNew={(searchTerm) => {
                                                  setContactSearchTerm(searchTerm);
                                                  setTriggeringContactTransactionId(transaction.id);
                                                  setAddContactSheetOpen(true);
                                                }}
                                                triggerClassName="w-full h-8 text-xs border-slate-300"
                                                placeholder="Select contact"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    <div className="flex items-center justify-between pt-2">
                                      <div className="flex items-center gap-2">
                                        {statusFilter === 'pending' && (
                                          <>
                                            {(() => {
                                              const manualAction = manualActionOverrides[transaction.id];

                                              // Determine current tab
                                              const currentTab = (() => {
                                                if (isMatched(transaction)) return 'match';
                                                if (manualActionOverrides[transaction.id]) return manualActionOverrides[transaction.id];
                                                if (transaction.type === 'transfer' || transaction.type === 'credit_card_payment') {
                                                  return findPairedTransfer(transaction) ? 'match' : 'post';
                                                }
                                                const matches = findPotentialMatches(transaction);
                                                const oppositeMatches = findOppositeAmountMatches(transaction);
                                                return (matches.length > 0 || oppositeMatches.length > 0) ? 'match' : 'post';
                                              })();

                                              let actionText, actionHandler;

                                              if (currentTab === 'match') {
                                                actionText = 'Match';
                                                actionHandler = () => {
                                                  const matches = (transaction.type === 'transfer' || transaction.type === 'credit_card_payment')
                                                    ? [findPairedTransfer(transaction)].filter(Boolean)
                                                    : findPotentialMatches(transaction);
                                                  setMatchingTransaction(transaction);
                                                  setPotentialMatches(matches);
                                                  setMatchDialogOpen(true);
                                                  setExpandedTransactionId(null);
                                                };
                                              } else {
                                                actionText = 'Post';
                                                actionHandler = async () => {
                                                  // Use unified postTransaction function to handle transfer pairs atomically
                                                  await postTransaction(transaction);
                                                  setExpandedTransactionId(null);
                                                };
                                              }

                                              const matches = (transaction.type === 'transfer' || transaction.type === 'credit_card_payment')
                                                ? [findPairedTransfer(transaction)].filter(Boolean)
                                                : findPotentialMatches(transaction);
                                              const hasSelection = selectedMatches[transaction.id];

                                              return (
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  className="h-7 text-xs bg-blue-600 text-white hover:bg-blue-700 hover:text-white"
                                                  onClick={(e) => {
                                                    e?.stopPropagation();
                                                    if (actionText === 'Match') {
                                                      const isPairedTransfer = transaction.type === 'transfer' || transaction.type === 'credit_card_payment';
                                                      if (isPairedTransfer || hasSelection || matches.length === 0) {
                                                        handleMatchClick(transaction);
                                                      } else {
                                                        actionHandler();
                                                      }
                                                    } else {
                                                      actionHandler();
                                                    }
                                                  }}
                                                >
                                                  {actionText}
                                                </Button>
                                              );
                                              })()}
                                            <Button
                                              size="sm"
                                              variant={isSplitMode(transaction.id) ? "default" : "outline"}
                                              className={`h-7 text-xs ${isSplitMode(transaction.id) ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
                                              onClick={(e) => {
                                                e?.stopPropagation();
                                                if (isSplitMode(transaction.id)) {
                                                  cancelSplitMode(transaction.id, transaction);
                                                } else {
                                                  initializeSplitMode(transaction);
                                                }
                                              }}
                                              disabled={isMatched(transaction) || transaction.type === 'transfer' || transaction.type === 'credit_card_payment'}
                                            >
                                              Split
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="h-7 text-xs"
                                              onClick={async (e) => {
                                                e?.stopPropagation();
                                                if (transaction.applied_rule_id) {
                                                  try {
                                                    const { data: rule, error } = await firstsavvy
                                                      .from('transaction_rules')
                                                      .select('*')
                                                      .eq('id', transaction.applied_rule_id)
                                                      .single();

                                                    if (error) throw error;

                                                    setEditingRule(rule);
                                                    setRuleMode('edit');
                                                    setRuleSourceTransaction(transaction);
                                                    setQuickRuleDialogOpen(true);
                                                  } catch (error) {
                                                          toast.error('Failed to load rule');
                                                  }
                                                } else {
                                                  setRuleMode('create');
                                                  setEditingRule(null);
                                                  setRuleSourceTransaction(transaction);
                                                  setQuickRuleDialogOpen(true);
                                                }
                                              }}
                                              disabled={transaction.type === 'transfer' || transaction.type === 'credit_card_payment'}
                                            >
                                              {transaction.applied_rule_id ? 'Edit Rule' : 'Create Rule'}
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="h-7 text-xs"
                                              onClick={(e) => {
                                                e?.stopPropagation();
                                                updateMutation.mutate({
                                                  id: transaction.id,
                                                  data: { status: 'excluded' }
                                                });
                                                setExpandedTransactionId(null);
                                              }}
                                            >
                                              Exclude
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500">
                                    <p>Transaction from inactive account</p>
                                    <p className="mt-1"><strong>ID:</strong> {transaction.id}</p>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                                );
                                })
                                )}
                                </tbody>
                                </table>
                                </div>

                                {/* Footer */}
                                {filteredTransactions.length > 0 && (
                                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
                                    <div className="text-sm text-slate-600">
                                      Showing {filteredTransactions.length} transaction{filteredTransactions.length === 1 ? '' : 's'}
                                    </div>
                                  </div>
                                )}

                                </CardContent>
                                </Card>
      <TransactionFilterPanel
                            isOpen={filterPanelOpen}
                            onClose={() => setFilterPanelOpen(false)}
                            filters={filters}
                            onApply={(newFilters) => {
                              setFilters({...newFilters});
                              if (newFilters.account !== 'all') {
                                setSelectedAccount(newFilters.account);
                              }
                              setFilterPanelOpen(false);
                            }}
                            onReset={() => {
                              setFilters({
                                datePreset: 'all',
                                dateFrom: '',
                                dateTo: '',
                                account: 'all',
                                category: 'all',
                                type: 'all',
                                amountMin: '',
                                amountMax: '',
                                paymentMethod: 'all'
                              });
                              setSelectedAccount('all');
                              setFilterPanelOpen(false);
                            }}
                            accounts={accounts}
                            categories={chartAccounts}
                            expenseCategories={expenseCategories}
                            incomeCategories={incomeCategories}
                          />

                          <PlaidLinkModal
                                            open={addAccountSheetOpen}
                                            onOpenChange={setAddAccountSheetOpen}
                                          />

                          <AddContactSheet
                            open={addContactSheetOpen}
                            onOpenChange={(open) => {
                              setAddContactSheetOpen(open);
                              if (!open) {
                                setTriggeringContactTransactionId(null);
                                setContactSearchTerm('');
                              }
                            }}
                            initialName={contactSearchTerm}
                            triggeringTransactionId={triggeringContactTransactionId}
                            onContactCreated={async (newContact, transactionId) => {
                              if (transactionId) {
                                const transaction = transactions.find(t => t.id === transactionId);
                                if (transaction) {
                                  await updateMutation.mutateAsync({
                                    id: transaction.id,
                                    data: {
                                      contact_id: newContact.id,
                                      contact_manually_set: true
                                    }
                                  });
                                }
                              }
                              setContactSearchTerm('');
                              setTriggeringContactTransactionId(null);
                            }}
                          />

                          <TransactionReviewDialog
                            open={reviewDialogOpen}
                            onOpenChange={setReviewDialogOpen}
                            extractedData={extractedData}
                            profileId={activeProfile?.id}
                            onImportComplete={handleImportComplete}
                          />

                          <RuleDialog
                            mode={ruleMode}
                            open={quickRuleDialogOpen}
                            onOpenChange={(open) => {
                              setQuickRuleDialogOpen(open);
                              if (!open) {
                                setEditingRule(null);
                                setRuleMode('create');
                              }
                            }}
                            transaction={ruleSourceTransaction}
                            profileId={activeProfile?.id}
                            rule={editingRule}
                          />

                          <EditJournalEntryDialog
                            open={editJournalEntryDialogOpen}
                            onOpenChange={(open) => {
                              setEditJournalEntryDialogOpen(open);
                              if (!open) {
                                setEditingJournalEntryId(null);
                              }
                            }}
                            entryId={editingJournalEntryId}
                            onSuccess={() => {
                              queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
                              queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
                              queryClient.invalidateQueries({ queryKey: ['fullExcludedTransactions'] });
                              queryClient.invalidateQueries(['accounts']);
                              queryClient.invalidateQueries(['journal-entries']);
                            }}
                          />
    </>
  );
}
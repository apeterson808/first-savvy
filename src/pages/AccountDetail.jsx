import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { X, Save, Upload, CalendarClock, Download } from 'lucide-react';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { toast } from 'sonner';
import { formatCurrency } from '@/components/utils/formatters';
import { getAccountWithLinks } from '@/api/vehiclesAndLoans';
import { getAccountDisplayName } from '@/components/utils/constants';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { getUserChartOfAccounts, deleteUserCreatedAccount, getChartAccountById } from '@/api/chartOfAccounts';
import { getAccountJournalLinesPaginated, getMultiAccountJournalLinesPaginated, getAccountAuditHistoryPaginated, getMultiAccountAuditHistoryPaginated, createOpeningBalanceJournalEntry } from '@/api/journalEntries';
import { getDateRangeFromPreset, formatDateForDb } from '@/utils/dateRangeUtils';
import JournalEntryDialog from '@/components/accounting/JournalEntryDialog';
import AuditHistoryModal from '@/components/accounting/AuditHistoryModal';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import CsvColumnMapper from '@/components/banking/CsvColumnMapper';
import { processStatementFile, matchTransfersInBatch, mapCsvToTransactions, splitTransactionsByGoLiveDate, calculateOpeningBalanceFromPreCutoff, trimAccountNumberLast4 } from '@/components/banking/StatementProcessor';
import { detectDuplicateTransactions } from '@/api/duplicateDetection';
import { budgetAnalytics } from '@/api/budgetAnalytics';
import { updateAccountIconColor } from '@/api/chartOfAccounts';
import EditAccountSheet from '@/components/banking/EditAccountSheet';
import { usePersistedViewState } from '@/hooks/usePersistedViewState';
import { AccountHeaderCard } from '@/components/account/AccountHeaderCard';
import { InsightsCard } from '@/components/account/InsightsCard';
import { AccountLedgerCard } from '@/components/account/AccountLedgerCard';


function getAuditEntryTypeLabel(entryType, accountClass, debitAmount, creditAmount) {
  if (!['adjustment', 'transaction'].includes(entryType)) {
    return entryType.replace(/_/g, ' ');
  }
  const cls = (accountClass || '').toLowerCase();
  const hasDebit = parseFloat(debitAmount || 0) > 0;
  if (cls === 'liability') {
    return hasDebit ? 'charge' : 'payment';
  }
  if (cls === 'expense') {
    return hasDebit ? 'expense' : 'refund';
  }
  return hasDebit ? 'deposit' : 'withdrawal';
}

export default function AccountDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [isBudgetEditMode, setIsBudgetEditMode] = useState(false);
  const [datePreset, setDatePreset] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJournalEntryId, setSelectedJournalEntryId] = useState(null);
  const [selectedTransactionForAudit, setSelectedTransactionForAudit] = useState(null);
  const [activeTab, setActiveTab] = useState('register');
  const [budgetLedgerTab, setBudgetLedgerTab] = useState('register');
  const [currentPage, setCurrentPage] = useState(0);
  const [currentAuditPage, setCurrentAuditPage] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    entryType: 'all',
    minAmount: '',
    maxAmount: '',
    contact: ''
  });
  const [editingTransactionId, setEditingTransactionId] = useState(null);
  const [editDescription, setEditDescription] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editContactId, setEditContactId] = useState('');
  const registerTableRef = useRef(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeProfile } = useProfile();
  const [budgetingPrefs] = usePersistedViewState(
    'budgeting',
    { spendingOnlyMode: false },
    activeProfile?.id
  );
  const spendingOnlyMode = budgetingPrefs?.spendingOnlyMode === true;

  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importStep, setImportStep] = useState('upload');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [processedData, setProcessedData] = useState(null);
  const [mappedTransactions, setMappedTransactions] = useState([]);
  const [isImporting, setIsImporting] = useState(false);
  const [budgetMonth, setBudgetMonth] = useState(new Date());
  const [goLiveDate, setGoLiveDate] = useState('');
  const [ofxParsedData, setOfxParsedData] = useState(null);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [isReassigning, setIsReassigning] = useState(false);

  const urlParams = new URLSearchParams(window.location.search);
  const returnUrl = urlParams.get('from') || '?tab=accounts';
  const returnTo = urlParams.get('returnTo');

  const dateRange = useMemo(() => getDateRangeFromPreset(datePreset), [datePreset]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (editingTransactionId && registerTableRef.current && !registerTableRef.current.contains(event.target)) {
        cancelEditingTransaction();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [editingTransactionId]);

  const { data: account, isLoading: accountLoading } = useQuery({
    queryKey: ['account', id],
    queryFn: async () => {
      if (!id) return null;

      const accountData = await getChartAccountById(id);

      if (!accountData) {
        return null;
      }

      const getEntityType = (accountClass) => {
        const classMap = {
          'asset': 'Asset',
          'liability': 'Liability',
          'equity': 'Equity',
          'income': 'Income',
          'expense': 'Expense'
        };
        return classMap[accountClass] || accountClass.charAt(0).toUpperCase() + accountClass.slice(1);
      };

      return {
        ...accountData,
        entityType: getEntityType(accountData.class),
        name: getAccountDisplayName(accountData),
        type: accountData.class
      };
    },
    enabled: !!id
  });

  const { data: linkedAccountsData = { linkedAccounts: [] }, isLoading: linkedAccountsLoading } = useQuery({
    queryKey: ['linkedAccounts', id, account?.entityType, activeProfile?.id],
    queryFn: async () => {
      if (!account || !id || !activeProfile) return { linkedAccounts: [] };
      if (account.entityType === 'Asset' || account.entityType === 'Liability') {
        return await getAccountWithLinks(id, account.entityType, activeProfile.id);
      }
      return { linkedAccounts: [] };
    },
    enabled: !!account && !!activeProfile && (account.entityType === 'Asset' || account.entityType === 'Liability')
  });

  const linkedAccounts = linkedAccountsData?.linkedAccounts || [];

  const isTransactionBasedAccount = useMemo(() => {
    if (!account) return true;
    const accountClass = account.account_class || account.class || 'asset';
    return accountClass === 'asset' || accountClass === 'liability';
  }, [account]);

  const isOpeningBalanceEquity = useMemo(() => {
    if (!account) return false;
    const accountDetail = account.account_detail;
    return accountDetail === 'opening_balance_equity';
  }, [account]);

  const isBudgetableAccount = useMemo(() => {
    if (!account) return false;
    const accountClass = account.account_class || account.class;
    return accountClass === 'expense' || accountClass === 'income';
  }, [account]);

  const isChildBudgetAccount = useMemo(() => {
    if (!account || !isBudgetableAccount) return false;
    return !!account.parent_account_id;
  }, [account, isBudgetableAccount]);

  React.useEffect(() => {
    if (isChildBudgetAccount && account?.parent_account_id) {
      navigate(`/Banking/account/${account.parent_account_id}`, { replace: true });
    }
  }, [isChildBudgetAccount, account?.parent_account_id, navigate]);

  const { data: childAccounts = [] } = useQuery({
    queryKey: ['child-accounts', id, activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .select('*')
        .eq('parent_account_id', id)
        .eq('profile_id', activeProfile.id)
        .order('account_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: childBudgets = [] } = useQuery({
    queryKey: ['child-budgets', id, activeProfile?.id],
    queryFn: async () => {
      if (!childAccounts.length) return [];
      const childIds = childAccounts.map(c => c.id);
      const { data, error } = await firstsavvy.supabase
        .from('budgets')
        .select('*')
        .in('chart_account_id', childIds)
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount && childAccounts.length > 0
  });

  const { data: childSpending } = useQuery({
    queryKey: ['child-spending-this-month', id, activeProfile?.id, childAccounts.map(c => c.id).join(','), budgetMonth.toISOString()],
    queryFn: async () => {
      if (!childAccounts.length) return {};
      const monthStart = startOfMonth(budgetMonth);
      const monthEnd = endOfMonth(budgetMonth);
      const childIds = childAccounts.map(c => c.id);
      const { data, error } = await firstsavvy.supabase
        .from('transactions')
        .select('amount, category_account_id')
        .eq('profile_id', activeProfile.id)
        .in('category_account_id', childIds)
        .eq('status', 'posted')
        .gte('date', monthStart.toISOString())
        .lte('date', monthEnd.toISOString());
      if (error) throw error;
      const map = {};
      for (const t of data || []) {
        map[t.category_account_id] = (map[t.category_account_id] || 0) + Math.abs(t.amount || 0);
      }
      return map;
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount && childAccounts.length > 0
  });

  const { data: budget } = useQuery({
    queryKey: ['budget-for-category', id, activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await firstsavvy.supabase
        .from('budgets')
        .select('*')
        .eq('chart_account_id', id)
        .eq('profile_id', activeProfile.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: currentMonthSpending } = useQuery({
    queryKey: ['current-month-spending', id, activeProfile?.id, budgetMonth.toISOString(), childAccounts.length],
    queryFn: async () => {
      const monthStart = startOfMonth(budgetMonth);
      const monthEnd = endOfMonth(budgetMonth);

      const accountIds = childAccounts.length > 0
        ? [id, ...childAccounts.map(c => c.id)]
        : [id];

      const { data, error } = await firstsavvy.supabase
        .from('transactions')
        .select('amount')
        .eq('profile_id', activeProfile.id)
        .in('category_account_id', accountIds)
        .eq('status', 'posted')
        .eq('type', account?.class === 'expense' ? 'expense' : 'income')
        .gte('date', monthStart.toISOString())
        .lte('date', monthEnd.toISOString());

      if (error) throw error;
      return data?.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0) || 0;
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount && !!account
  });

  const childAccountIds = useMemo(() => childAccounts.map(c => c.id), [childAccounts]);

  const { data: historicalData } = useQuery({
    queryKey: ['historical-spending', id, activeProfile?.id, childAccountIds],
    queryFn: async () => {
      return await budgetAnalytics.getHistoricalSpending(id, 12, activeProfile.id, childAccountIds);
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: vendorData } = useQuery({
    queryKey: ['vendor-breakdown', id, activeProfile?.id, childAccountIds],
    queryFn: async () => {
      return await budgetAnalytics.getVendorBreakdown(
        id,
        null,
        activeProfile.id,
        childAccountIds
      );
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: performanceHistory } = useQuery({
    queryKey: ['budget-performance-history', id, activeProfile?.id],
    queryFn: async () => {
      return await budgetAnalytics.getBudgetPerformanceHistory(id, 12, activeProfile.id);
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: comparativeData } = useQuery({
    queryKey: ['comparative-analysis', id, activeProfile?.id],
    queryFn: async () => {
      return await budgetAnalytics.getComparativeAnalysis(id, activeProfile.id);
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount
  });

  const { data: childAnalytics } = useQuery({
    queryKey: ['child-analytics', id, activeProfile?.id, childAccounts.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!childAccounts.length) return {};
      const results = await Promise.all(
        childAccounts.map(async (child) => {
          const [historical, performance, comparative] = await Promise.all([
            budgetAnalytics.getHistoricalSpending(child.id, 12, activeProfile.id),
            budgetAnalytics.getBudgetPerformanceHistory(child.id, 12, activeProfile.id),
            budgetAnalytics.getComparativeAnalysis(child.id, activeProfile.id),
          ]);
          return { id: child.id, historical, performance, comparative };
        })
      );
      return Object.fromEntries(results.map(r => [r.id, { historical: r.historical, performance: r.performance, comparative: r.comparative }]));
    },
    enabled: !!id && !!activeProfile?.id && isBudgetableAccount && childAccounts.length > 0
  });

  const isNonBudgetableAccount = !isBudgetableAccount && !isOpeningBalanceEquity;

  const { data: balanceData } = useQuery({
    queryKey: ['account-balance-trend', id, activeProfile?.id],
    queryFn: async () => {
      return await budgetAnalytics.getAccountBalanceTrend(id, 12, activeProfile.id);
    },
    enabled: !!id && !!activeProfile?.id && isNonBudgetableAccount
  });

  const { data: cashFlowData } = useQuery({
    queryKey: ['account-cash-flow', id, activeProfile?.id],
    queryFn: async () => {
      return await budgetAnalytics.getAccountCashFlow(id, 12, activeProfile.id);
    },
    enabled: !!id && !!activeProfile?.id && isNonBudgetableAccount && (account?.account_class === 'asset' || account?.class === 'asset' || account?.account_class === 'liability' || account?.class === 'liability')
  });

  const { data: counterparties } = useQuery({
    queryKey: ['account-counterparties', id, activeProfile?.id],
    queryFn: async () => {
      return await budgetAnalytics.getAccountCounterparties(id, 12, activeProfile.id);
    },
    enabled: !!id && !!activeProfile?.id && isNonBudgetableAccount && (account?.account_class === 'asset' || account?.class === 'asset' || account?.account_class === 'liability' || account?.class === 'liability')
  });

  const hasChildAccounts = childAccounts.length > 0;
  const allAccountIds = useMemo(() => [id, ...childAccountIds], [id, childAccountIds]);
  const PAGE_SIZE = 10;

  const {
    data: journalLinesData,
    isLoading: journalLinesLoading,
    error: journalLinesError
  } = useQuery({
    queryKey: ['journal-lines-paginated', 'account', id, activeProfile?.id, datePreset, isOpeningBalanceEquity, hasChildAccounts, childAccountIds, isBudgetableAccount, currentPage],
    queryFn: async () => {
      if (!id || !activeProfile) return { lines: [], totalCount: 0, hasMore: false };

      const useNoDateFilter = isBudgetableAccount || isOpeningBalanceEquity;
      const offset = currentPage * PAGE_SIZE;

      if (hasChildAccounts) {
        return await getMultiAccountJournalLinesPaginated({
          profileId: activeProfile.id,
          accountIds: allAccountIds,
          startDate: useNoDateFilter ? null : formatDateForDb(dateRange.start),
          endDate: useNoDateFilter ? null : formatDateForDb(dateRange.end),
          limit: PAGE_SIZE,
          offset: offset
        });
      }

      return await getAccountJournalLinesPaginated({
        profileId: activeProfile.id,
        accountId: id,
        startDate: useNoDateFilter ? null : formatDateForDb(dateRange.start),
        endDate: useNoDateFilter ? null : formatDateForDb(dateRange.end),
        limit: PAGE_SIZE,
        offset: offset
      });
    },
    enabled: !!id && !!activeProfile,
    placeholderData: keepPreviousData
  });

  const journalLines = journalLinesData?.lines || [];
  const totalJournalLines = journalLinesData?.totalCount || 0;
  const totalPages = Math.ceil(totalJournalLines / PAGE_SIZE);
  const hasNextPage = currentPage < totalPages - 1;
  const hasPreviousPage = currentPage > 0;

  const {
    data: auditHistoryData,
    isLoading: auditHistoryLoading,
    error: auditHistoryError
  } = useQuery({
    queryKey: ['audit-history-paginated', 'account', id, activeProfile?.id, datePreset, isBudgetableAccount, currentAuditPage, childAccounts.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!id || !activeProfile) return { lines: [], totalCount: 0, hasMore: false };
      const offset = currentAuditPage * PAGE_SIZE;

      const accountIds = [id, ...childAccounts.map(c => c.id)];

      if (accountIds.length > 1) {
        return await getMultiAccountAuditHistoryPaginated({
          profileId: activeProfile.id,
          accountIds: accountIds,
          startDate: isBudgetableAccount ? null : formatDateForDb(dateRange.start),
          endDate: isBudgetableAccount ? null : formatDateForDb(dateRange.end),
          limit: PAGE_SIZE,
          offset: offset
        });
      } else {
        return await getAccountAuditHistoryPaginated({
          profileId: activeProfile.id,
          accountId: id,
          startDate: isBudgetableAccount ? null : formatDateForDb(dateRange.start),
          endDate: isBudgetableAccount ? null : formatDateForDb(dateRange.end),
          limit: PAGE_SIZE,
          offset: offset
        });
      }
    },
    enabled: !!id && !!activeProfile && (activeTab === 'audit' || budgetLedgerTab === 'audit'),
    placeholderData: keepPreviousData
  });

  const auditHistoryLines = auditHistoryData?.lines || [];
  const totalAuditLines = auditHistoryData?.totalCount || 0;
  const totalAuditPages = Math.ceil(totalAuditLines / PAGE_SIZE);
  const hasNextAuditPage = currentAuditPage < totalAuditPages - 1;
  const hasPreviousAuditPage = currentAuditPage > 0;

  const deleteMutation = useMutation({
    mutationFn: async ({ id }) => {
      if (!activeProfile) throw new Error('No active profile');
      return deleteUserCreatedAccount(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['liabilities'] });
      queryClient.invalidateQueries({ queryKey: ['equity'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      toast.success('Account deleted');
      navigate(-1);
    },
    onError: (error) => {
      toast.error(`Failed to delete account: ${error.message}`);
    }
  });

  const { data: transactionCount = 0 } = useQuery({
    queryKey: ['account-transaction-count', id, activeProfile?.id],
    queryFn: async () => {
      if (!id || !activeProfile) return 0;
      const { count, error } = await firstsavvy.supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('category_account_id', id)
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!id && !!activeProfile?.id
  });

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ['account-pending-count', id, activeProfile?.id],
    queryFn: async () => {
      if (!id || !activeProfile) return 0;
      const { count, error } = await firstsavvy.supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('bank_account_id', id)
        .eq('profile_id', activeProfile.id)
        .eq('status', 'pending');
      if (error) throw error;
      return count || 0;
    },
    enabled: !!id && !!activeProfile?.id
  });

  const { data: replacementCategories = [] } = useQuery({
    queryKey: ['replacement-categories', id, activeProfile?.id, account?.account_class],
    queryFn: async () => {
      if (!id || !activeProfile || !account) return [];
      const accountClass = account.account_class || account.class;
      const { data, error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .select('id, display_name, account_name, account_number')
        .eq('profile_id', activeProfile.id)
        .eq('class', accountClass)
        .eq('is_active', true)
        .neq('id', id)
        .order('account_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!id && !!activeProfile?.id && !!account && showReassignModal
  });

  const reassignAndDeleteMutation = useMutation({
    mutationFn: async ({ targetAccountId }) => {
      if (!targetAccountId) throw new Error('Please select a replacement category');
      const { error: txError } = await firstsavvy.supabase
        .from('transactions')
        .update({ category_account_id: targetAccountId })
        .eq('category_account_id', id)
        .eq('profile_id', activeProfile.id);
      if (txError) throw txError;
      return deleteUserCreatedAccount(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['liabilities'] });
      queryClient.invalidateQueries({ queryKey: ['equity'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['journal-lines'] });
      toast.success('Transactions moved and account deleted');
      navigate(-1);
    },
    onError: (error) => {
      toast.error(`Failed: ${error.message}`);
    }
  });

  const updateTransactionMutation = useMutation({
    mutationFn: async ({ transactionId, updates }) => {
      return await firstsavvy.entities.Transaction.update(transactionId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-lines'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['budget-analytics'] });
      setEditingTransactionId(null);
      toast.success('Transaction updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update transaction: ${error.message}`);
    }
  });

  const startEditingTransaction = async (activity) => {
    if (!activity.transactionId) return;

    const { data: transaction, error } = await firstsavvy.supabase
      .from('transactions')
      .select('id, description, category_account_id, contact_id')
      .eq('id', activity.transactionId)
      .maybeSingle();

    if (error) {
      toast.error('Failed to load transaction details');
      return;
    }

    if (!transaction) {
      toast.error('Transaction not found');
      return;
    }

    setEditingTransactionId(transaction.id);
    setEditDescription(transaction.description || '');
    setEditCategoryId(transaction.category_account_id || '');
    setEditContactId(transaction.contact_id || '');
  };

  const cancelEditingTransaction = () => {
    setEditingTransactionId(null);
    setEditDescription('');
    setEditCategoryId('');
    setEditContactId('');
  };

  const saveTransactionEdit = async (transactionId) => {
    if (!transactionId) return;

    const updates = {
      description: editDescription,
      category_account_id: editCategoryId || null,
      contact_id: editContactId || null
    };

    updateTransactionMutation.mutate({ transactionId, updates });
  };

  const isBankAccount = useMemo(() => {
    if (!account) return false;
    const accountClass = account.account_class || account.class;
    const accountDetail = account.account_detail;

    if ((accountClass === 'asset' || accountClass === 'liability') && accountDetail) {
      const bankDetails = ['checking_account', 'savings_account', 'Checking', 'Savings', 'money_market', 'certificate_of_deposit'];
      return bankDetails.includes(accountDetail);
    }
    return false;
  }, [account]);

  const isActive = account?.is_active !== false;
  const accountClass = account?.account_class || account?.class || 'Asset';

  const { allActivity, analytics, beginningBalance, endingBalance } = useMemo(() => {
    const accountClass = account?.account_class || account?.class || 'asset';
    const isDebitNormal = accountClass === 'asset' || accountClass === 'expense';

    let combined = journalLines.map(jl => {
      const entryType = jl.entry_type || 'adjustment';

      return {
        ...jl,
        id: jl.line_id,
        activityType: 'posted',
        displayDate: jl.entry_date,
        displayDescription: jl.line_description || jl.entry_description,
        debitAmount: jl.debit_amount,
        creditAmount: jl.credit_amount,
        entryNumber: jl.entry_number,
        journalEntryId: jl.entry_id,
        transactionId: jl.transaction_id,
        entryType,
        account_name: jl.offsetting_accounts,
        category: jl.account_name,
        contact: jl.contact_name,
        offsettingAccounts: jl.offsetting_accounts,
        runningBalance: parseFloat(jl.running_balance || 0),
        checkNumber: jl.check_number || null
      };
    });

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      combined = combined.filter(item =>
        item.displayDescription?.toLowerCase().includes(query) ||
        item.entryNumber?.toLowerCase().includes(query) ||
        item.offsettingAccounts?.toLowerCase().includes(query)
      );
    }

    if (filters.entryType !== 'all') {
      combined = combined.filter(item => item.entryType === filters.entryType);
    }

    if (filters.minAmount) {
      const minAmt = parseFloat(filters.minAmount);
      combined = combined.filter(item => {
        const amount = Math.abs(parseFloat(item.debitAmount || item.creditAmount || 0));
        return amount >= minAmt;
      });
    }

    if (filters.maxAmount) {
      const maxAmt = parseFloat(filters.maxAmount);
      combined = combined.filter(item => {
        const amount = Math.abs(parseFloat(item.debitAmount || item.creditAmount || 0));
        return amount <= maxAmt;
      });
    }

    if (filters.contact) {
      const contactQuery = filters.contact.toLowerCase();
      combined = combined.filter(item =>
        item.offsettingAccounts?.toLowerCase().includes(contactQuery) ||
        item.contact_name?.toLowerCase().includes(contactQuery)
      );
    }

    combined.sort((a, b) => {
      const dateA = new Date(a.displayDate);
      const dateB = new Date(b.displayDate);
      const dateDiff = dateB - dateA;

      if (dateDiff === 0) {
        if (a.entryType === 'opening_balance' && b.entryType !== 'opening_balance') return 1;
        if (a.entryType !== 'opening_balance' && b.entryType === 'opening_balance') return -1;
      }

      return dateDiff;
    });

    const flipDebitsCredits = accountClass === 'expense' || accountClass === 'equity';

    const activitiesWithBalance = combined.map(activity => ({
      ...activity,
      calculatedDebit: flipDebitsCredits ? activity.creditAmount || 0 : activity.debitAmount || 0,
      calculatedCredit: flipDebitsCredits ? activity.debitAmount || 0 : activity.creditAmount || 0
    }));

    let beginningBal = null;
    if (dateRange.start && activitiesWithBalance.length > 0) {
      const oldestActivity = activitiesWithBalance[activitiesWithBalance.length - 1];
      const oldestDebit = oldestActivity.debitAmount || 0;
      const oldestCredit = oldestActivity.creditAmount || 0;
      const oldestChange = isDebitNormal ? (oldestDebit - oldestCredit) : (oldestCredit - oldestDebit);
      beginningBal = parseFloat(oldestActivity.runningBalance || 0) - oldestChange;
    }

    const endingBal = activitiesWithBalance.length > 0
      ? activitiesWithBalance[0].runningBalance
      : 0;

    const totalDebits = activitiesWithBalance.reduce((sum, a) => sum + (a.calculatedDebit || 0), 0);
    const totalCredits = activitiesWithBalance.reduce((sum, a) => sum + (a.calculatedCredit || 0), 0);
    const netChange = totalDebits - totalCredits;

    const analyticsData = {
      transactionCount: combined.length,
      totalDebits,
      totalCredits,
      netChange,
      avgTransaction: combined.length > 0 ? Math.abs(totalDebits + totalCredits) / combined.length : 0,
      firstTransaction: combined.length > 0 ? combined[combined.length - 1].displayDate : null,
      lastTransaction: combined.length > 0 ? combined[0].displayDate : null
    };

    return {
      allActivity: activitiesWithBalance,
      analytics: analyticsData,
      beginningBalance: dateRange.start ? beginningBal : null,
      endingBalance: endingBal
    };
  }, [journalLines, account, searchQuery, dateRange, filters]);

  const { allAuditActivity, auditAnalytics } = useMemo(() => {
    if (activeTab !== 'audit' && budgetLedgerTab !== 'audit') return { allAuditActivity: [], auditAnalytics: {} };

    const accountClass = account?.account_class || account?.class || 'asset';
    const isDebitNormal = accountClass === 'asset' || accountClass === 'expense';

    let combined = auditHistoryLines.map(jl => {
      const entryType = jl.entry_type || 'adjustment';
      let fromToDisplay = '';

      if (entryType === 'transfer') {
        fromToDisplay = jl.offsetting_accounts || 'Transfer';
      } else if (entryType === 'credit_card_payment') {
        fromToDisplay = 'Credit Card Payment';
      } else if (jl.contact_name) {
        fromToDisplay = jl.contact_name;
      }

      return {
        ...jl,
        id: jl.line_id,
        activityType: 'posted',
        displayDate: jl.transaction_date || jl.entry_date,
        displayDescription: jl.line_description || jl.entry_description,
        debitAmount: jl.debit_amount,
        creditAmount: jl.credit_amount,
        entryNumber: jl.entry_number,
        journalEntryId: jl.entry_id,
        transactionId: jl.transaction_id,
        entryType,
        offsettingAccounts: fromToDisplay,
        runningBalance: parseFloat(jl.running_balance || 0),
        createdAt: jl.created_at,
        actorName: jl.actor_display_name || null,
      };
    });

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      combined = combined.filter(item =>
        item.displayDescription?.toLowerCase().includes(query) ||
        item.entryNumber?.toLowerCase().includes(query) ||
        item.offsettingAccounts?.toLowerCase().includes(query)
      );
    }

    combined.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.displayDate);
      const dateB = new Date(b.createdAt || b.displayDate);
      return dateB - dateA;
    });

    const flipDebitsCredits = accountClass === 'expense' || accountClass === 'equity';

    const activitiesWithBalance = combined.map(activity => ({
      ...activity,
      calculatedDebit: flipDebitsCredits ? activity.creditAmount || 0 : activity.debitAmount || 0,
      calculatedCredit: flipDebitsCredits ? activity.debitAmount || 0 : activity.creditAmount || 0
    }));

    const totalDebits = activitiesWithBalance.reduce((sum, a) => sum + (a.calculatedDebit || 0), 0);
    const totalCredits = activitiesWithBalance.reduce((sum, a) => sum + (a.calculatedCredit || 0), 0);

    const analyticsData = {
      transactionCount: combined.length,
      totalDebits,
      totalCredits
    };

    return {
      allAuditActivity: activitiesWithBalance,
      auditAnalytics: analyticsData
    };
  }, [auditHistoryLines, account, searchQuery, activeTab, budgetLedgerTab]);

  const goToNextPage = () => {
    if (hasNextPage) {
      setCurrentPage(prev => prev + 1);
    }
  };

  const goToPreviousPage = () => {
    if (hasPreviousPage) {
      setCurrentPage(prev => prev - 1);
    }
  };

  const goToNextAuditPage = () => {
    if (hasNextAuditPage) {
      setCurrentAuditPage(prev => prev + 1);
    }
  };

  const goToPreviousAuditPage = () => {
    if (hasPreviousAuditPage) {
      setCurrentAuditPage(prev => prev - 1);
    }
  };

  React.useEffect(() => {
    setCurrentPage(0);
  }, [datePreset, id, searchQuery, filters]);

  React.useEffect(() => {
    setCurrentAuditPage(0);
  }, [datePreset, id]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.entryType !== 'all') count++;
    if (filters.minAmount) count++;
    if (filters.maxAmount) count++;
    if (filters.contact) count++;
    if (datePreset !== 'all') count++;
    return count;
  }, [filters, datePreset]);

  const clearFilters = () => {
    setFilters({
      entryType: 'all',
      minAmount: '',
      maxAmount: '',
      contact: ''
    });
    setDatePreset('all');
  };

  const handleDelete = () => {
    if (transactionCount > 0) {
      setShowReassignModal(true);
      return;
    }
    if (confirm('Are you sure you want to delete this account? This action cannot be undone.')) {
      deleteMutation.mutate({ id: account.id });
    }
  };

  const handleReassignAndDelete = () => {
    if (!reassignTargetId) {
      toast.error('Please select a replacement category');
      return;
    }
    setIsReassigning(true);
    reassignAndDeleteMutation.mutate(
      { targetAccountId: reassignTargetId },
      {
        onSettled: () => {
          setIsReassigning(false);
          setShowReassignModal(false);
        }
      }
    );
  };

  const handleExport = () => {
    const csvContent = [
      ['Date', 'Description', 'Reference', 'From/To', 'Amount', 'Balance'].join(','),
      ...allActivity.map(activity => {
        const amount = (activity.calculatedDebit || 0) - (activity.calculatedCredit || 0);
        return [
          format(new Date(activity.displayDate), 'yyyy-MM-dd'),
          `"${activity.displayDescription}"`,
          activity.entryNumber || '',
          `"${activity.offsettingAccounts || ''}"`,
          amount,
          activity.runningBalance
        ].join(',');
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `account-register-${account.account_number || account.id}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Register exported to CSV');
  };

  const handlePrint = () => {
    window.print();
    toast.info('Opening print dialog...');
  };

  const handleFileUpload = async (file) => {
    if (!file) return;

    setUploadedFile(file);
    try {
      const data = await processStatementFile(file);

      setProcessedData(data);

      if (data.type === 'transactions') {
        setOfxParsedData(data);
        setGoLiveDate(data.statementStartDate || '');
        setImportStep('goLive');
      } else {
        setImportStep('mapping');
      }
    } catch (error) {
      toast.error(error.message || 'Failed to process file');
      setUploadedFile(null);
    }
  };

  const handleOfxImport = async (data, selectedGoLiveDate = null) => {
    const { transactions, endingBalance, institutionName, accountNumber, statementStartDate, statementEndDate } = data;

    if (!transactions || transactions.length === 0) {
      toast.error('No transactions found in file');
      setUploadedFile(null);
      return;
    }

    const accountClass = account.account_class || account.class || 'asset';

    let transactionsToImport = transactions;
    let openingBalance = null;

    if (selectedGoLiveDate) {
      const { beforeCutoff, afterCutoff } = splitTransactionsByGoLiveDate(transactions, selectedGoLiveDate);
      transactionsToImport = afterCutoff;

      if (beforeCutoff.length > 0 && endingBalance !== null && endingBalance !== undefined && totalJournalLines === 0) {
        openingBalance = calculateOpeningBalanceFromPreCutoff(beforeCutoff, endingBalance, accountClass);
      }
    }

    setIsImporting(true);
    try {
      if (openingBalance !== null && totalJournalLines === 0) {
        const openingDate = new Date(selectedGoLiveDate);
        openingDate.setDate(openingDate.getDate() - 1);

        try {
          await createOpeningBalanceJournalEntry({
            profileId: activeProfile.id,
            userId: user.id,
            accountId: account.id,
            openingBalance,
            openingDate: openingDate.toISOString().split('T')[0],
            accountName: account.display_name || account.account_name,
            accountClass
          });
        } catch (error) {
          toast.error('Failed to create opening balance journal entry');
          setIsImporting(false);
          return;
        }
      }

      const { duplicates, uniqueTransactions } = await detectDuplicateTransactions(
        account.id,
        transactionsToImport
      );

      const allTransactions = uniqueTransactions
        .filter(txn => txn.description && !txn.description.toLowerCase().includes('beginning balance'))
        .map(txn => ({
          profile_id: activeProfile.id,
          user_id: user.id,
          bank_account_id: account.id,
          status: 'pending',
          date: txn.date,
          user_date: txn.user_date || null,
          description: txn.description,
          original_description: txn.original_description,
          amount: txn.type === 'expense' ? -Math.abs(txn.amount) : Math.abs(txn.amount),
          type: txn.type,
          check_number: txn.check_number || null,
          fitid: txn.fitid || null,
          extended_name: txn.extended_name || null,
          corrected_fitid: txn.corrected_fitid || null,
          correct_action: txn.correct_action || null,
          transaction_subtype: txn.transaction_subtype || null
        }));

      if (allTransactions.length > 0) {
        const { error } = await firstsavvy
          .from('transactions')
          .insert(allTransactions);

        if (error) throw error;
      }

      const accountUpdate = {
        last_synced_at: new Date().toISOString()
      };

      if (endingBalance !== null && endingBalance !== undefined) {
        accountUpdate.bank_balance = endingBalance;
      }

      if (institutionName && !account.institution_name) {
        accountUpdate.institution_name = institutionName;
      }

      const last4 = trimAccountNumberLast4(accountNumber);
      if (last4 && !account.account_number_last4) {
        accountUpdate.account_number_last4 = last4;
      }

      if (selectedGoLiveDate) {
        accountUpdate.statement_start_date = selectedGoLiveDate;
      }

      if (statementEndDate) {
        accountUpdate.statement_end_date = statementEndDate;
        accountUpdate.last_statement_date = statementEndDate;
      }

      const { error: bankBalanceError } = await firstsavvy
        .from('user_chart_of_accounts')
        .update(accountUpdate)
        .eq('id', account.id);

      if (bankBalanceError) {
      }

      await matchTransfersInBatch(allTransactions);

      queryClient.invalidateQueries({ queryKey: ['account-activity', id] });
      queryClient.invalidateQueries({ queryKey: ['account', id] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });

      const balanceMsg = openingBalance !== null ? ` Beginning balance set to ${formatCurrency(openingBalance)}.` : '';
      const endingBalanceMsg = endingBalance !== null && endingBalance !== undefined ? ` Bank balance set to ${formatCurrency(endingBalance)}.` : '';
      const duplicateMsg = duplicates.length > 0 ? ` (${duplicates.length} duplicates skipped)` : '';
      toast.success(`Successfully imported ${allTransactions.length} transactions${duplicateMsg}.${balanceMsg}${endingBalanceMsg}`);

      setShowImportDialog(false);
      setUploadedFile(null);
      setProcessedData(null);
      setMappedTransactions([]);
      setOfxParsedData(null);
      setGoLiveDate('');
      setImportStep('upload');
    } catch (error) {
      toast.error(error.message || 'Failed to import transactions');
    } finally {
      setIsImporting(false);
    }
  };

  const handleCsvMapping = async (mappingConfig) => {
    const { columnMappings, dateFormat, amountType, debitColumn, creditColumn, beginningBalance, endingBalance } = mappingConfig;

    const accountClass = account.account_class || account.class || 'asset';

    const transactions = mapCsvToTransactions(
      processedData,
      columnMappings,
      amountType,
      debitColumn,
      creditColumn,
      accountClass
    );

    setMappedTransactions(transactions);

    if (transactions.length === 0) {
      toast.error('No transactions to import');
      setIsImporting(false);
      return;
    }

    setIsImporting(true);
    try {
      if (beginningBalance !== null && beginningBalance !== undefined && totalJournalLines === 0) {
        const earliestDate = transactions.reduce((earliest, txn) => {
          const txnDate = new Date(txn.date);
          return !earliest || txnDate < earliest ? txnDate : earliest;
        }, null);

        if (earliestDate) {
          const openingDate = new Date(earliestDate);
          openingDate.setDate(openingDate.getDate() - 1);

          try {
            await createOpeningBalanceJournalEntry({
              profileId: activeProfile.id,
              userId: user.id,
              accountId: account.id,
              openingBalance: beginningBalance,
              openingDate: openingDate.toISOString().split('T')[0],
              accountName: account.display_name || account.account_name,
              accountClass: account.account_class
            });
          } catch (error) {
            toast.error('Failed to create opening balance journal entry');
            setIsImporting(false);
            return;
          }
        }
      }

      const { duplicates, uniqueTransactions } = await detectDuplicateTransactions(
        account.id,
        transactions
      );

      const allTransactions = uniqueTransactions
        .filter(txn => txn.description && !txn.description.toLowerCase().includes('beginning balance'))
        .map(txn => ({
          profile_id: activeProfile.id,
          user_id: user.id,
          bank_account_id: account.id,
          status: 'pending',
          date: txn.date,
          user_date: txn.user_date || null,
          description: txn.description,
          original_description: txn.original_description,
          amount: txn.type === 'expense' ? -Math.abs(txn.amount) : Math.abs(txn.amount),
          type: txn.type,
          check_number: txn.check_number || null,
          fitid: txn.fitid || null,
          extended_name: txn.extended_name || null,
          corrected_fitid: txn.corrected_fitid || null,
          correct_action: txn.correct_action || null,
          transaction_subtype: txn.transaction_subtype || null
        }));

      if (allTransactions.length > 0) {
        const { error } = await firstsavvy
          .from('transactions')
          .insert(allTransactions);

        if (error) throw error;
      }

      const accountUpdate = {
        last_synced_at: new Date().toISOString()
      };

      if (endingBalance !== null && endingBalance !== undefined) {
        accountUpdate.bank_balance = endingBalance;
      }

      const { error: bankBalanceError } = await firstsavvy
        .from('user_chart_of_accounts')
        .update(accountUpdate)
        .eq('id', account.id);

      if (bankBalanceError) {
      }

      await matchTransfersInBatch(allTransactions);

      queryClient.invalidateQueries({ queryKey: ['account-activity', id] });
      queryClient.invalidateQueries({ queryKey: ['account', id] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });

      const balanceMsg = beginningBalance !== null && beginningBalance !== undefined ? ` Beginning balance set to ${formatCurrency(beginningBalance)}.` : '';
      const endingBalanceMsg = endingBalance !== null && endingBalance !== undefined ? ` Bank balance set to ${formatCurrency(endingBalance)}.` : '';
      const duplicateMsg = duplicates.length > 0 ? ` (${duplicates.length} duplicates skipped)` : '';
      toast.success(`Successfully imported ${allTransactions.length} transactions${duplicateMsg}.${balanceMsg}${endingBalanceMsg}`);

      setShowImportDialog(false);
      setUploadedFile(null);
      setProcessedData(null);
      setMappedTransactions([]);
      setOfxParsedData(null);
      setGoLiveDate('');
      setImportStep('upload');
    } catch (error) {
      toast.error(error.message || 'Failed to import transactions');
    } finally {
      setIsImporting(false);
    }
  };

  const handleUndoTransaction = async (transactionId) => {
    try {
      const { data, error } = await firstsavvy.rpc('undo_posted_transaction', {
        p_transaction_id: transactionId
      });

      if (error) {
        console.error('RPC Error:', error);
        toast.error(error.message || 'Failed to undo transaction');
        return;
      }

      if (data?.success) {
        toast.success('Transaction moved back to pending');
        queryClient.invalidateQueries(['journal-lines-paginated']);
        queryClient.invalidateQueries(['audit-history-paginated']);
        queryClient.invalidateQueries(['transactions']);
      } else {
        console.error('Function returned error:', data);
        toast.error(data?.error || 'Failed to undo transaction');
      }
    } catch (error) {
      console.error('Error undoing transaction:', error);
      toast.error(error.message || 'Failed to undo transaction');
    }
  };

  if (accountLoading) {
    return (
      <div className="p-8">
        <div className="mx-auto">
          <div className="text-center text-slate-500">Loading account...</div>
        </div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="p-8">
        <div className="mx-auto">
          <div className="text-center text-slate-500">Account not found</div>
          <div className="text-center mt-4">
            <Button onClick={() => navigate(-1)} variant="outline">
              Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const ledgerTitle = isOpeningBalanceEquity
    ? 'Opening Balance Entries'
    : isTransactionBasedAccount
      ? 'Account Register'
      : 'General Ledger Activity';

  return (
    <div className="px-3 md:px-4 pt-0.5 pb-3 md:pb-4">
      <div className="mx-auto space-y-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isBudgetableAccount && isBudgetEditMode && (
              <div className="flex items-center gap-2 ml-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsBudgetEditMode(false)}
                  className="gap-1.5 h-8"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => setIsBudgetEditMode(false)}
                  className="gap-1.5 h-8"
                >
                  <Save className="w-3.5 h-3.5" />
                  Done
                </Button>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(returnTo === 'budgeting' ? '/Budgeting' : `/Banking${returnUrl}`)}
            className="h-8 w-8 p-0 text-slate-400 hover:text-slate-700"
            title="Close"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <AccountHeaderCard
          account={account}
          endingBalance={endingBalance}
          beginningBalance={beginningBalance}
          analytics={analytics}
          transactionCount={transactionCount}
          pendingCount={pendingCount}
          isBankAccount={isBankAccount}
          onEdit={() => setEditSheetOpen(true)}
          onExport={handleExport}
          onPrint={handlePrint}
          onDelete={handleDelete}
          budget={budget}
          childAccounts={childAccounts}
          childBudgets={childBudgets}
          isBudgetEditMode={isBudgetEditMode}
          onBudgetEditChange={setIsBudgetEditMode}
          spendingOnlyMode={spendingOnlyMode}
          currentMonthSpending={currentMonthSpending}
          historicalData={historicalData}
          linkedAccounts={linkedAccounts}
          onNavigateToLinked={(linkedId) => navigate(`/Banking/account/${linkedId}`)}
        />

        <InsightsCard
          account={account}
          budget={budget}
          historicalData={historicalData}
          vendorData={vendorData}
          currentMonthSpending={currentMonthSpending}
          performanceHistory={performanceHistory}
          comparativeData={comparativeData}
          childAccounts={childAccounts}
          childBudgets={childBudgets}
          childSpending={childSpending}
          childAnalytics={childAnalytics}
          spendingOnlyMode={spendingOnlyMode}
          selectedMonth={budgetMonth}
          onMonthChange={setBudgetMonth}
          balanceData={balanceData}
          cashFlowData={cashFlowData}
          counterparties={counterparties?.counterparties}
        />

        <AccountLedgerCard
          title={ledgerTitle}
          isOpeningBalanceEquity={isOpeningBalanceEquity}
          isBudgetable={isBudgetableAccount}
          allActivity={allActivity}
          allAuditActivity={allAuditActivity}
          journalLinesLoading={journalLinesLoading}
          journalLinesError={journalLinesError}
          auditHistoryLoading={auditHistoryLoading}
          auditHistoryError={auditHistoryError}
          currentPage={currentPage}
          totalPages={totalPages}
          totalJournalLines={totalJournalLines}
          pageSize={PAGE_SIZE}
          onPrevPage={goToPreviousPage}
          onNextPage={goToNextPage}
          hasPreviousPage={hasPreviousPage}
          hasNextPage={hasNextPage}
          currentAuditPage={currentAuditPage}
          totalAuditPages={totalAuditPages}
          totalAuditLines={totalAuditLines}
          onPrevAuditPage={goToPreviousAuditPage}
          onNextAuditPage={goToNextAuditPage}
          hasPreviousAuditPage={hasPreviousAuditPage}
          hasNextAuditPage={hasNextAuditPage}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters(!showFilters)}
          activeFilterCount={activeFilterCount}
          filters={filters}
          onFiltersChange={setFilters}
          datePreset={datePreset}
          onDatePresetChange={setDatePreset}
          onClearFilters={clearFilters}
          editingTransactionId={editingTransactionId}
          editDescription={editDescription}
          onEditDescriptionChange={setEditDescription}
          editCategoryId={editCategoryId}
          onEditCategoryIdChange={setEditCategoryId}
          editContactId={editContactId}
          onEditContactIdChange={setEditContactId}
          onStartEditing={startEditingTransaction}
          onSaveEdit={saveTransactionEdit}
          onCancelEdit={cancelEditingTransaction}
          updateTransactionPending={updateTransactionMutation.isPending}
          onViewJournalEntry={setSelectedJournalEntryId}
          onViewAuditHistory={setSelectedTransactionForAudit}
          onUndoTransaction={handleUndoTransaction}
          profileId={activeProfile?.id}
          childAccounts={childAccounts}
          accountClass={accountClass}
          getAuditEntryTypeLabel={getAuditEntryTypeLabel}
          activeTab={isBudgetableAccount ? budgetLedgerTab : activeTab}
          onTabChange={isBudgetableAccount ? setBudgetLedgerTab : setActiveTab}
        />

        <EditAccountSheet
          open={editSheetOpen}
          onOpenChange={setEditSheetOpen}
          account={account}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['account', id] })}
        />

        {selectedJournalEntryId && (
          <JournalEntryDialog
            entryId={selectedJournalEntryId}
            open={!!selectedJournalEntryId}
            onClose={() => setSelectedJournalEntryId(null)}
          />
        )}

        {selectedTransactionForAudit && (
          <AuditHistoryModal
            transactionId={selectedTransactionForAudit}
            open={!!selectedTransactionForAudit}
            onClose={() => setSelectedTransactionForAudit(null)}
          />
        )}

        <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
          <DialogContent className="max-w-4xl h-[85vh] p-0 gap-0 flex flex-col overflow-hidden">
            <DialogHeader className="px-6 pt-5 pb-3 border-b border-slate-200 flex-shrink-0">
              <DialogTitle className="text-lg font-semibold">
                {importStep === 'upload' && 'Import Transactions'}
                {importStep === 'goLive' && 'Choose Start Date'}
                {importStep === 'mapping' && 'Map CSV Columns'}
                {importStep === 'confirm' && 'Confirm Import'}
              </DialogTitle>
            </DialogHeader>

            <div className="overflow-y-auto px-6 py-5 flex-1">

            {importStep === 'upload' && (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Upload a CSV, OFX, QBO, or QFX file containing your transactions. We'll help you map the columns and import them into this account.
                </div>
                <div
                  onClick={() => document.getElementById('import-file-input')?.click()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) handleFileUpload(file);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors cursor-pointer"
                >
                  <Upload className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                  <p className="text-sm font-medium text-gray-900 mb-1">
                    Click to upload or drag and drop
                  </p>
                  <p className="text-xs text-gray-500">
                    CSV, OFX, QBO, or QFX files supported
                  </p>
                  <input
                    id="import-file-input"
                    type="file"
                    accept=".csv,.ofx,.qbo,.qfx"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                    }}
                    className="hidden"
                  />
                </div>
              </div>
            )}

            {importStep === 'goLive' && ofxParsedData && (
              <div className="space-y-5">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <CalendarClock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-blue-900">When should your account history begin?</p>
                      <p className="text-xs text-blue-700">
                        Transactions before this date will be folded into your opening balance.
                        Only transactions on or after this date will be imported individually.
                      </p>
                    </div>
                  </div>
                </div>

                {ofxParsedData.institutionName && (
                  <div className="text-sm text-slate-600">
                    <span className="font-medium">Institution:</span> {ofxParsedData.institutionName}
                  </div>
                )}

                {ofxParsedData.statementStartDate && ofxParsedData.statementEndDate && (
                  <div className="text-xs text-slate-500">
                    Statement period: {ofxParsedData.statementStartDate} to {ofxParsedData.statementEndDate}
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Account Start Date</Label>
                  <Input
                    type="date"
                    value={goLiveDate}
                    onChange={(e) => setGoLiveDate(e.target.value)}
                    className="max-w-[200px]"
                  />
                  <p className="text-xs text-slate-500">
                    {ofxParsedData.transactions?.length || 0} transactions found in file.
                    {goLiveDate && (() => {
                      const { beforeCutoff, afterCutoff } = splitTransactionsByGoLiveDate(ofxParsedData.transactions, goLiveDate);
                      return (
                        <span>
                          {' '}{afterCutoff.length} will be imported, {beforeCutoff.length} will be included in the opening balance.
                        </span>
                      );
                    })()}
                  </p>
                </div>

                <div className="flex justify-between items-center gap-3 pt-3 border-t">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setImportStep('upload');
                      setOfxParsedData(null);
                      setGoLiveDate('');
                      setUploadedFile(null);
                      setProcessedData(null);
                    }}
                    disabled={isImporting}
                  >
                    Back
                  </Button>
                  <Button
                    onClick={() => handleOfxImport(ofxParsedData, goLiveDate || null)}
                    disabled={isImporting}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isImporting ? 'Importing...' : 'Import Transactions'}
                  </Button>
                </div>
              </div>
            )}

            {importStep === 'mapping' && processedData && (
              <CsvColumnMapper
                csvData={processedData}
                onMap={handleCsvMapping}
                onCancel={() => {
                  setImportStep('upload');
                  setProcessedData(null);
                  setUploadedFile(null);
                }}
                isImporting={isImporting}
                isFirstImport={totalJournalLines === 0}
                suggestedBeginningBalance={account?.current_balance || 0}
                profileId={activeProfile?.id}
                institutionName={account?.institution_name || account?.display_name || 'Unknown Bank'}
                accountClass={account?.class || 'asset'}
              />
            )}

            {importStep === 'confirm' && (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                      <Download className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-green-900">
                        Ready to Import
                      </p>
                      <p className="text-xs text-green-700">
                        {mappedTransactions.length} transactions will be imported to {account.display_name}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setImportStep('mapping');
                    }}
                    disabled={isImporting}
                  >
                    Back
                  </Button>
                  <Button
                    onClick={() => handleCsvMapping({
                      columnMappings: {},
                      amountType: 'single',
                      beginningBalance: null,
                      endingBalance: null
                    })}
                    disabled={isImporting}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isImporting ? 'Processing...' : 'Finish Mapping'}
                  </Button>
                </div>
              </div>
            )}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={showReassignModal} onOpenChange={setShowReassignModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Move Transactions Before Deleting</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-slate-600">
                This category has <span className="font-semibold text-slate-900">{transactionCount}</span> {transactionCount === 1 ? 'transaction' : 'transactions'} assigned to it. Move {transactionCount === 1 ? 'it' : 'them'} to another category before deleting.
              </p>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Move to category</Label>
                <Select
                  value={reassignTargetId}
                  onValueChange={setReassignTargetId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a category..." />
                  </SelectTrigger>
                  <SelectContent>
                    {replacementCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.display_name || cat.account_name} {cat.account_number ? `(${cat.account_number})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {replacementCategories.length === 0 && (
                  <p className="text-xs text-amber-600">
                    No other active categories available. Create another category first.
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setShowReassignModal(false)} disabled={isReassigning}>
                Cancel
              </Button>
              <Button
                onClick={handleReassignAndDelete}
                disabled={isReassigning || !reassignTargetId || replacementCategories.length === 0}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isReassigning ? 'Moving & Deleting...' : 'Move & Delete'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

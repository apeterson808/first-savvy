import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { startOfMonth, endOfMonth } from 'date-fns';
import { useProfile } from '@/contexts/ProfileContext';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ClickThroughSelect, ClickThroughSelectItem } from '@/components/ui/ClickThroughSelect';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Wallet, RefreshCw, Plus, ArrowUpDown, ArrowUp, ArrowDown, Settings, Check, Upload, Package, MoreVertical, Edit2, Eye, ToggleLeft, ToggleRight, FileText, BarChart2, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import AccountCreationWizard from './AccountCreationWizard';
import EditAccountSheet from './EditAccountSheet';
import AmazonOrderImporter from './AmazonOrderImporter';
import { getGroupedAccountsForTable } from './accountSortUtils';
import { getAccountDisplayName } from '../utils/constants';
import CreateJournalEntry from '../accounting/CreateJournalEntry';

const getDetailTypeDisplayName = (type) => {
  if (!type) return 'Unknown';
  return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};

const getAccountTypeDisplayName = (type) => {
  if (!type) return 'Unknown';
  return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};


export default function AccountsTable() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [amazonImporterOpen, setAmazonImporterOpen] = useState(false);
  const [showCreateJE, setShowCreateJE] = useState(false);

  const urlParams = new URLSearchParams(window.location.search);
  const initialFilter = urlParams.get('filter') || 'all';

  const [accountTypeFilter, setAccountTypeFilter] = useState(initialFilter);
  const [showInactive, setShowInactive] = useState(false);
  const [showUnusedCategories, setShowUnusedCategories] = useState(false);
  const [sortColumn, setSortColumn] = useState('accountNumber');
  const [sortDirection, setSortDirection] = useState('asc');
  const queryClient = useQueryClient();

  const { data: householdPeople } = useHouseholdPeople(activeProfile?.id);
  const hasHouseholdMember = !!householdPeople?.member;

  const [visibleColumns, setVisibleColumns] = useState({
    accountNumber: false,
    name: true,
    type: true,
    accountType: true,
    detail: true,
    owner: true,
    savvyBalance: true,
    bankBalance: true,
    status: true,
    actions: true
  });

  const { data: rawAccounts = [], isLoading } = useQuery({
    queryKey: ['accounts-table', activeProfile?.id, showInactive],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      return await getUserChartOfAccounts(activeProfile.id, {
        isActive: showInactive ? undefined : true
      });
    },
    enabled: !!activeProfile?.id,
    staleTime: 30000,
    gcTime: 300000
  });

  const accounts = rawAccounts.map(account => {
    const classLabel = account.class ? account.class.charAt(0).toUpperCase() + account.class.slice(1) : 'Unknown';
    return {
      ...account,
      account_name: account.display_name || account.account_detail || `Account ${account.account_number}`,
      name: account.display_name || account.account_detail || `Account ${account.account_number}`,
      entityType: classLabel,
      detail_type: account.account_detail,
      current_balance: account.current_balance || 0
    };
  });

  // Fetch transactions to calculate category totals
  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => firstsavvy.entities.Transaction.list('-date', 1000),
    staleTime: 30000,
    gcTime: 300000
  });

  // Fetch budget account IDs to determine which categories are "in the budget"
  const { data: budgetAccountIds = [] } = useQuery({
    queryKey: ['budget-account-ids', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const { data, error } = await firstsavvy.supabase
        .from('budgets')
        .select('chart_account_id')
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return (data || []).map(b => b.chart_account_id);
    },
    enabled: !!activeProfile?.id,
    staleTime: 30000,
    gcTime: 300000
  });

  const budgetAccountIdSet = React.useMemo(() => new Set(budgetAccountIds), [budgetAccountIds]);

  // Calculate current month spending/income by category
  const today = new Date();
  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);

  const categoryTotals = transactions
    .filter(t => {
      const tDate = new Date(t.date);
      return tDate >= monthStart && tDate <= monthEnd && t.status === 'posted';
    })
    .reduce((acc, t) => {
      if (t.category_account_id) {
        acc[t.category_account_id] = (acc[t.category_account_id] || 0) + t.amount;
      }
      return acc;
    }, {});

  // Build transaction count mapping for all transactions (not filtered by date)
  const transactionCountMap = React.useMemo(() => {
    const countMap = new Map();

    transactions.forEach(t => {
      if (t.bank_account_id) {
        countMap.set(t.bank_account_id, (countMap.get(t.bank_account_id) || 0) + 1);
      }
      if (t.category_account_id) {
        countMap.set(t.category_account_id, (countMap.get(t.category_account_id) || 0) + 1);
      }
    });

    return countMap;
  }, [transactions]);


  const handleSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
  };

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ accountId, isActive }) => {
      const { error } = await firstsavvy
        .from('user_chart_of_accounts')
        .update({ is_active: isActive })
        .eq('id', accountId);
      if (error) throw error;
    },
    onSuccess: (_, { isActive }) => {
      handleSuccess();
      toast.success(isActive ? 'Account marked as active' : 'Account marked as inactive');
    },
    onError: () => {
      toast.error('Failed to update account status');
    }
  });

  // Helper function to check if an account is "used" (has transactions or non-zero balance)
  const isAccountUsed = React.useCallback((account) => {
    // Check if account has non-zero balance
    if (account.current_balance && Math.abs(account.current_balance) > 0.01) {
      return true;
    }

    // Check if account has any transactions (using account_id or chart_account_id)
    if (transactionCountMap.get(account.id) > 0) {
      return true;
    }

    // For parent accounts, recursively check if any child account is used
    const childAccounts = accounts.filter(a => a.parent_bank_account_id === account.id);
    if (childAccounts.length > 0) {
      return childAccounts.some(child => isAccountUsed(child));
    }

    return false;
  }, [accounts, transactionCountMap]);

  // Filter accounts based on selected type
  const filteredAccounts = accounts.filter(acc => {
    let matchesType = accountTypeFilter === 'all' || !accountTypeFilter || acc.entityType === accountTypeFilter;
    if (accountTypeFilter === 'balance_sheet') {
      matchesType = ['Asset', 'Liability', 'Equity'].includes(acc.entityType);
    } else if (accountTypeFilter === 'income_expense') {
      matchesType = ['Income', 'Expense'].includes(acc.entityType);
    }
    if (!matchesType) return false;

    // Hide unused Income/Expense categories unless toggle is on.
    // When viewing inactive accounts, bypass this filter for inactive accounts
    // so all deactivated income/expense categories are visible.
    if (!showUnusedCategories && (acc.entityType === 'Income' || acc.entityType === 'Expense')) {
      const isInactive = acc.is_active === false;
      if (!(showInactive && isInactive)) {
        const hasBudget = budgetAccountIdSet.has(acc.id);
        const used = isAccountUsed(acc);
        if (!hasBudget && !used) return false;
      }
    }

    return true;
  });

  const availableEntityTypes = React.useMemo(() => {
    const allTypes = ['Asset', 'Liability', 'Equity', 'Income', 'Expense'];
    return allTypes.filter(type => {
      return accounts.some(acc => acc.entityType === type);
    });
  }, [accounts]);

  const hasBalanceSheetAccounts = React.useMemo(() =>
    accounts.some(a => ['Asset', 'Liability', 'Equity'].includes(a.entityType)),
  [accounts]);

  const hasIncomeExpenseAccounts = React.useMemo(() =>
    accounts.some(a => ['Income', 'Expense'].includes(a.entityType)),
  [accounts]);

  React.useEffect(() => {
    if (availableEntityTypes.length > 0) {
      const validFilters = [...availableEntityTypes, 'all', 'balance_sheet', 'income_expense'];
      if (accountTypeFilter && !validFilters.includes(accountTypeFilter)) {
        setAccountTypeFilter('all');
        updateUrlFilter('all');
      }
    }
  }, [availableEntityTypes, accountTypeFilter]);

  const updateUrlFilter = (filter) => {
    const url = new URL(window.location);
    url.searchParams.set('filter', filter);
    window.history.replaceState({}, '', url);
  };

  const handleFilterChange = (newFilter) => {
    setAccountTypeFilter(newFilter);
    updateUrlFilter(newFilter);
  };

  React.useEffect(() => {
    if (accountTypeFilter === 'all' || accountTypeFilter === 'balance_sheet' || accountTypeFilter === 'income_expense') {
      setVisibleColumns(v => ({
        ...v,
        type: true,
        accountType: true,
        detail: true
      }));
    } else {
      setVisibleColumns(v => ({
        ...v,
        type: false,
        accountType: false,
        detail: true
      }));
    }
  }, [accountTypeFilter]);

  const entityTypeLabels = {
    'Asset': 'Assets',
    'Liability': 'Liabilities',
    'Equity': 'Equity',
    'Income': 'Income',
    'Expense': 'Expenses'
  };


  // Sort helper
  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (column) => {
    if (sortColumn !== column) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-40" />;
    return sortDirection === 'asc' 
      ? <ArrowUp className="w-3 h-3 ml-1" /> 
      : <ArrowDown className="w-3 h-3 ml-1" />;
  };

  // Get balance for an account (including children if parent)
  // All accounts now use current_balance as the source of truth (class-aware ledger balance)
  const getAccountBalance = (account) => {
    // Use current_balance for leaf accounts
    let balance = account.current_balance || 0;

    // For parent accounts, aggregate children's balances
    if (!account.isSubAccount) {
      const childAccounts = accounts.filter(a => a.parent_bank_account_id === account.id);
      childAccounts.forEach(child => {
        balance += (child.current_balance || 0);
      });
    }
    return balance;
  };

  // Sort filtered accounts - keeping sub-accounts under their parents
  const sortedFilteredAccounts = (() => {
    // Separate parents and children
    const parentAccounts = filteredAccounts.filter(a => !a.parent_bank_account_id);
    const childAccounts = filteredAccounts.filter(a => a.parent_bank_account_id);

    // Sort parents
    const sortedParents = [...parentAccounts].sort((a, b) => {
      let aVal, bVal;

      switch (sortColumn) {
        case 'accountNumber':
          aVal = a.account_number || 0;
          bVal = b.account_number || 0;
          break;
        case 'name':
          aVal = getAccountDisplayName(a).toLowerCase();
          bVal = getAccountDisplayName(b).toLowerCase();
          break;
        case 'type':
          aVal = (a.entityType || '').toLowerCase();
          bVal = (b.entityType || '').toLowerCase();
          break;
        case 'accountType':
          aVal = getAccountTypeDisplayName(a.account_type).toLowerCase();
          bVal = getAccountTypeDisplayName(b.account_type).toLowerCase();
          break;
        case 'detail':
          aVal = getDetailTypeDisplayName(a.account_detail).toLowerCase();
          bVal = getDetailTypeDisplayName(b.account_detail).toLowerCase();
          break;
        case 'owner': {
          const resolveOwner = (acc) => {
            if (!acc.owner_tag || acc.owner_tag === 'household') return 'both';
            return acc.owner_tag.toLowerCase();
          };
          aVal = resolveOwner(a);
          bVal = resolveOwner(b);
          break;
        }
        case 'balance':
        case 'savvyBalance':
          aVal = getAccountBalance(a);
          bVal = getAccountBalance(b);
          break;
        case 'bankBalance':
          aVal = a.bank_balance || 0;
          bVal = b.bank_balance || 0;
          break;
        default:
          aVal = a.account_number || 0;
          bVal = b.account_number || 0;
      }
      
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      // Secondary sort by name (alphabetical) when primary values are equal
      const aName = getAccountDisplayName(a).toLowerCase();
      const bName = getAccountDisplayName(b).toLowerCase();
      return aName.localeCompare(bName);
    });

    // Build ordered list with children under parents
    const result = [];
    sortedParents.forEach(parent => {
      result.push(parent);
      const children = childAccounts.filter(c => c.parent_bank_account_id === parent.id);
      children.sort((a, b) => getAccountDisplayName(a).localeCompare(getAccountDisplayName(b)));
      children.forEach(child => result.push({ ...child, isSubAccount: true }));
    });
    return result;
  })();

  // Group accounts: Type -> Institution -> Accounts
  const groupedByType = filteredAccounts.reduce((types, account) => {
    // Get account type (use entityType for non-bank accounts)
    const accountType = account.entityType === 'BankAccount' 
      ? (account.account_type || 'other') 
      : account.entityType;
    
    // Get institution name
    const institution = account.entityType === 'BankAccount'
      ? (account.institution && account.institution.trim() !== '' ? account.institution : 'Other')
      : null;
    
    if (!types[accountType]) {
      types[accountType] = { institutions: {}, order: account.bank_order ?? 999 };
    }
    
    const instKey = institution || '_none';
    if (!types[accountType].institutions[instKey]) {
      types[accountType].institutions[instKey] = [];
    }
    types[accountType].institutions[instKey].push(account);
    
    return types;
  }, {});

  // Define type order priority
  const typeOrder = ['checking', 'savings', 'CreditCard', 'investment', 'business', 'Asset', 'Liability', 'Equity', 'Income', 'Expense'];
  
  const sortedTypes = Object.entries(groupedByType).sort(([typeA], [typeB]) => {
    const orderA = typeOrder.indexOf(typeA);
    const orderB = typeOrder.indexOf(typeB);
    if (orderA === -1 && orderB === -1) return typeA.localeCompare(typeB);
    if (orderA === -1) return 1;
    if (orderB === -1) return -1;
    return orderA - orderB;
  });





  return (
    <>
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="mb-3">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Accounts</p>
          </div>

          {/* Filter: Two cards on desktop, dropdown on mobile */}
          <div className="flex items-center gap-2">
            {/* Desktop cards */}
            <div className="hidden md:flex items-center gap-2">
              <button
                onClick={() => handleFilterChange(accountTypeFilter === 'balance_sheet' ? 'all' : 'balance_sheet')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                  accountTypeFilter === 'balance_sheet'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <BarChart2 className="w-4 h-4" />
                Assets, Liabilities & Equity
              </button>
              <button
                onClick={() => handleFilterChange(accountTypeFilter === 'income_expense' ? 'all' : 'income_expense')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                  accountTypeFilter === 'income_expense'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                Income & Expenses
              </button>
              <button
                onClick={() => handleFilterChange('all')}
                className={`px-3 py-2 rounded-lg border text-sm font-medium transition-all ${
                  accountTypeFilter === 'all'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                All Accounts
              </button>
            </div>

            {/* Mobile dropdown */}
            <div className="md:hidden">
              <ClickThroughSelect
                value={accountTypeFilter}
                onValueChange={handleFilterChange}
                placeholder="Select account type"
                triggerClassName="h-9 w-48"
              >
                <ClickThroughSelectItem value="all">
                  All Accounts
                </ClickThroughSelectItem>
                <ClickThroughSelectItem value="balance_sheet">
                  Assets, Liabilities & Equity
                </ClickThroughSelectItem>
                <ClickThroughSelectItem value="income_expense">
                  Income & Expenses
                </ClickThroughSelectItem>
                {availableEntityTypes.map(entityType => (
                  <ClickThroughSelectItem key={entityType} value={entityType}>
                    {entityTypeLabels[entityType] || entityType}
                  </ClickThroughSelectItem>
                ))}
              </ClickThroughSelect>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setShowCreateJE(true)}
              title="Create Journal Entry"
            >
              <FileText className="w-4 h-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                >
                  <Settings className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem onClick={() => setShowInactive(!showInactive)}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${showInactive ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {showInactive && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Show inactive accounts
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowUnusedCategories(!showUnusedCategories)}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${showUnusedCategories ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {showUnusedCategories && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Show unused categories
                  </DropdownMenuItem>
                  <div className="h-px bg-slate-200 my-1" />
                  <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase">Columns</div>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, accountNumber: !v.accountNumber }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.accountNumber ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.accountNumber && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Account #
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, name: !v.name }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.name ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.name && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Account Name
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, type: !v.type }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.type ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.type && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Class
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, accountType: !v.accountType }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.accountType ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.accountType && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Type
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, detail: !v.detail }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.detail ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.detail && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Detail
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, owner: !v.owner }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.owner ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.owner && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Owner
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, savvyBalance: !v.savvyBalance }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.savvyBalance ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.savvyBalance && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Savvy Balance
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, bankBalance: !v.bankBalance }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.bankBalance ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.bankBalance && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Bank Balance
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, status: !v.status }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.status ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.status && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Status
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVisibleColumns(v => ({ ...v, actions: !v.actions }))}>
                    <div className={`w-4 h-4 mr-2 flex items-center justify-center rounded border ${visibleColumns.actions ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                      {visibleColumns.actions && <Check className="w-3 h-3 text-white" />}
                    </div>
                    Actions
                  </DropdownMenuItem>
                  <div className="h-px bg-slate-200 my-1" />
                  <DropdownMenuItem onClick={() => setWizardOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Other Account Types
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent className="p-0 border-t border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="text-center py-12">
              <RefreshCw className="w-8 h-8 text-slate-400 mx-auto mb-3 animate-spin" />
              <p className="text-slate-500">Loading accounts...</p>
            </div>
          ) : accounts.length === 0 ? (
            <div className="py-8 px-6">
              <div className="max-w-2xl mx-auto">
                <div className="text-center mb-6">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Add an account</h3>
                  <p className="text-sm text-slate-600">Import your transactions to get started</p>
                </div>

                <div className="bg-slate-50 rounded-lg border border-slate-200 p-6">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-4">Get Started</h3>
                  <div className="space-y-3">
                    <button
                      onClick={() => setWizardOpen(true)}
                      className="w-full p-4 bg-white border border-slate-200 rounded-lg hover:border-slate-300 hover:shadow-sm transition-all text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                          <Upload className="w-6 h-6 text-teal-600" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900">Add Account</div>
                          <div className="text-xs text-slate-500">Create an account and import transactions</div>
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => setAmazonImporterOpen(true)}
                      className="w-full p-4 bg-white border border-slate-200 rounded-lg hover:border-slate-300 hover:shadow-sm transition-all text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                          <Package className="w-6 h-6 text-orange-600" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900">Import Amazon Orders</div>
                          <div className="text-xs text-slate-500">Match orders to transactions</div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-auto max-h-[520px] relative">
              <table className="w-max min-w-full whitespace-nowrap">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="bg-slate-50 text-xs">
                  {visibleColumns.accountNumber && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('accountNumber')}
                    >
                      <div className="flex items-center">Account #{getSortIcon('accountNumber')}</div>
                    </th>
                  )}
                  {visibleColumns.name && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('name')}
                    >
                      <div className="flex items-center">Account Name{getSortIcon('name')}</div>
                    </th>
                  )}
                  {visibleColumns.type && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('type')}
                    >
                      <div className="flex items-center">Class{getSortIcon('type')}</div>
                    </th>
                  )}
                  {visibleColumns.accountType && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('accountType')}
                    >
                      <div className="flex items-center">Type{getSortIcon('accountType')}</div>
                    </th>
                  )}
                  {visibleColumns.detail && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('detail')}
                    >
                      <div className="flex items-center">Detail{getSortIcon('detail')}</div>
                    </th>
                  )}
                  {visibleColumns.owner && (
                    <th
                      className="font-semibold text-slate-700 text-left px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('owner')}
                    >
                      <div className="flex items-center">Owner{getSortIcon('owner')}</div>
                    </th>
                  )}
                  {visibleColumns.savvyBalance && (
                    <th
                      className="font-semibold text-slate-700 text-right px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('savvyBalance')}
                    >
                      <div className="flex items-center justify-end">Savvy Balance{getSortIcon('savvyBalance')}</div>
                    </th>
                  )}
                  {visibleColumns.bankBalance && (
                    <th
                      className="font-semibold text-slate-700 text-right px-4 py-3 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap"
                      onClick={() => handleSort('bankBalance')}
                    >
                      <div className="flex items-center justify-end">Bank Balance{getSortIcon('bankBalance')}</div>
                    </th>
                  )}
                  {visibleColumns.status && (
                    <th className="font-semibold text-slate-700 text-center px-4 py-3 whitespace-nowrap">Status</th>
                  )}
                  {visibleColumns.actions && (
                    <th className="font-semibold text-slate-700 text-center px-4 py-3 whitespace-nowrap">Actions</th>
                  )}
                </tr>
              </thead>
              {(() => {
                return (
                  <tbody>
                    {sortedFilteredAccounts.map((account) => (
                          <tr
                            key={account.id}
                            className="group hover:bg-blue-50/50 border-t border-slate-100 cursor-pointer transition-colors"
                            onClick={() => navigate(`/Banking/account/${account.id}?from=${encodeURIComponent(window.location.search)}`)}
                          >
                            {visibleColumns.accountNumber && (
                              <td className="px-4 py-0.5 whitespace-nowrap">
                                <span className="text-xs text-slate-600 font-mono">
                                  {account.account_number}
                                </span>
                              </td>
                            )}
                            {visibleColumns.name && (
                              <td className="px-4 py-0.5 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs text-slate-900 font-medium group-hover:text-blue-700">
                                    {getAccountDisplayName(account)}
                                  </span>
                                </div>
                              </td>
                            )}
                            {visibleColumns.type && (
                             <td className="px-4 py-0.5 whitespace-nowrap">
                               <span className="text-xs text-slate-600">
                                 {account.entityType}
                               </span>
                             </td>
                            )}
                            {visibleColumns.accountType && (
                             <td className="px-4 py-0.5 whitespace-nowrap">
                               <span className="text-xs text-slate-600">
                                 {getAccountTypeDisplayName(account.account_type)}
                               </span>
                             </td>
                            )}
                            {visibleColumns.detail && (
                             <td className="px-4 py-0.5 whitespace-nowrap">
                               <span className="text-xs text-slate-600">
                                 {getDetailTypeDisplayName(account.account_detail)}
                               </span>
                             </td>
                            )}
                            {visibleColumns.owner && (
                              <td className="px-4 py-0.5 whitespace-nowrap">
                                <span className="text-xs text-slate-600">
                                  {!account.owner_tag || account.owner_tag === 'household'
                                    ? 'Both'
                                    : account.owner_tag}
                                </span>
                              </td>
                            )}
                            {visibleColumns.savvyBalance && (
                              <td className="px-4 py-0.5 text-right whitespace-nowrap">
                                <span className="font-semibold text-slate-900 text-xs">
                                  {(() => {
                                    const balance = getAccountBalance(account);
                                    return balance < 0 ? `-$${Math.abs(balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                                  })()}
                                </span>
                              </td>
                            )}
                            {visibleColumns.bankBalance && (
                              <td className="px-4 py-0.5 text-right whitespace-nowrap">
                                {account.bank_balance != null ? (
                                  <span className="font-semibold text-slate-700 text-xs">
                                    {account.bank_balance < 0 ? `-$${Math.abs(account.bank_balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${account.bank_balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                            )}
                            {visibleColumns.status && (
                              <td className="px-4 py-0.5 text-center whitespace-nowrap">
                                <span className={`text-xs px-2 py-0.5 rounded-full ${account.is_active === false ? 'bg-slate-100 text-slate-500' : 'bg-green-100 text-green-700'}`}>
                                  {account.is_active === false ? 'Inactive' : 'Active'}
                                </span>
                              </td>
                            )}
                            {visibleColumns.actions && (() => {
                              const isSystemAccount = account.is_system_account || account.template_account_number === 3000 || account.template_account_number === 3200;
                              const isEditable = account.is_editable !== false && !isSystemAccount;

                              return (
                                <td className="px-4 py-0.5 text-center" onClick={(e) => e.stopPropagation()}>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="icon" className="h-7 w-7">
                                        <MoreVertical className="w-4 h-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem onClick={() => navigate(`/Banking/account/${account.id}?from=${encodeURIComponent(window.location.search)}`)}>
                                        <Eye className="w-4 h-4 mr-2" />
                                        View
                                      </DropdownMenuItem>
                                      {isEditable && (
                                        <DropdownMenuItem onClick={() => { setEditingAccount(account); setEditSheetOpen(true); }}>
                                          <Edit2 className="w-4 h-4 mr-2" />
                                          Edit
                                        </DropdownMenuItem>
                                      )}
                                      {!isSystemAccount && (
                                        <DropdownMenuItem onClick={() => toggleActiveMutation.mutate({ accountId: account.id, isActive: account.is_active === false })}>
                                          {account.is_active === false
                                            ? <><ToggleRight className="w-4 h-4 mr-2" />Mark Active</>
                                            : <><ToggleLeft className="w-4 h-4 mr-2" />Mark Inactive</>
                                          }
                                        </DropdownMenuItem>
                                      )}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </td>
                              );
                            })()}
                          </tr>
                        ))}
                  </tbody>
                );
              })()}
            </table>
            </div>
          )}
        </CardContent>
      </Card>



      {/* Edit Account Sheet */}
      <EditAccountSheet
        open={editSheetOpen}
        onOpenChange={(open) => {
          setEditSheetOpen(open);
          if (!open) setEditingAccount(null);
        }}
        account={editingAccount}
        onSuccess={handleSuccess}
      />

      {/* Account Creation Wizard */}
      <AccountCreationWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onAccountCreated={handleSuccess}
      />

      {/* Amazon Order Importer */}
      <AmazonOrderImporter
        open={amazonImporterOpen}
        onOpenChange={setAmazonImporterOpen}
        onImportComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
          queryClient.invalidateQueries({ queryKey: ['transactions'] });
        }}
      />

      {/* Create Journal Entry */}
      {showCreateJE && (
        <CreateJournalEntry onClose={() => setShowCreateJE(false)} />
      )}

    </>
  );
}
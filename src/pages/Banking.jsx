import React, { useState } from 'react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';
import TransactionsTab from '../components/banking/TransactionsTab';
import RulesTab from '../components/banking/RulesTab';
import CategoryBreakdownDonut from '../components/banking/CategoryBreakdownDonut';
import SpendingChartCard from '../components/banking/SpendingChartCard';
import AccountsTable from '../components/banking/AccountsTable';
import FilteredTransactionsTable from '../components/banking/FilteredTransactionsTable';
import PlaidLinkModal from '../components/banking/PlaidLinkModal';
import AccountCreationDialog from '../components/banking/AccountCreationDialog';
import useAllAccounts from '../components/hooks/useAllAccounts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { RefreshCw, BarChart3, ArrowLeftRight, Wallet, SlidersHorizontal, Repeat } from 'lucide-react';
import { toast } from 'sonner';

const BANKING_SECTIONS = [
  { value: 'spending', label: 'Spending', description: 'See where your money goes each month', icon: BarChart3 },
  { value: 'transactions', label: 'Transactions', description: 'Review, categorize, and post activity', icon: ArrowLeftRight },
  { value: 'accounts', label: 'Accounts', description: 'Manage balances, syncing, and connections', icon: Wallet },
  { value: 'rules', label: 'Rules', description: 'Automate categorization and matching', icon: SlidersHorizontal },
  { value: 'recurring', label: 'Recurring', description: 'Upcoming recurring payments', icon: Repeat },
];

export default function Banking() {
  const { activeProfile } = useProfile();
  const urlParams = new URLSearchParams(window.location.search);
  const [activeTab, setActiveTab] = useState(urlParams.get('tab') || null);
  const [selectedAccount, setSelectedAccount] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState('0');
  const [selectedPastMonth, setSelectedPastMonth] = useState('avg3');
  const queryClient = useQueryClient();

  const [plaidOpen, setPlaidOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPrefill, setWizardPrefill] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncAll = async () => {
    if (isSyncing) return;
    setIsSyncing(true);

    try {
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['activeAccounts', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['user-chart-of-accounts', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['chart-accounts', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['transactions', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['fullPendingTransactions', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['fullPostedTransactions', profileIdToUse] }),
        queryClient.refetchQueries({ queryKey: ['fullExcludedTransactions', profileIdToUse] }),
      ]);
      toast.success('All accounts are up to date');
    } catch (error) {
      toast.error('Could not sync all accounts');
    } finally {
      setIsSyncing(false);
    }
  };

  // State for filtered transactions table on spending tab
  const [spendingTableFilters, setSpendingTableFilters] = useState(null);

  // Check for date param from Dashboard chart click - use a ref to track initial URL params
  const initialUrlDate = React.useRef(urlParams.get('date'));
  const initialUrlAccount = React.useRef(urlParams.get('account'));
  const [transactionFilters, setTransactionFilters] = useState(
    initialUrlDate.current ? { date: initialUrlDate.current, account: initialUrlAccount.current || 'all' } : null
  );

  // Use a counter to force remount of TransactionsTab
  const [filterKey, setFilterKey] = React.useState(0);

  const handleChartPointClick = ({ date, account }) => {
    // Set filters for the spending table instead of navigating away
    setSpendingTableFilters({
      date,
      account,
      type: 'expense'
    });
  };

  React.useEffect(() => {
    const syncTabWithUrl = () => {
      const urlParams = new URLSearchParams(window.location.search);
      setActiveTab(urlParams.get('tab') || null);

      const dateParam = urlParams.get('date');
      const accountParam = urlParams.get('account');
      if (dateParam) {
        setTransactionFilters({ date: dateParam, account: accountParam || 'all' });
      }
    };

    window.addEventListener('popstate', syncTabWithUrl);

    return () => {
      window.removeEventListener('popstate', syncTabWithUrl);
    };
  }, []);

  React.useEffect(() => {
    const handleProfileSwitch = () => {
      queryClient.invalidateQueries();
    };

    window.addEventListener('profileSwitched', handleProfileSwitch);
    return () => window.removeEventListener('profileSwitched', handleProfileSwitch);
  }, [queryClient]);

  // Reset filtered transactions when month or account settings change
  React.useEffect(() => {
    setSpendingTableFilters(null);
  }, [selectedMonth, selectedAccount]);

  const profileIdToUse = activeProfile?.id;

  const { allAccounts, isLoading: accountsLoading } = useAllAccounts();

  const accounts = allAccounts.filter(acc =>
    (acc.class === 'asset' && ['checking_account', 'savings_account', 'Checking', 'Savings'].includes(acc.account_detail)) ||
    (acc.class === 'liability' && (acc.account_type === 'credit_card' || acc.account_type === 'Credit Card'))
  );

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', profileIdToUse],
    queryFn: async () => {
      if (!profileIdToUse) return [];
      const { data, error } = await firstsavvy
        .from('transactions')
        .select('*')
        .eq('profile_id', profileIdToUse)
        .order('date', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data || [];
    },
    enabled: !!profileIdToUse,
    staleTime: 30000,
    gcTime: 300000
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => firstsavvy.entities.Category.list('name'),
    staleTime: 30000,
    gcTime: 300000
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => firstsavvy.entities.Contact.list('name'),
    staleTime: 30000,
    gcTime: 300000
  });

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chartAccounts', profileIdToUse],
    queryFn: async () => {
      if (!profileIdToUse) return [];
      const accounts = await getUserChartOfAccounts(profileIdToUse);
      return accounts.filter(a => a.is_active);
    },
    enabled: !!profileIdToUse,
    staleTime: 30000
  });

  const totalBalance = accounts
    .filter((acc) => acc.is_active !== false)
    .reduce((sum, acc) => sum + (acc.current_balance || 0), 0);

  const selectSection = (tab) => {
    const newUrl = `${window.location.pathname}?tab=${tab}`;
    window.history.pushState({}, '', newUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6 overflow-x-hidden">
      <div className="flex items-center justify-between mb-4 min-w-0">
        <div className="min-w-0" />
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleSyncAll}
            disabled={isSyncing}
            aria-label="Sync all accounts"
            title="Sync all accounts"
            className="text-slate-500 transition-colors hover:text-slate-800 disabled:opacity-40"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setPlaidOpen(true)}
            className="inline-flex items-center justify-center h-8 rounded-lg bg-primary text-primary-foreground text-xs font-medium px-3 hover:bg-primary/90 transition-colors shrink-0"
          >
            <span className="hidden sm:inline">Link Account</span>
            <span className="sm:hidden">Link</span>
          </button>
        </div>
      </div>
      {!activeTab ? (
        <div className="max-w-3xl mx-auto py-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Banking</h1>
          <p className="text-sm text-slate-500 mb-6">Choose a section to get started</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BANKING_SECTIONS.map(({ value, label, description, icon: SectionIcon }) => (
              <button
                key={value}
                onClick={() => selectSection(value)}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <SectionIcon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{label}</span>
                  <span className="block text-xs text-slate-500">{description}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
      <Tabs value={activeTab} className="w-full">

        <TabsContent value="spending" className="space-y-4">
          {/* Chart and Categories Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SpendingChartCard
              transactions={transactions}
              accounts={accounts}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedAccount={selectedAccount}
              setSelectedAccount={setSelectedAccount}
              selectedPastMonth={selectedPastMonth}
              setSelectedPastMonth={setSelectedPastMonth}
              onPointClick={handleChartPointClick}
            />

            <CategoryBreakdownDonut
              transactions={transactions}
              selectedMonth={selectedMonth}
              selectedAccount={selectedAccount}
              accounts={accounts}
              onCategoryClick={(categoryId) => {
                if (categoryId) {
                  setSpendingTableFilters({
                    category: categoryId,
                    account: selectedAccount,
                    month: selectedMonth,
                    type: 'expense'
                  });
                }
              }}
            />
          </div>

          {/* Filtered Transactions Table */}
          <FilteredTransactionsTable
            transactions={transactions}
            accounts={accounts}
            categories={categories}
            contacts={contacts}
            chartAccounts={chartAccounts}
            filters={spendingTableFilters}
            profileId={profileIdToUse}
          />
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          <TransactionsTab
            key={`txn-${filterKey}`}
            onSyncAll={handleSyncAll}
            initialFilters={transactionFilters}
            onFiltersApplied={() => {
              // Clear URL params after filters are applied
              const newUrl = `${window.location.pathname}?tab=transactions`;
              window.history.replaceState({}, '', newUrl);
              setTransactionFilters(null);
            }}
          />
        </TabsContent>

        <TabsContent value="rules" className="space-y-4">
          <RulesTab />
        </TabsContent>

        <TabsContent value="recurring" className="space-y-4">
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-2 pt-4 px-4">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Recurring Payments</p>
            </CardHeader>
            <CardContent>
              <p className="text-slate-600">Recurring payments content coming soon</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="accounts" className="space-y-4">
          <AccountsTable wizardOpen={wizardOpen} setWizardOpen={setWizardOpen} />
        </TabsContent>
      </Tabs>
      )}

      <PlaidLinkModal
        open={plaidOpen}
        onOpenChange={setPlaidOpen}
        onAddNewAccount={(prefill) => {
          setPlaidOpen(false);
          setWizardPrefill(prefill);
          setWizardOpen(true);
        }}
      />

      <AccountCreationDialog
        open={wizardOpen}
        onOpenChange={(v) => {
          setWizardOpen(v);
          if (!v) setWizardPrefill(null);
        }}
        onAccountCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
          queryClient.invalidateQueries({ queryKey: ['transactions'] });
          queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
        }}
        prefillData={wizardPrefill}
      />
    </div>
  );
}
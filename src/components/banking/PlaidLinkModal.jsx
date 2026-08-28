import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Lock, ShieldCheck, ChevronLeft, Loader2, CheckCircle2, Building2, CreditCard, Wallet, Landmark, Sparkles, Plus } from 'lucide-react';
import { useProfile } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { getAccountTemplatesLibrary, activateTemplateAccount, getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { toast } from 'sonner';

const DEMO_INSTITUTIONS = [
  { name: 'Chase', color: '#117ACA', logo: 'C' },
  { name: 'Citi', color: '#003B70', logo: 'C' },
];

const DEMO_CREDENTIALS = {
  username: 'demo_user',
  password: 'demo_pass',
};

const DEMO_ACCOUNTS = {
  Chase: [
    { id: 'chase-checking', type: 'checking', label: 'Checking', last4: '1234', subtype: 'Checking', balance: 4250, icon: Wallet },
    { id: 'chase-savings', type: 'savings', label: 'Savings', last4: '5678', subtype: 'Savings', balance: 12800, icon: Landmark },
  ],
  Citi: [
    { id: 'citi-credit', type: 'credit_card', label: 'Credit Card', last4: '9012', subtype: 'Credit Card', balance: -1847, icon: CreditCard },
  ],
};

const SECTION_MAP = {
  'Checking': { section: 'asset', accountType: 'Bank Account' },
  'Savings': { section: 'asset', accountType: 'Bank Account' },
  'Credit Card': { section: 'liability', accountType: 'Credit Card' },
};

function InstitutionLogo({ institution, size = 'w-7 h-7', textSize = 'text-xs' }) {
  return (
    <div
      className={`${size} rounded-full flex items-center justify-center text-white font-bold ${textSize} shrink-0`}
      style={{ backgroundColor: institution.color }}
    >
      {institution.logo}
    </div>
  );
}

function AccountTypeIcon({ type }) {
  const iconMap = {
    checking: Wallet,
    savings: Landmark,
    credit_card: CreditCard,
  };
  const Icon = iconMap[type] || Building2;
  return <Icon className="w-5 h-5 text-slate-500" />;
}

function generateSampleTransactions(accountType, today) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysAgo = (n) => {
    const d = new Date(year, month, today.getDate() - n);
    return d.toISOString().split('T')[0];
  };

  if (accountType === 'checking') {
    return [
      { date: daysAgo(2), description: 'ACME CORP PAYROLL', amount: 3200, type: 'income' },
      { date: daysAgo(3), description: 'WHOLE FOODS MARKET', amount: 87.43, type: 'expense' },
      { date: daysAgo(4), description: 'SHELL GAS STATION', amount: 52.10, type: 'expense' },
      { date: daysAgo(5), description: 'NETFLIX SUBSCRIPTION', amount: 15.49, type: 'expense' },
      { date: daysAgo(6), description: 'STARBUCKS COFFEE', amount: 6.75, type: 'expense' },
      { date: daysAgo(7), description: 'TRANSFER TO SAVINGS', amount: 500, type: 'expense' },
      { date: daysAgo(8), description: 'CHIPOTLE MEXICAN GRILL', amount: 14.20, type: 'expense' },
      { date: daysAgo(10), description: 'ATM WITHDRAWAL', amount: 200, type: 'expense' },
      { date: daysAgo(12), description: 'AMAZON.COM PURCHASE', amount: 34.99, type: 'expense' },
      { date: daysAgo(14), description: 'VERIZON WIRELESS', amount: 85.00, type: 'expense' },
      { date: daysAgo(15), description: 'TRADER JOES', amount: 42.18, type: 'expense' },
      { date: daysAgo(17), description: 'ACME CORP PAYROLL', amount: 3200, type: 'income' },
      { date: daysAgo(19), description: 'COSTCO WHOLESALE', amount: 156.32, type: 'expense' },
      { date: daysAgo(21), description: 'UBER RIDE', amount: 18.40, type: 'expense' },
      { date: daysAgo(23), description: 'COMED ELECTRIC BILL', amount: 124.50, type: 'expense' },
      { date: daysAgo(25), description: 'CHEVRON GAS', amount: 48.75, type: 'expense' },
      { date: daysAgo(28), description: 'CITI CARD PAYMENT', amount: 850, type: 'expense' },
      { date: daysAgo(30), description: 'TARGET STORE', amount: 67.89, type: 'expense' },
      { date: daysAgo(33), description: 'DUNKIN DONUTS', amount: 4.25, type: 'expense' },
      { date: daysAgo(35), description: 'SPOTIFY PREMIUM', amount: 11.99, type: 'expense' },
    ];
  }

  if (accountType === 'savings') {
    return [
      { date: daysAgo(7), description: 'TRANSFER FROM CHECKING', amount: 500, type: 'income' },
      { date: daysAgo(14), description: 'INTEREST PAYMENT', amount: 12.83, type: 'income' },
      { date: daysAgo(21), description: 'TRANSFER FROM CHECKING', amount: 500, type: 'income' },
      { date: daysAgo(28), description: 'INTEREST PAYMENT', amount: 13.41, type: 'income' },
      { date: daysAgo(35), description: 'EMERGENCY WITHDRAWAL', amount: 200, type: 'expense' },
      { date: daysAgo(42), description: 'TRANSFER FROM CHECKING', amount: 500, type: 'income' },
    ];
  }

  if (accountType === 'credit_card') {
    return [
      { date: daysAgo(1), description: 'APPLE STORE PURCHASE', amount: 129.99, type: 'expense' },
      { date: daysAgo(3), description: 'DOORDASH DELIVERY', amount: 28.45, type: 'expense' },
      { date: daysAgo(5), description: 'HULU SUBSCRIPTION', amount: 17.99, type: 'expense' },
      { date: daysAgo(7), description: 'AMAZON PRIME', amount: 14.99, type: 'expense' },
      { date: daysAgo(9), description: 'OLIVE GARDEN', amount: 62.30, type: 'expense' },
      { date: daysAgo(11), description: 'BEST BUY', amount: 89.99, type: 'expense' },
      { date: daysAgo(13), description: 'UBER EATS', amount: 22.18, type: 'expense' },
      { date: daysAgo(15), description: 'NETFLIX', amount: 15.49, type: 'expense' },
      { date: daysAgo(17), description: 'MARRIOTT HOTEL', amount: 245.00, type: 'expense' },
      { date: daysAgo(20), description: 'COSTCO GAS', amount: 52.40, type: 'expense' },
      { date: daysAgo(23), description: 'PANERA BREAD', amount: 16.85, type: 'expense' },
      { date: daysAgo(26), description: 'ADOBE CREATIVE CLOUD', amount: 54.99, type: 'expense' },
      { date: daysAgo(28), description: 'PAYMENT FROM CHECKING', amount: 850, type: 'income' },
      { date: daysAgo(31), description: 'TARGET ONLINE', amount: 43.21, type: 'expense' },
    ];
  }

  return [];
}

export default function PlaidLinkModal({ open, onOpenChange, onAddNewAccount }) {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [step, setStep] = useState('search');
  const [selectedInstitution, setSelectedInstitution] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [checkedAccounts, setCheckedAccounts] = useState({});
  const [accountDestinations, setAccountDestinations] = useState({});
  const [createdAccounts, setCreatedAccounts] = useState({});
  const [isImporting, setIsImporting] = useState(false);

  const { data: existingAccounts = [] } = useQuery({
    queryKey: ['plaid-existing-accounts', activeProfile?.id],
    queryFn: async () => {
      if (!activeProfile?.id) return [];
      const accounts = await getUserChartOfAccounts(activeProfile.id, { isActive: true });
      return accounts.filter(a =>
        (a.class === 'asset' && ['checking_account', 'savings_account', 'Checking', 'Savings'].includes(a.account_detail)) ||
        (a.class === 'liability' && (a.account_type === 'credit_card' || a.account_type === 'Credit Card'))
      );
    },
    enabled: !!activeProfile?.id && open,
    staleTime: 30000,
  });

  const filteredInstitutions = useMemo(() => {
    if (!searchQuery.trim()) return DEMO_INSTITUTIONS;
    return DEMO_INSTITUTIONS.filter((inst) =>
      inst.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const resetState = useCallback(() => {
    setStep('search');
    setSelectedInstitution(null);
    setSearchQuery('');
    setUsername('');
    setPassword('');
    setCheckedAccounts({});
    setAccountDestinations({});
    setCreatedAccounts({});
    setIsImporting(false);
  }, []);

  useEffect(() => {
    if (!open) {
      const t = setTimeout(() => resetState(), 300);
      return () => clearTimeout(t);
    }
  }, [open, resetState]);

  const handleSelectInstitution = (institution) => {
    setSelectedInstitution(institution);
    setUsername(DEMO_CREDENTIALS.username);
    setPassword(DEMO_CREDENTIALS.password);
    setStep('credentials');
  };

  const handleSubmitCredentials = (e) => {
    e.preventDefault();
    setStep('connecting');
    setTimeout(() => {
      const accounts = DEMO_ACCOUNTS[selectedInstitution.name] || [];
      const initialChecked = {};
      accounts.forEach((acc) => { initialChecked[acc.id] = false; });
      setCheckedAccounts(initialChecked);
      setStep('accounts');
    }, 2200);
  };

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => resetState(), 300);
  };

  const handleToggleAccount = (accountId) => {
    setCheckedAccounts(prev => ({ ...prev, [accountId]: !prev[accountId] }));
    setAccountDestinations(prev => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
  };

  const handleDestinationChange = (accountId, value) => {
    setAccountDestinations(prev => ({ ...prev, [accountId]: value }));
  };

  const handleCreateAccount = async (demoAccount) => {
    if (!activeProfile?.id) {
      toast.error('No active profile found');
      return null;
    }

    const section = SECTION_MAP[demoAccount.subtype]?.section || 'asset';
    const accountType = SECTION_MAP[demoAccount.subtype]?.accountType || 'Bank Account';

    try {
      const { data: library } = await getAccountTemplatesLibrary('personal');
      const template = library.find(
        (r) => r.section === section && r.sub_type === demoAccount.subtype
      );

      if (!template) {
        throw new Error(`No template found for ${demoAccount.subtype}`);
      }

      const displayName = `${selectedInstitution.name} ${demoAccount.label}`;
      const today = new Date().toISOString().split('T')[0];

      const sampleTxns = generateSampleTransactions(demoAccount.type, new Date());
      const txnSum = sampleTxns.reduce((sum, t) =>
        sum + (t.type === 'expense' ? -Math.abs(t.amount) : Math.abs(t.amount)), 0);
      const openingBalance = demoAccount.balance - txnSum;

      const accountId = await activateTemplateAccount(activeProfile.id, template.account_number, {
        displayName,
        initialBalance: openingBalance,
        institutionName: selectedInstitution.name,
        accountNumberLast4: demoAccount.last4,
        openingBalanceDate: today,
      });

      if (!accountId) {
        throw new Error('Failed to create account');
      }

      const { error: bankBalError } = await firstsavvy
        .from('user_chart_of_accounts')
        .update({ bank_balance: demoAccount.balance })
        .eq('id', accountId);

      if (bankBalError) throw bankBalError;

      return accountId;
    } catch (error) {
      toast.error(`Failed to create ${demoAccount.label}: ${error.message}`);
      return null;
    }
  };

  const handleImportTransactions = async (accountId, accountType) => {
    const today = new Date();
    const transactions = generateSampleTransactions(accountType, today);

    if (transactions.length === 0) return 0;

    const transactionsWithAccount = transactions.map(txn => ({
      profile_id: activeProfile.id,
      user_id: user?.id,
      bank_account_id: accountId,
      date: txn.date,
      description: txn.description,
      original_description: txn.description,
      amount: txn.type === 'expense' ? -Math.abs(txn.amount) : Math.abs(txn.amount),
      type: txn.type,
      status: 'pending',
      source: 'api',
      include_in_reports: true,
    }));

    const { error } = await firstsavvy
      .from('transactions')
      .insert(transactionsWithAccount);

    if (error) throw error;
    return transactions.length;
  };

  const handleConnectAll = async () => {
    const accounts = DEMO_ACCOUNTS[selectedInstitution.name] || [];
    const accountsToCreate = accounts.filter(acc => checkedAccounts[acc.id]);

    if (accountsToCreate.length === 0) {
      toast.error('Please select at least one account to connect');
      return;
    }

    setIsImporting(true);
    let totalCreated = 0;
    let totalTransactions = 0;
    const newAccountIds = {};

    try {
      for (const demoAccount of accountsToCreate) {
        const accountId = await handleCreateAccount(demoAccount);
        if (accountId) {
          newAccountIds[demoAccount.id] = accountId;
          totalCreated++;
          const txnCount = await handleImportTransactions(accountId, demoAccount.type);
          totalTransactions += txnCount;
        }
      }

      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });

      setCreatedAccounts(newAccountIds);
      setStep('success');

      toast.success(`Demo complete: ${totalCreated} account${totalCreated !== 1 ? 's' : ''} created with ${totalTransactions} sample transactions`);
    } catch (error) {
      toast.error(`Import failed: ${error.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const accountsForInstitution = selectedInstitution ? (DEMO_ACCOUNTS[selectedInstitution.name] || []) : [];
  const anyChecked = accountsForInstitution.some(acc => checkedAccounts[acc.id]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent
        className="max-w-[420px] p-0 gap-0 overflow-hidden"
        hideCloseButton
      >
        <DialogTitle className="sr-only">Connect your bank account</DialogTitle>
        <DialogDescription className="sr-only">
          Search for your financial institution and enter your credentials to connect.
        </DialogDescription>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            {(step === 'credentials' || step === 'accounts') && (
              <button
                onClick={() => {
                  if (step === 'accounts') {
                    setStep('credentials');
                  } else {
                    setStep('search');
                  }
                }}
                className="p-1 -ml-1 rounded-md hover:bg-slate-100 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600" />
              </button>
            )}
            <span className="text-sm font-semibold text-slate-900">
              {step === 'search' && 'Link your account'}
              {step === 'credentials' && selectedInstitution?.name}
              {step === 'connecting' && 'Connecting...'}
              {step === 'accounts' && 'Select accounts'}
              {step === 'success' && 'Accounts connected'}
            </span>
            {step === 'search' && (
              <span className="ml-1 inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                <Sparkles className="w-2.5 h-2.5" />
                Demo
              </span>
            )}
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-md hover:bg-slate-100 transition-colors"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search Step */}
        {step === 'search' && (
          <div className="flex flex-col">
            <div className="px-5 pt-4 pb-3">
              <p className="text-xs text-slate-500 mb-3">
                Search for your bank or select from the list below.
              </p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-sm border-slate-200 rounded-lg"
                  autoFocus
                />
              </div>
            </div>

            <div className="px-5 pb-4 max-h-[340px] overflow-y-auto">
              {filteredInstitutions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <Building2 className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-xs text-slate-500">No results found</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {!searchQuery.trim() && (
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide px-2 pb-1.5 pt-1">
                      Demo Banks
                    </p>
                  )}
                  {filteredInstitutions.map((inst) => (
                    <button
                      key={inst.name}
                      onClick={() => handleSelectInstitution(inst)}
                      className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-50 transition-colors text-left"
                    >
                      <InstitutionLogo institution={inst} />
                      <span className="text-sm text-slate-800 font-medium truncate">
                        {inst.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Credentials Step */}
        {step === 'credentials' && selectedInstitution && (
          <form onSubmit={handleSubmitCredentials} className="flex flex-col">
            <div className="px-5 pt-4 pb-2 flex items-center gap-3">
              <InstitutionLogo institution={selectedInstitution} size="w-10 h-10" textSize="text-base" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{selectedInstitution.name}</p>
                <p className="text-xs text-slate-500">Enter your login credentials</p>
              </div>
            </div>

            <div className="px-5 pt-3 pb-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Username</label>
                <Input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-9 text-sm border-slate-200 rounded-lg"
                  placeholder="Enter your username"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 mb-1 block">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-9 text-sm border-slate-200 rounded-lg"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            <div className="px-5 pb-5">
              <Button
                type="submit"
                className="w-full h-9 text-sm font-medium"
                disabled={!username || !password}
              >
                Submit
              </Button>
            </div>
          </form>
        )}

        {/* Connecting Step */}
        {step === 'connecting' && (
          <div className="flex flex-col items-center justify-center py-16 px-5">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin mb-4" />
            <p className="text-sm text-slate-600 font-medium">Connecting to {selectedInstitution?.name}...</p>
            <p className="text-xs text-slate-400 mt-1">This may take a few seconds</p>
          </div>
        )}

        {/* Account Selection Step */}
        {step === 'accounts' && selectedInstitution && (
          <div className="flex flex-col">
            <div className="px-5 pt-4 pb-2">
              <p className="text-xs text-slate-500">
                Select the accounts you'd like to connect. Unchecked accounts will be skipped.
              </p>
            </div>

            <div className="px-5 pb-3 space-y-2">
              {accountsForInstitution.map((acc) => {
                const isChecked = !!checkedAccounts[acc.id];
                const isCreated = !!createdAccounts[acc.id];
                return (
                  <div
                    key={acc.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                      isChecked ? 'border-blue-200 bg-blue-50/50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => handleToggleAccount(acc.id)}
                      disabled={isCreated}
                    />
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <AccountTypeIcon type={acc.type} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {selectedInstitution.name} {acc.label}
                        </p>
                        <p className="text-xs text-slate-500">
                          ...{acc.last4} · ${Math.abs(acc.balance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                    {isCreated ? (
                      <span className="text-xs text-green-600 font-medium flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Created
                      </span>
                    ) : (
                      <Select
                        value={accountDestinations[acc.id] || ''}
                        onValueChange={(v) => {
                          handleDestinationChange(acc.id, v);
                          if (v === 'new' && onAddNewAccount) {
                            onAddNewAccount({
                              section: SECTION_MAP[acc.subtype]?.section || 'asset',
                              detailType: acc.subtype,
                              displayName: `${selectedInstitution.name} ${acc.label}`,
                              institutionName: selectedInstitution.name,
                              last4: acc.last4,
                              openingBalance: acc.balance,
                            });
                          }
                        }}
                        disabled={!isChecked}
                      >
                        <SelectTrigger className="h-8 w-[130px] text-xs shrink-0">
                          <SelectValue placeholder="Select..." />
                        </SelectTrigger>
                        <SelectContent>
                          {existingAccounts.length > 0 && (
                            <>
                              <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase">Existing Accounts</div>
                              {existingAccounts.map(ea => (
                                <SelectItem key={ea.id} value={ea.id}>
                                  {ea.display_name}
                                </SelectItem>
                              ))}
                              <div className="h-px bg-slate-200 my-1" />
                            </>
                          )}
                          <SelectItem value="new">
                            <span className="text-blue-600 font-medium flex items-center gap-1">
                              <Plus className="w-3 h-3" />
                              Add New Account
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="px-5 pb-5 pt-1">
              <Button
                onClick={handleConnectAll}
                className="w-full h-9 text-sm font-medium"
                disabled={!anyChecked || isImporting}
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  'Connect Accounts'
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Success Step */}
        {step === 'success' && (
          <div className="flex flex-col items-center justify-center py-12 px-5">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <p className="text-base font-semibold text-slate-900 mb-1">Successfully linked!</p>
            <p className="text-xs text-slate-500 text-center max-w-[280px] mb-6">
              Your {selectedInstitution?.name} account{accountsForInstitution.filter(a => checkedAccounts[a.id]).length !== 1 ? 's have' : ' has'} been connected. Sample transactions have been imported and are ready to review.
            </p>
            <Button
              onClick={handleClose}
              className="w-full max-w-[200px] h-9 text-sm font-medium"
            >
              Done
            </Button>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-center gap-1.5">
          <Lock className="w-3 h-3 text-slate-400" />
          <span className="text-[11px] text-slate-400">Secured by</span>
          <span className="text-[11px] font-semibold text-slate-500">Plaid</span>
          <ShieldCheck className="w-3 h-3 text-slate-400 ml-1" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

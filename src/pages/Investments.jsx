import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Plus, TrendingUp, Bitcoin, PiggyBank } from 'lucide-react';

const INVESTMENT_SECTIONS = [
  { value: 'stocks', label: 'Stocks', description: 'Brokerage and retirement accounts', icon: TrendingUp },
  { value: 'crypto', label: 'Crypto', description: 'Crypto wallets and holdings', icon: Bitcoin },
];
import PlaidLinkModal from '../components/banking/PlaidLinkModal';
import { formatCurrency } from '../components/utils/formatters';

export default function Investments() {
  const { activeProfile } = useProfile();
  const urlParams = new URLSearchParams(window.location.search);
  const [activeTab, setActiveTab] = useState(urlParams.get('tab') || null);
  const [plaidOpen, setPlaidOpen] = useState(false);
  const queryClient = useQueryClient();

  React.useEffect(() => {
    const syncTabWithUrl = () => {
      const urlParams = new URLSearchParams(window.location.search);
      setActiveTab(urlParams.get('tab') || null);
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

  const profileIdToUse = activeProfile?.id;

  const { data: chartAccounts = [], isLoading } = useQuery({
    queryKey: ['chartAccounts', profileIdToUse],
    queryFn: async () => {
      if (!profileIdToUse) return [];
      const accounts = await getUserChartOfAccounts(profileIdToUse);
      return accounts.filter(a => a.is_active && a.account_type === 'investments');
    },
    enabled: !!profileIdToUse,
    staleTime: 30000
  });

  const brokerageAccounts = chartAccounts.filter(acc => acc.account_detail === 'brokerage_account');
  const cryptoAccounts = chartAccounts.filter(acc => acc.account_detail === 'crypto_wallet');
  const retirementAccounts = chartAccounts.filter(acc =>
    ['account_401k', 'traditional_ira', 'roth_ira'].includes(acc.account_detail)
  );

  const openPlaid = () => {
    setPlaidOpen(true);
  };

  const selectSection = (tab) => {
    const newUrl = `${window.location.pathname}?tab=${tab}`;
    window.history.pushState({}, '', newUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      {!activeTab ? (
        <div className="max-w-3xl mx-auto py-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Investments</h1>
            <p className="text-sm text-slate-500 mt-1">Choose a section to get started</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {INVESTMENT_SECTIONS.map(({ value, label, description, icon: SectionIcon }) => (
              <button
                key={value}
                onClick={() => selectSection(value)}
                className="flex items-center gap-3 p-4 bg-white border border-slate-200 rounded-xl text-left transition-all hover:border-slate-300 hover:shadow-md"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  <SectionIcon className="w-5 h-5 text-slate-600" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{label}</p>
                  <p className="text-xs text-slate-500">{description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
      <Tabs value={activeTab} className="w-full">

        <TabsContent value="stocks" className="space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Stocks & Retirement Accounts</h3>
            <Button onClick={() => openPlaid()} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Link Account
            </Button>
          </div>

          {brokerageAccounts.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Brokerage Accounts</h4>
              {brokerageAccounts.map((account) => (
                <Card key={account.id} className="shadow-sm border-slate-200">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                          <TrendingUp className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{account.display_name || account.account_name}</p>
                          {account.institution_name && (
                            <p className="text-xs text-slate-500">{account.institution_name}</p>
                          )}
                          {account.account_number_last4 && (
                            <p className="text-xs text-slate-400">••••{account.account_number_last4}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-slate-900">{formatCurrency(account.current_balance || 0)}</p>
                        <p className="text-xs text-slate-500">Holdings coming soon</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {retirementAccounts.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Retirement Accounts</h4>
              {retirementAccounts.map((account) => (
                <Card key={account.id} className="shadow-sm border-slate-200">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                          <PiggyBank className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{account.display_name || account.account_name}</p>
                          <p className="text-xs text-slate-500">
                            {account.account_detail === 'account_401k' && '401(k)'}
                            {account.account_detail === 'traditional_ira' && 'Traditional IRA'}
                            {account.account_detail === 'roth_ira' && 'Roth IRA'}
                          </p>
                          {account.institution_name && (
                            <p className="text-xs text-slate-400">{account.institution_name}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-slate-900">{formatCurrency(account.current_balance || 0)}</p>
                        <p className="text-xs text-slate-500">Holdings coming soon</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {brokerageAccounts.length === 0 && retirementAccounts.length === 0 && (
            <Card className="shadow-sm border-slate-200">
              <CardContent className="p-8 text-center">
                <PiggyBank className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-600 mb-4">No stocks or retirement accounts yet</p>
                <Button onClick={() => openPlaid()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Link Account
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="crypto" className="space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Crypto Wallets</h3>
            <Button onClick={() => openPlaid()} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Link Wallet
            </Button>
          </div>

          {cryptoAccounts.length > 0 && (
            <div className="space-y-3">
              {cryptoAccounts.map((account) => (
                <Card key={account.id} className="shadow-sm border-slate-200">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                          <Bitcoin className="w-5 h-5 text-orange-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{account.display_name || account.account_name}</p>
                          {account.institution_name && (
                            <p className="text-xs text-slate-500">{account.institution_name}</p>
                          )}
                          {account.account_number_last4 && (
                            <p className="text-xs text-slate-400">••••{account.account_number_last4}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg text-slate-900">{formatCurrency(account.current_balance || 0)}</p>
                        <p className="text-xs text-slate-500">Holdings coming soon</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {cryptoAccounts.length === 0 && (
            <Card className="shadow-sm border-slate-200">
              <CardContent className="p-8 text-center">
                <Bitcoin className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-600 mb-4">No crypto wallets yet</p>
                <Button onClick={() => openPlaid()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Link Wallet
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

      </Tabs>
      )}

      <PlaidLinkModal
        open={plaidOpen}
        onOpenChange={setPlaidOpen}
      />
    </div>
  );
}

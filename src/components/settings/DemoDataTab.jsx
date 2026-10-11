import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, RefreshCw, Sparkles, Wallet, Landmark, CreditCard, CheckCircle2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { supabase } from '@/api/supabaseClient';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';

export default function DemoDataTab() {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [dataCleared, setDataCleared] = useState(false);

  const { data: accounts = [] } = useQuery({
    queryKey: ['demo-data-accounts', activeProfile?.id],
    queryFn: async () => {
      const all = await getUserChartOfAccounts(activeProfile.id);
      return all.filter(a =>
        a.is_active &&
        a.is_system_account !== true
      );
    },
    enabled: !!activeProfile?.id,
  });

  const { data: transactionCount = 0 } = useQuery({
    queryKey: ['demo-data-txn-count', activeProfile?.id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true })
        .eq('profile_id', activeProfile.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!activeProfile?.id,
  });

  const hasData = accounts.length > 0 || transactionCount > 0;

  // If there's nothing to clear, auto-mark as cleared so user can load directly
  const canLoad = dataCleared || !hasData;

  const loadSampleMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('setup_sample_data_with_palette', {
        p_profile_id: activeProfile.id,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries();
      const acctCount = data?.accounts_created ?? 3;
      const txnCount = data?.transactions_created ?? 31;
      const bucketCount = data?.savings_buckets_created ?? 0;
      const bucketMsg = bucketCount > 0 ? ` Plus ${bucketCount} Beyond Monthly savings buckets.` : '';
      toast.success(`Created ${acctCount} accounts with ${txnCount} transactions.${bucketMsg} Ready to categorize!`);
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to load sample data');
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('reset_demo_data_for_profile', {
        p_profile_id: activeProfile.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success('All accounts and transactions have been removed');
      setConfirmingReset(false);
      setDataCleared(true);
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to reset demo data');
    },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            Sample Data
          </CardTitle>
          <CardDescription>
            Load three sample bank accounts with realistic transactions so you can
            practice categorizing, transfer matching, and budgeting right away.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Step 1: Clear All Data */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold shrink-0 ${
                dataCleared || !hasData
                  ? 'bg-green-100 text-green-700'
                  : 'bg-red-100 text-red-700'
              }`}>
                {dataCleared || !hasData ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  '1'
                )}
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-slate-900">Clear All Data</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Permanently delete all accounts, transactions, budgets, and categorization
                  rules for this profile. This cannot be undone.
                </p>
              </div>
            </div>

            {/* Data summary */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5 ml-11">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Active accounts</span>
                <span className="text-xs font-semibold text-slate-900">{accounts.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Transactions</span>
                <span className="text-xs font-semibold text-slate-900">{transactionCount}</span>
              </div>
            </div>

            {dataCleared || !hasData ? (
              <div className="flex items-center gap-2 ml-11">
                <span className="text-xs font-medium text-green-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {dataCleared ? 'Data cleared' : 'No data to clear'}
                </span>
              </div>
            ) : !confirmingReset ? (
              <div className="ml-11">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setConfirmingReset(true)}
                  disabled={resetMutation.isPending}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All Data
                </Button>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 ml-11">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-900">Are you sure?</p>
                    <p className="text-xs text-red-700 mt-1">
                      This will permanently delete all {accounts.length} account{accounts.length !== 1 ? 's' : ''} and{' '}
                      {transactionCount} transaction{transactionCount !== 1 ? 's' : ''} for this profile.
                      This cannot be undone.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => resetMutation.mutate()}
                    disabled={resetMutation.isPending}
                  >
                    {resetMutation.isPending ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Clearing...
                      </>
                    ) : (
                      'Yes, delete everything'
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmingReset(false)}
                    disabled={resetMutation.isPending}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-slate-200" />

          {/* Step 2: Load Sample Data */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold shrink-0 ${
                canLoad
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-slate-100 text-slate-400'
              }`}>
                {canLoad ? '2' : <Lock className="w-3.5 h-3.5" />}
              </div>
              <div className="flex-1">
                <h3 className={`text-sm font-semibold ${canLoad ? 'text-slate-900' : 'text-slate-400'}`}>
                  Load Sample Data
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create three sample bank accounts with 31 practice transactions,
                  including transfers, a credit card payment, and Beyond Monthly
                  savings buckets so you can see how periodic expenses work.
                </p>
              </div>
            </div>

            {/* Account preview */}
            <div className="grid gap-2 ml-11">
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-blue-100">
                  <Wallet className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900">Chase Checking</p>
                  <p className="text-xs text-slate-500">Opening $5,184 &middot; 14 transactions</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-green-100">
                  <Landmark className="w-4 h-4 text-green-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900">Chase Savings</p>
                  <p className="text-xs text-slate-500">Opening $11,800 &middot; 5 transactions</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-100">
                  <CreditCard className="w-4 h-4 text-orange-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900">Citi Credit Card</p>
                  <p className="text-xs text-slate-500">Opening $2,697 &middot; 12 transactions</p>
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 ml-11">
              Includes bank transfers between checking and savings, plus a credit card payment
              so you can practice matching. Beyond Monthly savings is pre-configured with an
              Emergency Fund and 3 savings buckets. All balances reconcile perfectly.
            </div>

            <div className="ml-11">
              <Button
                className="gap-2"
                onClick={() => loadSampleMutation.mutate()}
                disabled={!canLoad || loadSampleMutation.isPending}
              >
                {loadSampleMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Load Sample Data
                  </>
                )}
              </Button>
              {!canLoad && (
                <p className="text-xs text-slate-400 mt-1.5">
                  Clear your data first before loading sample data.
                </p>
              )}
            </div>
          </div>

        </CardContent>
      </Card>
    </div>
  );
}

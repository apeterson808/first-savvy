import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, RefreshCw, Sparkles, Wallet, Landmark, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { supabase } from '@/api/supabaseClient';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';

export default function DemoDataTab() {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingLoad, setConfirmingLoad] = useState(false);

  const { data: accounts = [] } = useQuery({
    queryKey: ['demo-data-accounts', activeProfile?.id],
    queryFn: async () => {
      const all = await getUserChartOfAccounts(activeProfile.id);
      return all.filter(a =>
        a.is_active &&
        ['asset', 'liability'].includes(a.class) &&
        a.template_account_number !== 3000 &&
        a.template_account_number !== 3200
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
      toast.success(`Created ${acctCount} accounts with ${txnCount} transactions. Ready to categorize!`);
      setConfirmingLoad(false);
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
      toast.success('All demo accounts and transactions have been removed');
      setConfirmingReset(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to reset demo data');
    },
  });

  return (
    <div className="max-w-2xl space-y-6">
      {/* Load Sample Data Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            Sample Data
          </CardTitle>
          <CardDescription>
            Instantly create three sample accounts with realistic transactions so you can
            practice categorizing, transfer matching, and budgeting right away.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Account preview */}
          <div className="grid gap-2">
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
                <p className="text-xs text-slate-500">Opening -$2,697 &middot; 12 transactions</p>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500">
            Includes bank transfers between checking and savings, plus a credit card payment
            so you can practice matching. All balances reconcile perfectly.
          </div>

          {!confirmingLoad ? (
            <Button
              className="gap-2"
              onClick={() => setConfirmingLoad(true)}
              disabled={loadSampleMutation.isPending}
            >
              <Sparkles className="w-4 h-4" />
              Load Sample Data
            </Button>
          ) : (
            <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Load sample data?</p>
                  <p className="text-xs text-blue-700 mt-1">
                    This will delete all existing accounts and transactions for this profile
                    and replace them with fresh sample data. This cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => loadSampleMutation.mutate()}
                  disabled={loadSampleMutation.isPending}
                >
                  {loadSampleMutation.isPending ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    'Yes, load sample data'
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmingLoad(false)}
                  disabled={loadSampleMutation.isPending}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reset / Clear Card */}
      <Card>
        <CardHeader>
          <CardTitle>Clear All Data</CardTitle>
          <CardDescription>
            Remove all accounts and transactions from your profile so you can start
            from a completely clean slate.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Active accounts</span>
              <span className="text-sm font-semibold text-slate-900">{accounts.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Transactions</span>
              <span className="text-sm font-semibold text-slate-900">{transactionCount}</span>
            </div>
          </div>

          {!confirmingReset ? (
            <Button
              variant="outline"
              className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setConfirmingReset(true)}
              disabled={accounts.length === 0 && transactionCount === 0}
            >
              <Trash2 className="w-4 h-4" />
              Clear All Data
            </Button>
          ) : (
            <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4">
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
        </CardContent>
      </Card>
    </div>
  );
}

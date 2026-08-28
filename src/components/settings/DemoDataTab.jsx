import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { supabase } from '@/api/supabaseClient';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';

export default function DemoDataTab() {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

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

  const resetMutation = useMutation({
    mutationFn: async () => {
      const profileId = activeProfile.id;

      const accountIds = accounts.map(a => a.id);

      const { error: txnError } = await supabase
        .from('transactions')
        .delete()
        .eq('profile_id', profileId);

      if (txnError) throw txnError;

      const { error: jeLinesError } = await supabase
        .from('journal_entry_lines')
        .delete()
        .eq('profile_id', profileId);

      if (jeLinesError) throw jeLinesError;

      const { error: jeError } = await supabase
        .from('journal_entries')
        .delete()
        .eq('profile_id', profileId);

      if (jeError) throw jeError;

      if (accountIds.length > 0) {
        const { error: accError } = await supabase
          .from('user_chart_of_accounts')
          .delete()
          .in('id', accountIds);

        if (accError) throw accError;
      }

      const { error: eqError } = await supabase
        .from('user_chart_of_accounts')
        .delete()
        .eq('profile_id', profileId)
        .eq('class', 'equity')
        .eq('template_account_number', 3000);

      if (eqError) throw eqError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success('All demo accounts and transactions have been removed');
      setConfirming(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to reset demo data');
    },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Demo Data</CardTitle>
          <CardDescription>
            Remove all sample accounts and transactions from your profile so you can practice
            connecting accounts and importing data again from scratch.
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

          {!confirming ? (
            <Button
              variant="outline"
              className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setConfirming(true)}
              disabled={accounts.length === 0 && transactionCount === 0}
            >
              <Trash2 className="w-4 h-4" />
              Reset Demo Data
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
                      Resetting...
                    </>
                  ) : (
                    'Yes, delete everything'
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirming(false)}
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

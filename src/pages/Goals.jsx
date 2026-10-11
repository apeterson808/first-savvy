import React, { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { PiggyBank, Plus, Pencil, AlertCircle, X, MoreVertical, ChevronRight, Eye, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { useProfile } from '@/contexts/ProfileContext';
import { useBeyondMonthly } from '@/hooks/useBeyondMonthly';
import { beyondMonthlyAPI } from '@/api/beyondMonthly';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';
import AddBucketDialog from '@/components/budgeting/AddBucketDialog';
import DeleteBucketDialog from '@/components/budgeting/DeleteBucketDialog';
import BucketDetailDrawer from '@/components/budgeting/BucketDetailDrawer';
import MoveMoneyDialog from '@/components/budgeting/MoveMoneyDialog';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

const SAVINGS_DETAIL_TYPES = ['Savings', 'savings_account', 'money_market', 'certificate_of_deposit', 'High Yield Savings'];

export default function PlanningSaving() {
  const { activeProfile } = useProfile();
  const beyond = useBeyondMonthly();
  const [showAddBucket, setShowAddBucket] = useState(false);
  const [editBucket, setEditBucket] = useState(null);
  const [deleteBucket, setDeleteBucket] = useState(null);
  const [detailBucket, setDetailBucket] = useState(null);
  const [showSetup, setShowSetup] = useState(false);
  const [setupSavingsAccount, setSetupSavingsAccount] = useState('');
  const [setupEmergencyTarget, setSetupEmergencyTarget] = useState('10000');
  const [showEditTarget, setShowEditTarget] = useState(false);
  const [editTargetValue, setEditTargetValue] = useState('');
  const [surplusNudgeDismissed, setSurplusNudgeDismissed] = useState(false);
  const [showMoveMoney, setShowMoveMoney] = useState(false);
  const [moveSourceBucket, setMoveSourceBucket] = useState(null);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('is_active', true)
        .in('class', ['asset', 'liability']);
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['user-chart-accounts-expense', activeProfile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_chart_of_accounts')
        .select('*')
        .eq('profile_id', activeProfile.id)
        .eq('class', 'expense')
        .order('display_name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!activeProfile?.id,
  });

  const { data: bucketEntries = [], isLoading: isLoadingEntries } = useQuery({
    queryKey: ['bucket-entries', activeProfile?.id, detailBucket?.id],
    queryFn: () => beyondMonthlyAPI.listEntriesForBucket(activeProfile.id, detailBucket.id),
    enabled: !!activeProfile?.id && !!detailBucket?.id,
  });

  const savingsAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (a.class !== 'asset') return false;
      const detail = (a.account_detail || '').toLowerCase();
      return SAVINGS_DETAIL_TYPES.some((s) => s.toLowerCase() === detail) ||
        detail.includes('savings') ||
        detail.includes('high yield') ||
        detail.includes('money market');
    });
  }, [accounts]);

  const savingsAccountInfo = useMemo(() => {
    if (!beyond.savingsAccountId) return null;
    return accounts.find((a) => a.id === beyond.savingsAccountId) || null;
  }, [beyond.savingsAccountId, accounts]);

  useEffect(() => {
    if (beyond.isConfigured) {
      setEditTargetValue(String(beyond.emergencyTarget || ''));
    }
  }, [beyond.isConfigured, beyond.emergencyTarget]);

  const handleSetup = async () => {
    if (!setupSavingsAccount) {
      toast.error('Choose a savings account');
      return;
    }
    const target = parseFloat(setupEmergencyTarget) || 0;
    if (target <= 0) {
      toast.error('Enter an Emergency Fund target');
      return;
    }
    try {
      await beyond.setup({ savingsAccountId: setupSavingsAccount, emergencyTarget: target });
      toast.success('Savings activated');
      setShowSetup(false);
    } catch (err) {
      toast.error('Failed to set up savings');
    }
  };

  const handleEditTarget = async () => {
    const target = parseFloat(editTargetValue) || 0;
    if (target <= 0) {
      toast.error('Enter a valid target');
      return;
    }
    try {
      await beyond.updateEmergencyTarget({ target });
      toast.success('Emergency Fund target updated');
      setShowEditTarget(false);
    } catch (err) {
      toast.error('Failed to update target');
    }
  };

  const handleDeleteConfirm = async ({ moveTo, targetBucketId }) => {
    try {
      await beyond.deleteBucket({ bucketId: deleteBucket.id, moveTo, targetBucketId });
      toast.success('Bucket deleted');
      setDeleteBucket(null);
    } catch (err) {
      if (err.message?.includes('REPAY_BEFORE_DELETE')) {
        toast.error('Repay the borrowed amount before deleting this bucket');
      } else {
        toast.error('Failed to delete bucket');
      }
    }
  };

  const handleEditFromDrawer = (bucket) => {
    setDetailBucket(null);
    if (bucket) {
      setEditBucket(bucket);
      setShowAddBucket(true);
    }
  };

  const handleDeleteFromDrawer = (bucket) => {
    setDetailBucket(null);
    setDeleteBucket(bucket);
  };

  const handleMoveMoney = (bucket) => {
    setDetailBucket(null);
    setMoveSourceBucket(bucket);
    setShowMoveMoney(true);
  };

  const handleMoveFromEmergency = () => {
    setMoveSourceBucket(null);
    setShowMoveMoney(true);
    setSurplusNudgeDismissed(true);
  };

  const handleMoveConfirm = async ({ fromBucketId, toBucketId, amount }) => {
    try {
      const result = await beyond.move({ fromBucketId, toBucketId, amount });
      toast.success(`Moved ${fmt(amount)} from ${result?.from_name || 'source'} to ${result?.to_name || 'destination'}`);
    } catch (err) {
      if (err.message?.includes('INSUFFICIENT_BALANCE')) {
        toast.error('Not enough available balance in the source');
      } else {
        toast.error('Failed to move money');
      }
      throw err;
    }
  };

  if (beyond.isLoading) {
    return (
      <div className="p-3 mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-48"></div>
          <div className="h-32 bg-slate-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!beyond.isConfigured) {
    return (
      <div className="px-4 md:px-6 pt-2 pb-6">
        <h1 className="text-xl font-semibold text-slate-900 mb-4">Planning & Saving</h1>
        {savingsAccounts.length === 0 ? (
          <Card className="shadow-sm border-slate-200">
            <CardContent className="pt-12 pb-12 text-center">
              <div className="flex justify-center mb-4">
                <div className="p-5 bg-slate-100 rounded-full">
                  <PiggyBank className="w-10 h-10 text-slate-400" />
                </div>
              </div>
              <p className="text-sm text-slate-600 mb-2 max-w-sm mx-auto">
                Add a savings account in Banking to start planning beyond your monthly budget.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-sm border-slate-200 bg-white overflow-hidden">
            <CardContent className="px-4 pb-4 pt-4">
              {!showSetup ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <PiggyBank className="w-10 h-10 text-slate-300 mb-3" />
                  <p className="text-sm text-slate-500 mb-4 max-w-sm">
                    Set aside money for expenses that don't happen every month —
                    emergency fund, car repairs, annual insurance, and more.
                  </p>
                  <Button onClick={() => setShowSetup(true)} className="bg-emerald-600 hover:bg-emerald-700">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Choose your savings account
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 py-2 max-w-sm">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Savings account</Label>
                    <Select value={setupSavingsAccount} onValueChange={setSetupSavingsAccount}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue placeholder="Select a savings account" />
                      </SelectTrigger>
                      <SelectContent>
                        {savingsAccounts.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.display_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Emergency Fund target</Label>
                    <div className="flex items-center gap-1">
                      <span className="text-sm text-slate-500">$</span>
                      <Input
                        type="text"
                        value={setupEmergencyTarget}
                        onChange={(e) => setSetupEmergencyTarget(e.target.value.replace(/[^\d]/g, ''))}
                        className="h-9 text-sm tabular-nums"
                        placeholder="10000"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowSetup(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleSetup}>
                      Set Up
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  const emergencyDetail = beyond.emergency || {};
  const emergencyCore = parseFloat(emergencyDetail.core || 0);
  const emergencySurplus = parseFloat(emergencyDetail.surplus || 0);
  const emergencyLent = parseFloat(emergencyDetail.total_lent || 0);
  const emergencyAvailable = parseFloat(emergencyDetail.available || 0);
  const emergencyProgress = beyond.emergencyTarget > 0 ? Math.min((emergencyCore / beyond.emergencyTarget) * 100, 100) : 0;
  const emergencyStatus = emergencyCore >= beyond.emergencyTarget
    ? 'Fully funded'
    : emergencyCore < beyond.emergencyTarget * 0.5
    ? 'Refilling'
    : `Below target by ${fmt(beyond.emergencyTarget - emergencyCore)}`;

  const savingsBalance = parseFloat(savingsAccountInfo?.current_balance || 0);
  const accountLast4 = savingsAccountInfo?.account_detail || '';
  const accountName = savingsAccountInfo?.display_name || 'Savings';

  const totalSavedInBuckets = beyond.buckets.reduce((sum, b) => sum + parseFloat(b.cached_balance || 0), 0);

  const surplusThreshold = beyond.emergencyTarget * (beyond.surplusThresholdPct / 100);
  const showSurplusNudge = emergencySurplus > surplusThreshold && !surplusNudgeDismissed;

  const lentBuckets = beyond.buckets.filter((b) => parseFloat(b.cached_amount_lent || 0) > 0);

  const recurringBuckets = beyond.buckets.filter((b) => b.bucket_type === 'recurring');
  const ongoingBuckets = beyond.buckets.filter((b) => b.bucket_type === 'ongoing');

  return (
    <div className="px-4 md:px-6 pt-2 pb-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-slate-900">Planning & Saving</h1>
        <Button
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-700"
          onClick={() => { setEditBucket(null); setShowAddBucket(true); }}
        >
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Add Item
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-xl p-3 bg-slate-50 border border-slate-200"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Savings balance</p>
          <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(savingsBalance)}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {accountName}{accountLast4 ? ` ··${accountLast4.slice(-4)}` : ''}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="rounded-xl p-3 bg-emerald-50 border border-emerald-200"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 mb-1">Emergency available</p>
          <p className="text-xl font-bold tabular-nums text-emerald-700">{fmt(emergencyAvailable)}</p>
          <p className="text-[11px] text-emerald-600/70 mt-0.5">Core + surplus - lent</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="rounded-xl p-3 bg-slate-50 border border-slate-200"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Saved in buckets</p>
          <p className="text-xl font-bold tabular-nums text-slate-900">{fmt(totalSavedInBuckets)}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{beyond.buckets.length} {beyond.buckets.length === 1 ? 'bucket' : 'buckets'}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className={`rounded-xl p-3 border ${
            beyond.toReimburse > 0
              ? 'bg-amber-50 border-amber-200'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">To move to checking</p>
          <p className={`text-xl font-bold tabular-nums ${beyond.toReimburse > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {beyond.toReimburse > 0 ? fmt(beyond.toReimburse) : 'All caught up'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {beyond.toReimburse > 0 ? 'Move from savings' : 'Nothing to reimburse'}
          </p>
        </motion.div>
      </div>

      {/* Reimburse banner */}
      {beyond.toReimburse > 0 && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 mb-4">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <p className="text-sm text-amber-800">
            You've spent {fmt(beyond.toReimburse)} from your buckets. Move {fmt(beyond.toReimburse)} from savings to checking to reimburse yourself.
          </p>
        </div>
      )}

      {/* Surplus nudge */}
      {showSurplusNudge && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2.5 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <PiggyBank className="h-4 w-4 text-blue-600 shrink-0" />
            <p className="text-sm text-blue-800">
              You have {fmt(emergencySurplus)} extra in your Emergency Fund. Move some to a bucket?
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleMoveFromEmergency}>
              Move money
            </Button>
            <button onClick={() => setSurplusNudgeDismissed(true)} className="text-blue-400 hover:text-blue-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Emergency Fund card */}
      <Card className="shadow-sm border-emerald-200 bg-white overflow-hidden mb-4">
        <CardContent className="px-4 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100">
                <PiggyBank className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Emergency Fund</p>
                <p className="text-[10px] text-slate-500">{emergencyStatus}</p>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="h-7 w-7 p-0 flex items-center justify-center rounded hover:bg-slate-100 text-slate-400">
                  <MoreVertical className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setShowEditTarget(true)}>
                  <Pencil className="h-3.5 w-3.5 mr-2" />
                  Edit target
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-600 tabular-nums">{fmt(emergencyCore)} of {fmt(beyond.emergencyTarget)}</span>
              <span className="text-slate-400 tabular-nums">{Math.round(emergencyProgress)}%</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-emerald-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${emergencyProgress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="rounded-lg bg-emerald-50/50 p-2">
              <p className="text-slate-500 text-[10px]">Core</p>
              <p className="font-semibold text-slate-800 tabular-nums">{fmt(emergencyCore)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-slate-500 text-[10px]">Surplus</p>
              <p className="font-semibold text-slate-800 tabular-nums">{fmt(emergencySurplus)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="text-slate-500 text-[10px]">Lent to buckets</p>
              <p className={`font-semibold tabular-nums ${emergencyLent > 0 ? 'text-orange-600' : 'text-slate-800'}`}>
                {fmt(emergencyLent)}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50/50 p-2">
              <p className="text-slate-500 text-[10px]">Available</p>
              <p className="font-semibold text-emerald-700 tabular-nums">{fmt(emergencyAvailable)}</p>
            </div>
          </div>

          {lentBuckets.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-slate-100">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Lent to buckets</p>
              {lentBuckets.map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 truncate">{b.name}</span>
                  <span className="text-orange-600 font-medium tabular-nums shrink-0 ml-2">{fmt(parseFloat(b.cached_amount_lent || 0))}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bucket groups */}
      {recurringBuckets.length > 0 && (
        <div className="mb-4">
          <p className="text-sm font-semibold text-slate-700 mb-2">Recurring costs</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recurringBuckets.map((bucket) => (
              <BucketCard
                key={bucket.id}
                bucket={bucket}
                onClick={() => setDetailBucket(bucket)}
                onEdit={(b) => { setEditBucket(b); setShowAddBucket(true); }}
                onDelete={(b) => setDeleteBucket(b)}
                onMoveMoney={(b) => { setMoveSourceBucket(b); setShowMoveMoney(true); }}
                onViewHistory={(b) => setDetailBucket(b)}
              />
            ))}
          </div>
        </div>
      )}

      {ongoingBuckets.length > 0 && (
        <div className="mb-4">
          <p className="text-sm font-semibold text-slate-700 mb-2">Ongoing savings</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ongoingBuckets.map((bucket) => (
              <BucketCard
                key={bucket.id}
                bucket={bucket}
                onClick={() => setDetailBucket(bucket)}
                onEdit={(b) => { setEditBucket(b); setShowAddBucket(true); }}
                onDelete={(b) => setDeleteBucket(b)}
                onMoveMoney={(b) => { setMoveSourceBucket(b); setShowMoveMoney(true); }}
                onViewHistory={(b) => setDetailBucket(b)}
              />
            ))}
          </div>
        </div>
      )}

      {beyond.buckets.length === 0 && (
        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-8 pb-8 text-center">
            <PiggyBank className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500 mb-4">No savings items yet.</p>
            <Button onClick={() => { setEditBucket(null); setShowAddBucket(true); }} className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4 mr-1.5" />
              Add your first item
            </Button>
          </CardContent>
        </Card>
      )}

      <AddBucketDialog
        open={showAddBucket}
        onOpenChange={(open) => { setShowAddBucket(open); if (!open) setEditBucket(null); }}
        editBucket={editBucket}
        categories={categories}
        onSaved={() => { beyond.invalidate(); setEditBucket(null); }}
      />

      <DeleteBucketDialog
        bucket={deleteBucket}
        buckets={beyond.buckets}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteBucket(null)}
      />

      <BucketDetailDrawer
        bucket={detailBucket}
        entries={bucketEntries}
        isLoadingEntries={isLoadingEntries}
        onEdit={handleEditFromDrawer}
        onDelete={handleDeleteFromDrawer}
        onMoveMoney={handleMoveMoney}
      />

      <MoveMoneyDialog
        open={showMoveMoney}
        onOpenChange={setShowMoveMoney}
        sourceBucket={moveSourceBucket}
        buckets={beyond.buckets}
        emergencySurplus={emergencySurplus}
        onConfirm={handleMoveConfirm}
      />

      <Dialog open={showEditTarget} onOpenChange={setShowEditTarget}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit Emergency Fund target</DialogTitle>
            <DialogDescription>Set the amount you want saved for emergencies.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-1 py-2">
            <span className="text-sm text-slate-500">$</span>
            <Input
              type="text"
              value={editTargetValue}
              onChange={(e) => setEditTargetValue(e.target.value.replace(/[^\d]/g, ''))}
              className="tabular-nums"
              placeholder="10000"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditTarget(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleEditTarget}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BucketCard({ bucket, onClick, onEdit, onDelete, onMoveMoney, onViewHistory }) {
  const balance = parseFloat(bucket.cached_balance || 0);
  const amountLent = parseFloat(bucket.cached_amount_lent || 0);
  const monthlyAmount = parseFloat(bucket.monthly_amount || 0);
  const fullAmount = parseFloat(bucket.full_amount || 0);
  const isOngoing = bucket.bucket_type === 'ongoing';
  const isNegative = balance < 0;
  const isFull = !isOngoing && fullAmount > 0 && balance >= fullAmount;
  const targetAmount = parseFloat(bucket.target_amount || 0);
  const targetDate = bucket.target_date;
  const yearSetAside = parseFloat(bucket.year_set_aside || 0);
  const yearSpent = parseFloat(bucket.year_spent || 0);

  const progressPct = isOngoing
    ? targetAmount > 0
      ? Math.min((balance / targetAmount) * 100, 100)
      : monthlyAmount > 0 ? 100 : 0
    : fullAmount > 0
    ? Math.min((balance / fullAmount) * 100, 100)
    : 0;

  const cadenceLabel = !isOngoing && bucket.cadence_months
    ? bucket.cadence_months === 1 ? 'Monthly'
    : bucket.cadence_months === 3 ? 'Every 3 months'
    : bucket.cadence_months === 6 ? 'Every 6 months'
    : bucket.cadence_months === 12 ? 'Yearly'
    : `Every ${bucket.cadence_months} months`
    : isOngoing ? 'Ongoing' : '';

  const isDue = bucket.next_due_date && new Date(bucket.next_due_date) <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);

  return (
    <Card
      className="shadow-sm border-slate-200 bg-white cursor-pointer hover:border-slate-300 hover:shadow-md transition-all overflow-hidden"
      onClick={onClick}
    >
      <CardContent className="px-3 py-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-sm font-semibold truncate ${isNegative ? 'text-red-600' : 'text-slate-800'}`}>
              {bucket.name}
            </p>
            <p className="text-[10px] text-slate-400">{cadenceLabel}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isFull && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-emerald-100 text-emerald-700">Full</span>
            )}
            {isDue && !isFull && !isOngoing && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700">
                Due {format(new Date(bucket.next_due_date), 'MMM d')}
              </span>
            )}
            {amountLent > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-orange-100 text-orange-700">
                Borrowed {fmt(amountLent)}
              </span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="h-5 w-5 p-0 flex items-center justify-center rounded hover:bg-slate-200 text-slate-400"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="h-3 w-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onViewHistory(bucket); }}>
                  <Eye className="h-3.5 w-3.5 mr-2" />
                  View history
                </DropdownMenuItem>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onMoveMoney(bucket); }}>
                  <ArrowRight className="h-3.5 w-3.5 mr-2" />
                  Move money
                </DropdownMenuItem>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onEdit(bucket); }}>
                  <Pencil className="h-3.5 w-3.5 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDelete(bucket); }} className="text-red-600">
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {isNegative && (
          <p className="text-[10px] text-orange-600">
            Borrowed {fmt(amountLent)} from Emergency
          </p>
        )}

        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${isNegative ? 'bg-red-400' : 'bg-emerald-400'}`}
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span className="tabular-nums">{fmt(monthlyAmount)}/mo</span>
          <span className="tabular-nums text-slate-400">
            {isOngoing && targetAmount > 0
              ? `${fmt(balance)} of ${fmt(targetAmount)}`
              : !isOngoing
              ? `${fmt(balance)} of ${fmt(fullAmount)}`
              : `${fmt(balance)}`}
          </span>
        </div>

        {isOngoing && targetAmount > 0 && targetDate && (
          <p className="text-[10px] text-slate-400">
            Goal: {fmt(targetAmount)} by {format(new Date(targetDate), 'MMM yyyy')}
          </p>
        )}

        {(yearSetAside > 0 || yearSpent > 0) && (
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-50">
            <span className="tabular-nums">This year: +{fmt(yearSetAside)} in</span>
            <span className="tabular-nums">-{fmt(yearSpent)} out</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

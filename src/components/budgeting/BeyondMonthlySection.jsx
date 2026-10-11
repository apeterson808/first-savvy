import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Plus, ChevronDown, ChevronRight, MoreVertical, Pencil, Trash2, PiggyBank, AlertCircle } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { useBeyondMonthly } from '@/hooks/useBeyondMonthly';
import { useProfile } from '@/contexts/ProfileContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';
import AddBucketDialog from './AddBucketDialog';
import DeleteBucketDialog from './DeleteBucketDialog';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

function fmtSigned(amount) {
  const isNeg = amount < 0;
  return `${isNeg ? '-' : ''}${fmt(amount)}`;
}

const SAVINGS_DETAIL_TYPES = ['Savings', 'savings_account', 'money_market', 'certificate_of_deposit', 'High Yield Savings'];

export default function BeyondMonthlySection({ accounts = [], categories = [] }) {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const beyond = useBeyondMonthly();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAddBucket, setShowAddBucket] = useState(false);
  const [editBucket, setEditBucket] = useState(null);
  const [deleteBucket, setDeleteBucket] = useState(null);
  const [showSetup, setShowSetup] = useState(false);
  const [setupSavingsAccount, setSetupSavingsAccount] = useState('');
  const [setupEmergencyTarget, setSetupEmergencyTarget] = useState('10000');

  const savingsAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (a.class !== 'asset') return false;
      const detail = (a.account_detail || '').toLowerCase();
      const type = (a.account_type || '').toLowerCase();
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

  const accountLast4 = savingsAccountInfo?.account_detail || '';
  const accountName = savingsAccountInfo?.display_name || 'Savings';

  const transferInfo = beyond.transferStatus;
  const transferStatusText = useMemo(() => {
    if (!transferInfo || !transferInfo.configured) return '';
    if (transferInfo.status === 'complete') {
      return transferInfo.last_transfer_date
        ? `Transferred ${format(new Date(transferInfo.last_transfer_date), 'MMM d')}`
        : 'Transferred';
    }
    if (transferInfo.status === 'partial') {
      return `Transferred ${fmt(transferInfo.total_deposited)} of ${fmt(transferInfo.monthly_setaside)}`;
    }
    return 'Not yet';
  }, [transferInfo]);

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
      toast.success('Beyond Monthly savings activated');
      setShowSetup(false);
    } catch (err) {
      toast.error('Failed to set up savings');
    }
  };

  const handleBucketClick = (bucket) => {
    if (bucket.bucket_type === 'emergency' || bucket.name === 'Emergency Fund') {
      navigate('/Goals');
    } else if (bucket.linked_expense_account_id) {
      navigate(`/Budgeting/category/${bucket.linked_expense_account_id}`);
    }
  };

  const handleEditBucket = (bucket) => {
    setEditBucket(bucket);
    setShowAddBucket(true);
  };

  const handleDeleteBucket = (bucket) => {
    setDeleteBucket(bucket);
  };

  const handleDeleteConfirm = async ({ moveTo, targetBucketId }) => {
    try {
      await beyond.deleteBucket({
        bucketId: deleteBucket.id,
        moveTo,
        targetBucketId,
      });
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

  if (beyond.isLoading) {
    return null;
  }

  // Not configured -- show empty state
  if (!beyond.isConfigured) {
    if (savingsAccounts.length === 0) return null;
    return (
      <>
        <Card className="shadow-sm border-slate-200 bg-white overflow-hidden">
          <CardHeader className="py-0 px-4 cursor-pointer select-none hover:bg-slate-50/50 transition-colors">
            <div className="flex items-center justify-between py-3">
              <div className="flex items-center gap-2 min-w-0">
                <PiggyBank className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="text-sm font-semibold text-slate-700">Beyond Monthly</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {!showSetup ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <PiggyBank className="w-7 h-7 text-slate-300 mb-2" />
                <p className="text-sm text-slate-500 mb-3">Set aside money for expenses that don't happen every month.</p>
                <Button size="sm" variant="outline" onClick={() => setShowSetup(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Choose your savings account
                </Button>
              </div>
            ) : (
              <div className="space-y-3 py-2">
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
        <AddBucketDialog
          open={showAddBucket}
          onOpenChange={setShowAddBucket}
          editBucket={editBucket}
          categories={categories}
          onSaved={() => {
            beyond.invalidate();
            setEditBucket(null);
          }}
        />
      </>
    );
  }

  // Configured -- show the full section
  const emergencyDetail = beyond.emergency || {};
  const emergencyCore = parseFloat(emergencyDetail.core || 0);
  const emergencySurplus = parseFloat(emergencyDetail.surplus || 0);
  const emergencyLent = parseFloat(emergencyDetail.total_lent || 0);
  const emergencyAvailable = parseFloat(emergencyDetail.available || 0);
  const emergencyProgress = beyond.emergencyTarget > 0 ? Math.min((emergencyCore / beyond.emergencyTarget) * 100, 100) : 0;

  const sortedBuckets = [...beyond.buckets].sort((a, b) => {
    const aName = (a.name || '').toLowerCase();
    const bName = (b.name || '').toLowerCase();
    if (aName === 'emergency fund') return -1;
    if (bName === 'emergency fund') return 1;
    return (a.sort_order || 0) - (b.sort_order || 0);
  });

  return (
    <>
      <Card className="shadow-sm border-slate-200 bg-white overflow-hidden">
        <CardHeader className="py-0 px-4 cursor-pointer select-none hover:bg-slate-50/50 transition-colors">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2 min-w-0" onClick={() => setIsCollapsed(!isCollapsed)}>
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
              )}
              <PiggyBank className="h-4 w-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-sm font-semibold text-slate-700">
                  Beyond Monthly
                  <span className="text-slate-400 font-normal ml-1.5 hidden sm:inline">
                    {accountName}
                    {accountLast4 ? ` \u00b7\u00b7${accountLast4.slice(-4)}` : ''}
                  </span>
                </span>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="h-7 w-7 p-0 flex items-center justify-center rounded hover:bg-slate-200 text-slate-400"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={() => { setEditBucket(null); setShowAddBucket(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-2" />
                  Add Savings Item
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        {!isCollapsed && (
          <CardContent className="px-4 pb-4 space-y-3">
            {/* Header info lines */}
            <div className="space-y-1 border-b border-slate-100 pb-2 mb-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Set aside this month</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 tabular-nums">{fmt(beyond.monthlySetaside)}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                    transferInfo?.status === 'complete' ? 'bg-emerald-100 text-emerald-700' :
                    transferInfo?.status === 'partial' ? 'bg-amber-100 text-amber-700' :
                    'bg-slate-100 text-slate-500'
                  }`}>
                    {transferStatusText}
                  </span>
                </div>
              </div>
              {beyond.toReimburse > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    To move to checking
                  </span>
                  <span className="font-semibold text-amber-600 tabular-nums">{fmt(beyond.toReimburse)}</span>
                </div>
              )}
              <p className="text-[10px] text-slate-400 hidden sm:block">Money spent from your buckets that's still in savings.</p>
            </div>

            {/* Emergency Fund row */}
            <div
              className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 cursor-pointer hover:bg-emerald-50 transition-colors"
              onClick={() => navigate('/Goals')}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700">Emergency Fund</span>
                <span className="text-[10px] text-slate-500 tabular-nums">
                  {fmt(emergencyCore)} of {fmt(beyond.emergencyTarget)}
                </span>
              </div>
              <div className="h-2 bg-white rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-emerald-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${emergencyProgress}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-[10px] text-slate-500">
                <span>Core: <span className="font-medium text-slate-700 tabular-nums">{fmt(emergencyCore)}</span></span>
                <span>Surplus: <span className="font-medium text-slate-700 tabular-nums">{fmt(emergencySurplus)}</span></span>
                {emergencyLent > 0 && (
                  <span>Lent: <span className="font-medium text-orange-600 tabular-nums">{fmt(emergencyLent)}</span></span>
                )}
                <span>Available: <span className="font-medium text-emerald-700 tabular-nums">{fmt(emergencyAvailable)}</span></span>
              </div>
            </div>

            {/* Bucket rows */}
            {sortedBuckets.map((bucket) => {
              const balance = parseFloat(bucket.cached_balance || 0);
              const amountLent = parseFloat(bucket.cached_amount_lent || 0);
              const monthlyAmount = parseFloat(bucket.monthly_amount || 0);
              const fullAmount = parseFloat(bucket.full_amount || 0);
              const isOngoing = bucket.bucket_type === 'ongoing' || bucket.cadence_months === null;
              const isNegative = balance < 0;
              const isFull = !isOngoing && fullAmount > 0 && balance >= fullAmount;
              const cadenceLabel = isOngoing
                ? 'No limit'
                : bucket.cadence_months === 1
                ? 'Monthly'
                : bucket.cadence_months === 3
                ? 'Every 3 months'
                : bucket.cadence_months === 6
                ? 'Every 6 months'
                : bucket.cadence_months === 12
                ? 'Yearly'
                : bucket.cadence_months
                ? `Every ${bucket.cadence_months} months`
                : 'No limit';

              const isDue = bucket.next_due_date && new Date(bucket.next_due_date) <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
              const dueLabel = bucket.next_due_date ? `Due ${format(new Date(bucket.next_due_date), 'MMM d')}` : '';

              const progressPct = isOngoing
                ? monthlyAmount > 0 ? 100 : 0
                : fullAmount > 0 ? Math.min((balance / fullAmount) * 100, 100) : 0;

              return (
                <div
                  key={bucket.id}
                  className="group relative rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer hover:border-slate-300 hover:shadow-sm transition-all"
                  onClick={() => handleBucketClick(bucket)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-semibold ${isNegative ? 'text-red-600' : 'text-slate-700'}`}>
                      {bucket.name}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-500`}>
                        {cadenceLabel}
                      </span>
                      {!isOngoing && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                          isFull ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {isFull ? 'Full' : `Saved ${fmt(balance)} of ${fmt(fullAmount)}`}
                        </span>
                      )}
                      {isDue && !isFull && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700">
                          {dueLabel}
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
                            className="h-5 w-5 p-0 flex items-center justify-center rounded hover:bg-slate-200 text-slate-400 opacity-0 group-hover:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreVertical className="h-3 w-3" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onClick={() => handleEditBucket(bucket)}>
                            <Pencil className="h-3 w-3 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDeleteBucket(bucket)}>
                            <Trash2 className="h-3 w-3 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  {/* Progress bar -- shows this month's set-aside progress */}
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${isNegative ? 'bg-red-400' : 'bg-emerald-400'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {fmt(monthlyAmount)}/mo
                    </span>
                    <span className={`text-[10px] font-medium tabular-nums ${isNegative ? 'text-red-600' : 'text-slate-600'}`}>
                      {isNegative ? '-' : ''}{fmt(balance)}
                    </span>
                  </div>
                </div>
              );
            })}

            {sortedBuckets.length === 0 && (
              <div className="flex flex-col items-center justify-center py-4 text-center">
                <p className="text-xs text-slate-400 mb-2">No savings items yet.</p>
                <Button size="sm" variant="outline" onClick={() => { setEditBucket(null); setShowAddBucket(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Add your first item
                </Button>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <AddBucketDialog
        open={showAddBucket}
        onOpenChange={(open) => { setShowAddBucket(open); if (!open) setEditBucket(null); }}
        editBucket={editBucket}
        categories={categories}
        onSaved={() => {
          beyond.invalidate();
          setEditBucket(null);
        }}
      />

      <DeleteBucketDialog
        bucket={deleteBucket}
        buckets={beyond.buckets}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteBucket(null)}
      />
    </>
  );
}

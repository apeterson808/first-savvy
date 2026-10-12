import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Plus, ChevronDown, ChevronRight, MoreVertical, Pencil, Trash2, PiggyBank, AlertCircle, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion } from 'framer-motion';
import * as Icons from 'lucide-react';
import { format, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import { useBeyondMonthly } from '@/hooks/useBeyondMonthly';
import { useProfile } from '@/contexts/ProfileContext';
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

function adjustColorOpacity(hex, opacity = 0.5) {
  const num = parseInt((hex || '#10b981').replace('#', ''), 16);
  const r = num >> 16;
  const g = (num >> 8) & 0x00ff;
  const b = num & 0x0000ff;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

const SAVINGS_DETAIL_TYPES = ['Savings', 'savings_account', 'money_market', 'certificate_of_deposit', 'High Yield Savings'];

function SavingsPill({ bucket, category, isSelected, onSelect }) {
  const balance = parseFloat(bucket.cached_balance || 0);
  const monthlyAmount = parseFloat(bucket.monthly_amount || 0);
  const fullAmount = parseFloat(bucket.full_amount || 0);
  const isOngoing = bucket.bucket_type === 'ongoing' || bucket.cadence_months === null;
  const isNegative = balance < 0;

  const IconComponent = category?.icon && Icons[category.icon] ? Icons[category.icon] : Icons.PiggyBank;
  const iconColor = category?.color || '#10b981';

  const progressPct = isOngoing
    ? monthlyAmount > 0 ? 100 : 0
    : fullAmount > 0 ? Math.min((balance / fullAmount) * 100, 100) : 0;

  const now = new Date();
  const monthStartDate = startOfMonth(now);
  const monthEndDate = endOfMonth(now);
  const totalDaysInMonth = differenceInDays(monthEndDate, monthStartDate) + 1;
  const daysPassed = differenceInDays(now, monthStartDate) + 1;
  const monthProgressPercentage = (daysPassed / totalDaysInMonth) * 100;

  let progressColor;
  if (isNegative) {
    progressColor = 'rgba(254, 202, 202, 0.85)';
  } else if (progressPct >= 100) {
    progressColor = 'rgba(220, 252, 231, 0.85)';
  } else if (progressPct >= 75) {
    progressColor = 'rgba(254, 243, 199, 0.85)';
  } else {
    progressColor = adjustColorOpacity(iconColor, 0.25);
  }

  const pillBorderClass = isSelected
    ? 'border-2 border-blue-400 ring-1 ring-blue-200'
    : 'border-slate-200';

  return (
    <div
      className={`relative h-7 rounded-lg overflow-hidden shadow-sm border ${pillBorderClass} cursor-pointer hover:shadow-md transition-all duration-200`}
      style={{ backgroundColor: '#f8fafc' }}
      onClick={() => onSelect(bucket)}
    >
      <div
        className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
        style={{ width: `${progressPct}%`, backgroundColor: progressColor }}
      />
      <div
        className="absolute top-0 h-full w-0.5 bg-slate-400 z-20 opacity-60"
        style={{ left: `${monthProgressPercentage}%` }}
        title={`${daysPassed} of ${totalDaysInMonth} days through the month`}
      />
      <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <IconComponent className="w-3.5 h-3.5 flex-shrink-0" style={{ color: iconColor }} />
          <span className={`font-semibold text-sm truncate ${isNegative ? 'text-red-600' : 'text-slate-900'}`}>
            {bucket.name}
          </span>
          <span className="text-xs text-slate-400 font-normal flex-shrink-0">
            {progressPct.toFixed(0)}%
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium flex-shrink-0 ml-3">
          <span className="text-slate-900 tabular-nums">{fmt(balance)}</span>
          <span className="text-slate-400">/</span>
          <span className="text-slate-600 tabular-nums">{fmt(monthlyAmount)}/mo</span>
        </div>
      </div>
    </div>
  );
}

function EmergencyPill({ emergency, target, isSelected, onSelect }) {
  const core = parseFloat(emergency?.core || 0);
  const progressPct = target > 0 ? Math.min((core / target) * 100, 100) : 0;

  const now = new Date();
  const monthStartDate = startOfMonth(now);
  const monthEndDate = endOfMonth(now);
  const totalDaysInMonth = differenceInDays(monthEndDate, monthStartDate) + 1;
  const daysPassed = differenceInDays(now, monthStartDate) + 1;
  const monthProgressPercentage = (daysPassed / totalDaysInMonth) * 100;

  let progressColor;
  if (progressPct >= 100) {
    progressColor = 'rgba(220, 252, 231, 0.85)';
  } else if (progressPct >= 75) {
    progressColor = 'rgba(254, 243, 199, 0.85)';
  } else {
    progressColor = 'rgba(220, 252, 231, 0.6)';
  }

  const pillBorderClass = isSelected
    ? 'border-2 border-blue-400 ring-1 ring-blue-200'
    : 'border-emerald-200';

  return (
    <div
      className={`relative h-7 rounded-lg overflow-hidden shadow-sm border ${pillBorderClass} cursor-pointer hover:shadow-md transition-all duration-200`}
      style={{ backgroundColor: '#f0fdf4' }}
      onClick={onSelect}
    >
      <div
        className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
        style={{ width: `${progressPct}%`, backgroundColor: progressColor }}
      />
      <div
        className="absolute top-0 h-full w-0.5 bg-slate-400 z-20 opacity-60"
        style={{ left: `${monthProgressPercentage}%` }}
      />
      <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <PiggyBank className="w-3.5 h-3.5 flex-shrink-0 text-emerald-600" />
          <span className="font-semibold text-sm truncate text-slate-900">Emergency Fund</span>
          <span className="text-xs text-slate-400 font-normal flex-shrink-0">{progressPct.toFixed(0)}%</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium flex-shrink-0 ml-3">
          <span className="text-slate-900 tabular-nums">{fmt(core)}</span>
          <span className="text-slate-400">/</span>
          <span className="text-slate-600 tabular-nums">{fmt(target)}</span>
        </div>
      </div>
    </div>
  );
}

export default function BeyondMonthlySection({
  accounts = [],
  categories = [],
  transactions = [],
  selectedBucketId = null,
  onSelectBucket = null,
  onViewFullDetails = null,
}) {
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

  const handleSelectBucket = (bucket) => {
    if (onSelectBucket) {
      onSelectBucket(bucket.id === selectedBucketId ? null : bucket.id);
    } else if (bucket.bucket_type === 'emergency' || bucket.name === 'Emergency Fund') {
      navigate('/Goals');
    } else if (bucket.linked_expense_account_id) {
      navigate(`/Budgeting/category/${bucket.linked_expense_account_id}`);
    }
  };

  const handleSelectEmergency = () => {
    if (onSelectBucket) {
      onSelectBucket(selectedBucketId === '__emergency__' ? null : '__emergency__');
    } else {
      navigate('/Goals');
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
          savingsAccounts={savingsAccounts}
          onCreateCategory={(name) => {
            navigate('/Budgeting', { state: { createCategory: name } });
          }}
          onSaved={() => {
            beyond.invalidate();
            setEditBucket(null);
          }}
        />
      </>
    );
  }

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
          <CardContent className="px-4 pb-4 space-y-2">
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
            </div>

            {/* Emergency Fund pill */}
            <EmergencyPill
              emergency={emergencyDetail}
              target={beyond.emergencyTarget}
              isSelected={selectedBucketId === '__emergency__'}
              onSelect={handleSelectEmergency}
            />

            {/* Savings bucket pills */}
            {sortedBuckets.map((bucket) => {
              const category = categories.find((c) => c.id === bucket.linked_expense_account_id);
              return (
                <div key={bucket.id} className="group relative">
                  <SavingsPill
                    bucket={bucket}
                    category={category}
                    isSelected={selectedBucketId === bucket.id}
                    onSelect={handleSelectBucket}
                  />
                  {/* Hover badges + edit menu */}
                  <div className="absolute right-0 top-0 h-7 flex items-center gap-1 pr-1 group-hover:pr-0">
                    {bucket.bucket_type === 'recurring' && bucket.next_due_date && (
                      (() => {
                        const isDue = new Date(bucket.next_due_date) <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
                        if (!isDue) return null;
                        return (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700 opacity-0 group-hover:opacity-100 transition-opacity">
                            Due {format(new Date(bucket.next_due_date), 'MMM d')}
                          </span>
                        );
                      })()
                    )}
                    {parseFloat(bucket.cached_amount_lent || 0) > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-orange-100 text-orange-700 opacity-0 group-hover:opacity-100 transition-opacity">
                        Borrowed {fmt(parseFloat(bucket.cached_amount_lent))}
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
        savingsAccounts={savingsAccounts}
        onCreateCategory={(name) => {
          navigate('/Budgeting', { state: { createCategory: name } });
        }}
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

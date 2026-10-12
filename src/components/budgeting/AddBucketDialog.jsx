import React, { useState, useMemo, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, ChevronRight, ChevronLeft, Search, Check } from 'lucide-react';
import { format, differenceInMonths } from 'date-fns';
import { Switch } from '@/components/ui/switch';
import { useBeyondMonthly } from '@/hooks/useBeyondMonthly';
import { useProfile } from '@/contexts/ProfileContext';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';

const CADENCE_OPTIONS = [
  { value: 1, label: 'Monthly' },
  { value: 3, label: 'Every 3 months' },
  { value: 6, label: 'Every 6 months' },
  { value: 12, label: 'Yearly' },
  { value: 24, label: 'Every 2 years' },
  { value: 36, label: 'Every 3 years' },
];

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

export default function AddBucketDialog({ open, onOpenChange, editBucket = null, categories = [], savingsAccounts = [], onSaved, onCreateCategory }) {
  const { activeProfile } = useProfile();
  const beyond = useBeyondMonthly();
  const [step, setStep] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [bucketName, setBucketName] = useState('');
  const [bucketType, setBucketType] = useState('recurring');
  const [fullAmount, setFullAmount] = useState('');
  const [cadenceMonths, setCadenceMonths] = useState(3);
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [stopAtTarget, setStopAtTarget] = useState(false);
  const [savingsAccountId, setSavingsAccountId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open && editBucket) {
      setStep(2);
      setSelectedAccountId(editBucket.linked_expense_account_id);
      setBucketName(editBucket.name);
      setBucketType(editBucket.bucket_type || 'recurring');
      setFullAmount(editBucket.full_amount ? String(editBucket.full_amount) : '');
      setCadenceMonths(editBucket.cadence_months || 3);
      setMonthlyAmount(editBucket.monthly_amount ? String(editBucket.monthly_amount) : '');
      setNextDueDate(editBucket.next_due_date || '');
      setTargetAmount(editBucket.target_amount ? String(editBucket.target_amount) : '');
      setTargetDate(editBucket.target_date || '');
      setStopAtTarget(editBucket.stop_at_target || false);
      setSavingsAccountId(editBucket.savings_account_id || null);
    } else if (open && !editBucket) {
      setStep(1);
      setSearchQuery('');
      setSelectedAccountId(null);
      setBucketName('');
      setBucketType('recurring');
      setFullAmount('');
      setCadenceMonths(3);
      setMonthlyAmount('');
      setNextDueDate('');
      setTargetAmount('');
      setTargetDate('');
      setStopAtTarget(false);
      setSavingsAccountId(null);
    }
  }, [open, editBucket]);

  const expenseCategories = useMemo(() => {
    return categories.filter((c) => c.class === 'expense');
  }, [categories]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery) return expenseCategories;
    const q = searchQuery.toLowerCase();
    return expenseCategories.filter((c) =>
      (c.display_name || '').toLowerCase().includes(q)
    );
  }, [expenseCategories, searchQuery]);

  const computedMonthlyAmount = useMemo(() => {
    if (bucketType === 'ongoing') {
      return parseFloat(monthlyAmount) || 0;
    }
    const total = parseFloat(fullAmount) || 0;
    const cadence = parseInt(cadenceMonths) || 1;
    return total / cadence;
  }, [bucketType, monthlyAmount, fullAmount, cadenceMonths]);

  const suggestedMonthly = useMemo(() => {
    if (bucketType !== 'ongoing' || !targetAmount || !targetDate) return 0;
    const target = parseFloat(targetAmount) || 0;
    const balance = parseFloat(editBucket?.cached_balance || 0);
    const remaining = target - balance;
    if (remaining <= 0) return 0;
    const months = differenceInMonths(new Date(targetDate), new Date());
    if (months <= 0) return remaining;
    return remaining / months;
  }, [bucketType, targetAmount, targetDate, editBucket]);

  const previewText = useMemo(() => {
    if (bucketType === 'recurring') {
      const total = parseFloat(fullAmount) || 0;
      const cadence = parseInt(cadenceMonths) || 1;
      const monthly = total / cadence;
      const cadenceLabel = CADENCE_OPTIONS.find((o) => o.value === cadence)?.label || `${cadence} months`;
      return `${fmt(total)} ${cadenceLabel.toLowerCase()} = ${fmt(monthly)} a month. Full at ${fmt(total)}.`;
    }
    const monthly = parseFloat(monthlyAmount) || 0;
    const target = parseFloat(targetAmount) || 0;
    if (target > 0) {
      const targetLabel = targetDate ? ` by ${format(new Date(targetDate), 'MMM yyyy')}` : '';
      return `${fmt(monthly)} a month toward ${fmt(target)}${targetLabel}.`;
    }
    return `${fmt(monthly)} a month, no limit.`;
  }, [bucketType, fullAmount, monthlyAmount, cadenceMonths, targetAmount, targetDate]);

  const handleSelectCategory = (cat) => {
    setSelectedAccountId(cat.id);
    setBucketName(cat.display_name);
    setStep(2);
  };

  const handleSave = async () => {
    if (!selectedAccountId) {
      toast.error('Choose what the savings item is for');
      return;
    }
    if (!bucketName.trim()) {
      toast.error('Enter a name');
      return;
    }
    if (bucketType === 'recurring') {
      const total = parseFloat(fullAmount) || 0;
      if (total <= 0) {
        toast.error('Enter an amount');
        return;
      }
    } else {
      const monthly = parseFloat(monthlyAmount) || 0;
      if (monthly <= 0) {
        toast.error('Enter a monthly amount');
        return;
      }
    }

    setIsSaving(true);
    try {
      const bucketData = {
        linked_expense_account_id: selectedAccountId,
        name: bucketName.trim(),
        bucket_type: bucketType,
        full_amount: bucketType === 'recurring' ? parseFloat(fullAmount) : null,
        monthly_amount: computedMonthlyAmount,
        cadence_months: bucketType === 'recurring' ? parseInt(cadenceMonths) : null,
        next_due_date: bucketType === 'recurring' && nextDueDate ? nextDueDate : null,
        is_paused: false,
        target_amount: bucketType === 'ongoing' && targetAmount ? parseFloat(targetAmount) : null,
        target_date: bucketType === 'ongoing' && targetDate ? targetDate : null,
        stop_at_target: bucketType === 'ongoing' && stopAtTarget,
        savings_account_id: savingsAccountId || null,
      };

      if (editBucket) {
        await beyond.updateBucket({ id: editBucket.id, updates: bucketData });
        toast.success('Savings item updated');
      } else {
        const maxSort = Math.max(0, ...beyond.buckets.map((b) => b.sort_order || 0));
        await beyond.createBucket({ ...bucketData, sort_order: maxSort + 1 });
        toast.success('Savings item created');
      }
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(editBucket ? 'Failed to update savings item' : 'Failed to create savings item');
    } finally {
      setIsSaving(false);
    }
  };

  const canProceedStep1 = selectedAccountId && bucketName.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editBucket ? 'Edit Savings Item' : 'Add Savings Item'}</DialogTitle>
          <DialogDescription>
            {editBucket ? 'Update your savings item details.' : 'Set aside money for expenses that don\'t happen every month.'}
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-3">
            <div>
              <Label className="text-xs font-medium mb-1.5 block">What is it for?</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your categories..."
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </div>
            <ScrollArea className="h-48 rounded-lg border border-slate-200">
              <div className="p-1.5 space-y-0.5">
                {filteredCategories.length === 0 ? (
                  <div className="p-3 text-center space-y-2">
                    <p className="text-xs text-slate-400">
                      No categories found for "{searchQuery}".
                    </p>
                    {onCreateCategory && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                          onCreateCategory(searchQuery);
                          onOpenChange(false);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1.5" />
                        Create "{searchQuery}"
                      </Button>
                    )}
                  </div>
                ) : (
                  filteredCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleSelectCategory(cat)}
                      className={`w-full text-left px-2.5 py-2 rounded-md hover:bg-slate-100 transition-colors text-sm flex items-center justify-between ${
                        selectedAccountId === cat.id ? 'bg-emerald-50 border border-emerald-200' : ''
                      }`}
                    >
                      <span className="text-slate-700 truncate">{cat.display_name}</span>
                      {selectedAccountId === cat.id && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <button onClick={() => setStep(1)} className="flex items-center gap-0.5 hover:text-slate-700">
                <ChevronLeft className="h-3 w-3" />
                Back
              </button>
              <span className="text-slate-300">|</span>
              <span>For: <span className="font-medium text-slate-700">{bucketName}</span></span>
            </div>

            <div>
              <Label className="text-xs font-medium mb-2 block">How does it work?</Label>
              <RadioGroup value={bucketType} onValueChange={setBucketType} className="space-y-2">
                <label className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                  bucketType === 'recurring' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
                }`}>
                  <RadioGroupItem value="recurring" className="mt-0.5" />
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <span className="text-sm font-medium text-slate-700">Recurring cost</span>
                    <p className="text-xs text-slate-500">Save up for a known expense that comes every few months or yearly.</p>
                    {bucketType === 'recurring' && (
                      <div className="space-y-2 pt-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 w-14 shrink-0">Amount</span>
                          <div className="flex items-center gap-1 flex-1">
                            <span className="text-xs text-slate-400">$</span>
                            <Input
                              type="text"
                              value={fullAmount}
                              onChange={(e) => setFullAmount(e.target.value.replace(/[^\d]/g, ''))}
                              className="h-8 text-sm tabular-nums"
                              placeholder="300"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 w-14 shrink-0">How often</span>
                          <Select value={String(cadenceMonths)} onValueChange={(v) => setCadenceMonths(parseInt(v))}>
                            <SelectTrigger className="h-8 text-sm flex-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CADENCE_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={String(opt.value)}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 w-14 shrink-0">Due date</span>
                          <Input
                            type="date"
                            value={nextDueDate}
                            onChange={(e) => setNextDueDate(e.target.value)}
                            className="h-8 text-sm flex-1"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>
                <label className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                  bucketType === 'ongoing' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
                }`}>
                  <RadioGroupItem value="ongoing" className="mt-0.5" />
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <span className="text-sm font-medium text-slate-700">Ongoing savings</span>
                    <p className="text-xs text-slate-500">Set aside a monthly amount with no end date.</p>
                    {bucketType === 'ongoing' && (
                      <div className="space-y-2 pt-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 w-14 shrink-0">Monthly</span>
                          <div className="flex items-center gap-1 flex-1">
                            <span className="text-xs text-slate-400">$</span>
                            <Input
                              type="text"
                              value={monthlyAmount}
                              onChange={(e) => setMonthlyAmount(e.target.value.replace(/[^\d]/g, ''))}
                              className="h-8 text-sm tabular-nums"
                              placeholder="400"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400">Optional: set a one-time goal target</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 w-14 shrink-0">Target</span>
                          <div className="flex items-center gap-1 flex-1">
                            <span className="text-xs text-slate-400">$</span>
                            <Input
                              type="text"
                              value={targetAmount}
                              onChange={(e) => setTargetAmount(e.target.value.replace(/[^\d]/g, ''))}
                              className="h-8 text-sm tabular-nums"
                              placeholder="5000"
                            />
                          </div>
                        </div>
                        {targetAmount && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 w-14 shrink-0">By</span>
                            <Input
                              type="date"
                              value={targetDate}
                              onChange={(e) => setTargetDate(e.target.value)}
                              className="h-8 text-sm flex-1"
                            />
                          </div>
                        )}
                        {targetAmount && targetDate && (
                          <div className="rounded-md bg-blue-50 border border-blue-100 px-2.5 py-1.5">
                            <p className="text-[10px] text-blue-700">
                              Suggested: {fmt(suggestedMonthly)}/month to reach {fmt(parseFloat(targetAmount))} by {format(new Date(targetDate), 'MMM yyyy')}.
                              <button
                                type="button"
                                className="ml-1 underline text-blue-600 hover:text-blue-800"
                                onClick={() => setMonthlyAmount(String(Math.round(suggestedMonthly)))}
                              >
                                Use this
                              </button>
                            </p>
                          </div>
                        )}
                        {targetAmount && (
                          <label className="flex items-center gap-2 pt-1">
                            <Switch
                              checked={stopAtTarget}
                              onCheckedChange={setStopAtTarget}
                              className="scale-90"
                            />
                            <span className="text-xs text-slate-600">Stop contributions when target reached</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                </label>
              </RadioGroup>
            </div>

            {/* Live preview */}
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
              <p className="text-xs text-slate-600">
                <span className="font-medium">{previewText}</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-1 tabular-nums">
                Set aside: {fmt(computedMonthlyAmount)}/month
              </p>
            </div>

            {/* Savings account selector */}
            {savingsAccounts.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Savings Account (optional)</Label>
                <Select
                  value={savingsAccountId || '__default__'}
                  onValueChange={(v) => setSavingsAccountId(v === '__default__' ? null : v)}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Use default savings account" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__default__">Use default savings account</SelectItem>
                    {savingsAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>{acc.display_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-slate-400">
                  Assign a dedicated savings account for this bucket.
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 1 && (
            <Button
              disabled={!canProceedStep1}
              onClick={() => setStep(2)}
              className="w-full"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          )}
          {step === 2 && (
            <>
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Back
              </Button>
              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
              >
                {isSaving ? 'Saving...' : editBucket ? 'Save Changes' : 'Create Item'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

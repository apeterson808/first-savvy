import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle } from 'lucide-react';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

export default function DeleteBucketDialog({ bucket, buckets = [], onConfirm, onCancel }) {
  const [moveTo, setMoveTo] = useState('emergency');
  const [targetBucketId, setTargetBucketId] = useState('');

  const open = !!bucket;
  const balance = useMemo(() => parseFloat(bucket?.cached_balance || 0), [bucket]);
  const hasPositiveBalance = balance > 0;
  const isNegative = balance < 0;

  const otherBuckets = useMemo(() => {
    if (!bucket) return [];
    return buckets.filter((b) => b.id !== bucket.id && b.bucket_type !== 'emergency');
  }, [buckets, bucket]);

  const handleConfirm = () => {
    onConfirm({
      moveTo: hasPositiveBalance ? moveTo : 'emergency',
      targetBucketId: moveTo === 'bucket' ? targetBucketId : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete "{bucket?.name}"?</DialogTitle>
          <DialogDescription>
            {isNegative
              ? `This bucket has a negative balance of ${fmt(balance)} (borrowed from Emergency). You must repay the borrowed amount before deleting it.`
              : hasPositiveBalance
              ? `This bucket has a balance of ${fmt(balance)}. Where should the balance go?`
              : 'Are you sure you want to delete this savings item?'}
          </DialogDescription>
        </DialogHeader>

        {isNegative && (
          <div className="flex items-start gap-2 rounded-lg bg-orange-50 border border-orange-200 px-3 py-2.5">
            <AlertCircle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
            <p className="text-xs text-orange-700">
              Repay the borrowed amount before deleting this bucket.
            </p>
          </div>
        )}

        {hasPositiveBalance && !isNegative && (
          <div className="space-y-3">
            <RadioGroup value={moveTo} onValueChange={setMoveTo} className="space-y-2">
              <label className={`flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                moveTo === 'emergency' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
              }`}>
                <RadioGroupItem value="emergency" />
                <div>
                  <span className="text-sm font-medium text-slate-700">Move to Emergency surplus</span>
                  <p className="text-xs text-slate-500 mt-0.5">{fmt(balance)} becomes available in your Emergency Fund.</p>
                </div>
              </label>
              {otherBuckets.length > 0 && (
                <label className={`flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                  moveTo === 'bucket' ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 hover:bg-slate-50'
                }`}>
                  <RadioGroupItem value="bucket" />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium text-slate-700">Move to another bucket</span>
                    {moveTo === 'bucket' && (
                      <div className="mt-2">
                        <Select value={targetBucketId} onValueChange={setTargetBucketId}>
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue placeholder="Select a bucket" />
                          </SelectTrigger>
                          <SelectContent>
                            {otherBuckets.map((b) => (
                              <SelectItem key={b.id} value={b.id}>
                                {b.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                </label>
              )}
            </RadioGroup>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          {!isNegative && (
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={hasPositiveBalance && moveTo === 'bucket' && !targetBucketId}
              className="flex-1"
            >
              Delete
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

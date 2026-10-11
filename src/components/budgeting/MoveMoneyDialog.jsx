import React, { useState, useMemo, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ArrowRight, Shield } from 'lucide-react';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

export default function MoveMoneyDialog({
  open,
  onOpenChange,
  sourceBucket = null,
  buckets = [],
  emergencySurplus = 0,
  onConfirm,
}) {
  const [fromBucketId, setFromBucketId] = useState('');
  const [toBucketId, setToBucketId] = useState('');
  const [amount, setAmount] = useState('');
  const [isMoving, setIsMoving] = useState(false);

  const EMERGENCY_ID = '__emergency__';

  useEffect(() => {
    if (open && sourceBucket) {
      setFromBucketId(sourceBucket.id);
      setToBucketId('');
      setAmount('');
    } else if (open && !sourceBucket) {
      setFromBucketId(EMERGENCY_ID);
      setToBucketId('');
      setAmount('');
    }
  }, [open, sourceBucket]);

  const fromOptions = useMemo(() => {
    const opts = [
      { id: EMERGENCY_ID, name: 'Emergency surplus', balance: emergencySurplus, isEmergency: true },
    ];
    buckets.forEach((b) => {
      opts.push({ id: b.id, name: b.name, balance: parseFloat(b.cached_balance || 0), isEmergency: false });
    });
    return opts;
  }, [buckets, emergencySurplus]);

  const toOptions = useMemo(() => {
    const opts = [
      { id: EMERGENCY_ID, name: 'Emergency surplus', isEmergency: true },
    ];
    buckets.forEach((b) => {
      if (b.id !== fromBucketId) {
        opts.push({ id: b.id, name: b.name, isEmergency: false });
      }
    });
    return opts;
  }, [buckets, fromBucketId]);

  const fromEntry = fromOptions.find((o) => o.id === fromBucketId);
  const fromBalance = fromEntry?.balance || 0;
  const fromName = fromEntry?.name || '';
  const toEntry = toOptions.find((o) => o.id === toBucketId);
  const toName = toEntry?.name || '';

  const numericAmount = parseFloat(amount) || 0;
  const exceedsBalance = numericAmount > fromBalance;
  const canConfirm = fromBucketId && toBucketId && fromBucketId !== toBucketId && numericAmount > 0 && !exceedsBalance;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsMoving(true);
    try {
      await onConfirm({
        fromBucketId: fromBucketId === EMERGENCY_ID ? null : fromBucketId,
        toBucketId: toBucketId === EMERGENCY_ID ? null : toBucketId,
        amount: numericAmount,
      });
      onOpenChange(false);
    } catch (err) {
      if (err.message?.includes('INSUFFICIENT_BALANCE')) {
        // handled by UI, but just in case
      }
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Move money</DialogTitle>
          <DialogDescription>Move money between your buckets and Emergency Fund.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">From</Label>
            <Select
              value={fromBucketId}
              onValueChange={(v) => { setFromBucketId(v); setAmount(''); }}
              disabled={!!sourceBucket}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Choose source" />
              </SelectTrigger>
              <SelectContent>
                {fromOptions.map((o) => (
                  <SelectItem
                    key={o.id}
                    value={o.id}
                    disabled={o.isEmergency === true && o.balance <= 0}
                  >
                    {o.isEmergency && <Shield className="h-3 w-3 mr-1.5 inline text-emerald-500" />}
                    {o.name}
                    <span className="text-slate-400 ml-1.5 tabular-nums">{fmt(o.balance)}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[10px] text-slate-400">
              Available: <span className="tabular-nums">{fmt(fromBalance)}</span>
            </p>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="h-4 w-4 text-slate-300 rotate-90" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">To</Label>
            <Select
              value={toBucketId}
              onValueChange={setToBucketId}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Choose destination" />
              </SelectTrigger>
              <SelectContent>
                {toOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.isEmergency && <Shield className="h-3 w-3 mr-1.5 inline text-emerald-500" />}
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Amount</Label>
            <div className="flex items-center gap-1">
              <span className="text-sm text-slate-500">$</span>
              <Input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
                className="h-9 text-sm tabular-nums"
                placeholder="200"
              />
            </div>
            {exceedsBalance && (
              <p className="text-[10px] text-red-500">
                {fromName} only has {fmt(fromBalance)} available.
              </p>
            )}
          </div>

          {canConfirm && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
              <p className="text-xs text-slate-600">
                Move <span className="font-semibold">{fmt(numericAmount)}</span> from{' '}
                <span className="font-medium">{fromName}</span> to{' '}
                <span className="font-medium">{toName}</span>?
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!canConfirm || isMoving}
            className="flex-1 bg-emerald-600 hover:bg-emerald-700"
          >
            {isMoving ? 'Moving...' : 'Move'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

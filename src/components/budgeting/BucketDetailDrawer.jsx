import React, { useState, useMemo, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { supabase } from '@/api/supabaseClient';

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
}

const ENTRY_TYPE_LABELS = {
  setup: 'Setup',
  deposit: 'Monthly set-aside',
  spend: 'Spent',
  repay: 'Repaid Emergency',
  surplus: 'Surplus moved',
  move: 'Moved',
  reversal: 'Reversed',
};

export default function BucketDetailDrawer({
  bucket,
  onEdit,
  onDelete,
  onMoveMoney,
}) {
  const open = !!bucket;
  const [entries, setEntries] = useState([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);

  useEffect(() => {
    if (!bucket?.id) return;
    let cancelled = false;
    setIsLoadingEntries(true);
    supabase
      .from('savings_bucket_entries')
      .select('*')
        .eq('bucket_id', bucket.id)
        .order('created_at', { ascending: true })
        .then(({ data, error }) => {
          if (!cancelled) {
            setEntries(error ? [] : (data || []));
            setIsLoadingEntries(false);
          }
        });
    return () => { cancelled = true; };
  }, [bucket?.id]);

  const runningBalance = useMemo(() => {
    let balance = 0;
    return [...entries]
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      .map((e) => {
        balance += parseFloat(e.amount || 0);
        return { ...e, running: balance };
      })
      .reverse();
  }, [entries]);

  const balance = parseFloat(bucket?.cached_balance || 0);
  const amountLent = parseFloat(bucket?.cached_amount_lent || 0);
  const isOngoing = bucket?.bucket_type === 'ongoing';
  const monthlyAmount = parseFloat(bucket?.monthly_amount || 0);
  const fullAmount = parseFloat(bucket?.full_amount || 0);
  const targetAmount = parseFloat(bucket?.target_amount || 0);
  const targetDate = bucket?.target_date;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onEdit(null)}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        {bucket && (
          <>
            <SheetHeader className="pb-3 border-b border-slate-100">
              <SheetTitle className="text-lg">{bucket.name}</SheetTitle>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-2xl font-bold tabular-nums ${balance < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                  {balance < 0 ? '-' : ''}{fmt(balance)}
                </span>
                {amountLent > 0 && (
                  <span className="text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                    Borrowed {fmt(amountLent)} from Emergency
                  </span>
                )}
              </div>
            </SheetHeader>

            <div className="px-4 py-3 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-slate-500">Monthly set-aside</p>
                  <p className="text-sm font-semibold text-slate-900 tabular-nums">{fmt(monthlyAmount)}</p>
                </div>
                {!isOngoing && (
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Full amount</p>
                    <p className="text-sm font-semibold text-slate-900 tabular-nums">{fmt(fullAmount)}</p>
                  </div>
                )}
                {isOngoing && targetAmount > 0 && (
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Goal target</p>
                    <p className="text-sm font-semibold text-slate-900 tabular-nums">
                      {fmt(targetAmount)}
                      {targetDate && <span className="text-slate-400 ml-1">by {format(new Date(targetDate), 'MMM yyyy')}</span>}
                    </p>
                  </div>
                )}
                {!isOngoing && bucket?.cadence_months && (
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Cadence</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {bucket.cadence_months === 1 ? 'Monthly' :
                       bucket.cadence_months === 3 ? 'Every 3 months' :
                       bucket.cadence_months === 6 ? 'Every 6 months' :
                       bucket.cadence_months === 12 ? 'Yearly' :
                       `Every ${bucket.cadence_months} months`}
                    </p>
                  </div>
                )}
                {!isOngoing && bucket?.next_due_date && (
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Next due</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {format(new Date(bucket.next_due_date), 'MMM d, yyyy')}
                    </p>
                  </div>
                )}
              </div>

              {amountLent > 0 && (
                <div className="flex items-start gap-2 rounded-lg bg-orange-50 border border-orange-200 px-3 py-2">
                  <p className="text-xs text-orange-700">
                    This bucket has borrowed {fmt(amountLent)} from the Emergency Fund.
                    The borrowed amount is repaid automatically from future set-asides.
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => onEdit(bucket)}>
                  <Pencil className="h-3.5 w-3.5 mr-1.5" />
                  Edit
                </Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => onMoveMoney(bucket)}>
                  <ArrowRight className="h-3.5 w-3.5 mr-1.5" />
                  Move money
                </Button>
                <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700" onClick={() => onDelete(bucket)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="pt-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-2">History</p>
                {isLoadingEntries ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading history...</div>
                ) : runningBalance.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">No activity yet.</div>
                ) : (
                  <ScrollArea className="h-64 rounded-lg border border-slate-100">
                    <div className="p-2 space-y-0">
                      {runningBalance.map((entry, idx) => {
                        const amount = parseFloat(entry.amount || 0);
                        const isPositive = amount > 0;
                        const label = ENTRY_TYPE_LABELS[entry.entry_type] || entry.entry_type;
                        return (
                          <div
                            key={entry.id}
                            className={`flex items-center justify-between py-2 px-2 rounded-md ${
                              idx > 0 ? 'border-t border-slate-50' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-700">{label}</p>
                              <p className="text-[10px] text-slate-400">
                                {format(new Date(entry.created_at), 'MMM d, yyyy')}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`text-xs font-semibold tabular-nums ${
                                isPositive ? 'text-emerald-600' : 'text-red-500'
                              }`}>
                                {isPositive ? '+' : '-'}{fmt(amount)}
                              </p>
                              <p className="text-[10px] text-slate-400 tabular-nums">
                                {fmt(entry.running)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

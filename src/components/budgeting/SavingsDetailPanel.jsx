import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import * as Icons from 'lucide-react';
import { X, ExternalLink, Loader2, TrendingUp, TrendingDown, Minus, ArrowRight, Wallet } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, differenceInMonths } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/api/supabaseClient';
import { useProfile } from '@/contexts/ProfileContext';
import { motion } from 'framer-motion';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function SavingsDetailPanel({
  bucket,
  categories = [],
  transactions = [],
  onBack,
}) {
  const { activeProfile } = useProfile();
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [viewMonth, setViewMonth] = useState(new Date());
  const cardRef = useRef(null);

  const profileId = activeProfile?.id;

  const linkedAccount = useMemo(
    () => categories.find((c) => c.id === bucket?.linked_expense_account_id) || null,
    [categories, bucket?.linked_expense_account_id]
  );

  const savingsAccount = useMemo(
    () => categories.find((c) => c.id === bucket?.savings_account_id) || null,
    [categories, bucket?.savings_account_id]
  );

  const IconComponent = linkedAccount?.icon && Icons[linkedAccount.icon]
    ? Icons[linkedAccount.icon]
    : Icons.PiggyBank;
  const iconColor = linkedAccount?.color || '#10b981';

  const balance = parseFloat(bucket?.cached_balance || 0);
  const amountLent = parseFloat(bucket?.cached_amount_lent || 0);
  const monthlyAmount = parseFloat(bucket?.monthly_amount || 0);
  const fullAmount = parseFloat(bucket?.full_amount || 0);
  const isOngoing = bucket?.bucket_type === 'ongoing' || bucket?.cadence_months === null;
  const cadenceMonths = bucket?.cadence_months;

  const cadenceLabel = isOngoing
    ? 'No limit'
    : cadenceMonths === 1 ? 'Monthly'
    : cadenceMonths === 3 ? 'Every 3 months'
    : cadenceMonths === 6 ? 'Every 6 months'
    : cadenceMonths === 12 ? 'Yearly'
    : cadenceMonths ? `Every ${cadenceMonths} months`
    : 'No limit';

  const progressPct = isOngoing
    ? (bucket?.target_amount && balance > 0)
      ? Math.min((balance / parseFloat(bucket.target_amount)) * 100, 100)
      : monthlyAmount > 0 ? 100 : 0
    : fullAmount > 0 ? Math.min((balance / fullAmount) * 100, 100) : 0;

  useEffect(() => {
    if (!bucket?.id || !profileId) return;
    let cancelled = false;
    setEntriesLoading(true);
    supabase
      .from('savings_bucket_entries')
      .select('*')
      .eq('profile_id', profileId)
      .eq('bucket_id', bucket.id)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!cancelled) {
          setEntries(error ? [] : (data || []));
          setEntriesLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [bucket?.id, profileId]);

  const chartData = useMemo(() => {
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = subMonths(new Date(), i);
      const key = format(d, 'yyyy-MM');
      months.push({
        monthKey: key,
        month: format(d, 'MMM'),
        balance: 0,
        deposit: 0,
        spend: 0,
      });
    }
    let running = 0;
    const sorted = [...entries].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    sorted.forEach((e) => {
      const amt = parseFloat(e.amount || 0);
      running += amt;
      const eMonth = (e.period_month || '').slice(0, 7);
      const idx = months.findIndex((m) => m.monthKey === eMonth);
      if (idx >= 0) {
        months[idx].balance = running;
        if (amt > 0) months[idx].deposit += amt;
        else months[idx].spend += Math.abs(amt);
      }
    });
    if (running !== 0 && months.length > 0) {
      months[months.length - 1].balance = running;
    }
    return months;
  }, [entries]);

  const yMax = useMemo(() => {
    const maxBalance = Math.max(...chartData.map((d) => Math.max(d.balance, 0)), 0);
    if (maxBalance === 0) return 100;
    return Math.ceil(maxBalance * 1.15 / 50) * 50;
  }, [chartData]);

  const viewMonthTransactions = useMemo(() => {
    if (!transactions.length || !bucket?.linked_expense_account_id) return [];
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    return transactions
      .filter((t) => {
        if (!t.date) return false;
        const tDate = new Date(t.date);
        if (isNaN(tDate.getTime())) return false;
        if (t.status !== 'posted') return false;
        if (t.type === 'transfer') return false;
        if (t.category_account_id !== bucket.linked_expense_account_id) return false;
        return tDate >= monthStart && tDate <= monthEnd;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions, bucket?.linked_expense_account_id, viewMonth]);

  const viewMonthTotal = useMemo(
    () => viewMonthTransactions.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0),
    [viewMonthTransactions]
  );

  const avgMonthly = useMemo(() => {
    const deposits = chartData.reduce((sum, m) => sum + m.deposit, 0);
    const monthsWithData = chartData.filter((m) => m.deposit > 0 || m.spend > 0).length;
    return monthsWithData > 0 ? deposits / monthsWithData : 0;
  }, [chartData]);

  useEffect(() => {
    setViewMonth(new Date());
  }, [bucket?.id]);

  useEffect(() => {
    if (!onBack) return;
    const handleClickOutside = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        onBack();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onBack]);

  const handleBarClick = useCallback((monthKey) => {
    if (!monthKey) return;
    const [year, month] = monthKey.split('-').map(Number);
    setViewMonth(new Date(year, month - 1, 1));
  }, []);

  const isDue = bucket?.next_due_date && new Date(bucket.next_due_date) <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);

  if (!bucket) return null;

  return (
    <Card ref={cardRef} className="shadow-sm border-slate-200 bg-white">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <IconComponent className="h-4 w-4 flex-shrink-0" style={{ color: iconColor }} />
            <p className="text-sm font-semibold text-slate-900 truncate">
              {bucket.name}
            </p>
            {bucket?.linked_expense_account_id && (
              <button
                onClick={() => navigate(`/Budgeting/category/${bucket.linked_expense_account_id}`)}
                className="flex-shrink-0 flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 transition-colors px-1"
                title="View full account details"
              >
                View Full Details
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            onClick={onBack}
            className="flex-shrink-0 p-1 rounded hover:bg-slate-100 transition-colors"
            title="Close"
          >
            <X className="h-4 w-4 text-slate-500" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        {/* Balance + progress */}
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] text-slate-500">
              {isOngoing ? 'Current balance' : 'Saved so far'}
            </span>
            <span className="text-[10px] text-slate-400">
              {cadenceLabel}
            </span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xl font-bold tabular-nums ${balance < 0 ? 'text-red-600' : 'text-slate-900'}`}>
              {balance < 0 ? '-' : ''}{formatCurrency(balance)}
            </span>
            {!isOngoing && fullAmount > 0 && (
              <span className="text-xs text-slate-500 tabular-nums">
                of {formatCurrency(fullAmount)}
              </span>
            )}
            {isOngoing && bucket?.target_amount && (
              <span className="text-xs text-slate-500 tabular-nums">
                of {formatCurrency(parseFloat(bucket.target_amount))}
              </span>
            )}
          </div>
          <div className="h-2 bg-white rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: iconColor }}
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-[10px] text-slate-500">
            <span>Monthly: <span className="font-medium text-slate-700 tabular-nums">{formatCurrency(monthlyAmount)}</span></span>
            {savingsAccount && (
              <span className="flex items-center gap-0.5">
                <Wallet className="h-2.5 w-2.5" />
                Account: <span className="font-medium text-slate-700">{savingsAccount.display_name}</span>
              </span>
            )}
            {amountLent > 0 && (
              <span className="text-orange-600">Borrowed: <span className="font-medium tabular-nums">{formatCurrency(amountLent)}</span></span>
            )}
            {isDue && !isOngoing && (
              <span className="text-amber-600">Due {format(new Date(bucket.next_due_date), 'MMM d')}</span>
            )}
          </div>
        </div>

        {/* Chart */}
        {entriesLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : chartData.length === 0 || entries.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-sm text-slate-400">
            No savings history yet
          </div>
        ) : (
          <div className="relative">
            <div className="w-full h-48 relative">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(month) => month.charAt(0)}
                    interval={0}
                    axisLine={false}
                    tickLine={false}
                    height={20}
                  />
                  <YAxis domain={[0, yMax]} hide />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 text-xs">
                          <p className="font-semibold text-slate-900 mb-1.5">{d.month}</p>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-500">Balance</span>
                              <span className="font-medium text-slate-900">{formatCurrency(d.balance)}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-500">Set aside</span>
                              <span className="font-medium text-emerald-600">+{formatCurrency(d.deposit)}</span>
                            </div>
                            {d.spend > 0 && (
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Spent</span>
                                <span className="font-medium text-red-500">-{formatCurrency(d.spend)}</span>
                              </div>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1.5">Click bar to view this month</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="balance" radius={[2, 2, 0, 0]} maxBarSize={8} barSize={8} onClick={(d) => handleBarClick(d.monthKey)} style={{ cursor: 'pointer' }}>
                    {chartData.map((entry, index) => {
                      const isViewMonth = format(viewMonth, 'yyyy-MM') === entry.monthKey;
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={iconColor}
                          fillOpacity={isViewMonth ? 0.95 : 0.6}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              {/* Monthly set-aside line */}
              {monthlyAmount > 0 && monthlyAmount <= yMax && (
                <div
                  className="absolute left-0 right-0 z-30 flex items-center"
                  style={{
                    top: `calc(${(1 - monthlyAmount / yMax)} * (100% - 20px))`,
                    height: '0px',
                  }}
                >
                  <div
                    className="px-2 py-1 rounded-md text-[11px] font-bold text-white shadow-md select-none whitespace-nowrap"
                    style={{ backgroundColor: iconColor }}
                  >
                    {formatCurrency(monthlyAmount)}/mo
                  </div>
                  <div
                    className="flex-1 border-t-2 border-dashed"
                    style={{ borderColor: iconColor, opacity: 0.8 }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="bg-slate-50 rounded-lg px-2.5 py-2">
            <p className="text-[10px] text-slate-500">{format(viewMonth, 'MMMM')} spending</p>
            <p className="text-sm font-semibold text-slate-900">{formatCurrency(viewMonthTotal)}</p>
            <p className="text-[10px] text-slate-400">
              {viewMonthTransactions.length} txn{viewMonthTransactions.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="bg-slate-50 rounded-lg px-2.5 py-2">
            <p className="text-[10px] text-slate-500">Avg monthly set-aside</p>
            <p className="text-sm font-semibold text-slate-900">
              {avgMonthly > 0 ? formatCurrency(avgMonthly) : '—'}
            </p>
            <p className="text-[10px] text-slate-400">
              {monthlyAmount > 0 ? `Target ${formatCurrency(monthlyAmount)}` : 'No target'}
            </p>
          </div>
        </div>

        {/* Transactions list */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
              {format(viewMonth, 'MMMM')} Transactions
            </p>
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-slate-400">
                {viewMonthTransactions.length} txn{viewMonthTransactions.length !== 1 ? 's' : ''}
              </p>
              <span className="text-[10px] text-slate-300">·</span>
              <p className="text-[10px] font-semibold text-slate-700">
                {formatCurrency(viewMonthTotal)}
              </p>
            </div>
          </div>
          {viewMonthTransactions.length === 0 ? (
            <div className="text-center py-4 text-xs text-slate-400">
              No transactions this month
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {viewMonthTransactions.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-1 px-2 rounded hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-700 truncate">
                      {t.description || '—'}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {t.date ? format(new Date(t.date), 'MMM d') : ''}
                    </p>
                  </div>
                  <p className={`text-xs font-medium flex-shrink-0 ml-2 ${
                    t.type === 'income' ? 'text-emerald-600' : 'text-red-500'
                  }`}>
                    {t.type === 'income' ? '+' : '-'}{formatCurrency(Math.abs(t.amount || 0))}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

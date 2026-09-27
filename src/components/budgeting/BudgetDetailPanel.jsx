import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  Cell,
} from 'recharts';
import * as Icons from 'lucide-react';
import { X, ExternalLink, Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import AccountDetailOverlay from './AccountDetailOverlay';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { budgetAnalytics } from '@/api/budgetAnalytics';
import { convertCadence } from '@/utils/cadenceUtils';

const SNAP_INCREMENT = 10;

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function snapToTen(value) {
  return Math.round(value / SNAP_INCREMENT) * SNAP_INCREMENT;
}

export default function BudgetDetailPanel({
  budget,
  isIncome = false,
  selectedMonth = new Date(),
  categories = [],
  transactions = [],
  onAmountChange,
  onBack,
  isLoading = false,
  spendingOnlyMode = false,
}) {
  const [historicalData, setHistoricalData] = useState(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [dragValue, setDragValue] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showExactInput, setShowExactInput] = useState(false);
  const [exactInputValue, setExactInputValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showAccountOverlay, setShowAccountOverlay] = useState(false);
  const [viewMonth, setViewMonth] = useState(selectedMonth);
  const chartContainerRef = useRef(null);
  const cardRef = useRef(null);
  const exactInputRef = useRef(null);
  const dragStartPosRef = useRef(null);
  const dragMovedRef = useRef(false);
  const dragYMaxRef = useRef(null);

  const categoryData = budget?.chartAccount;
  const IconComponent = categoryData?.icon && Icons[categoryData.icon] ? Icons[categoryData.icon] : Icons.Circle;
  const iconColor = categoryData?.color || '#64748b';

  const baseAmount = parseFloat(budget?.allocated_amount || 0);
  const budgetedMonthly = convertCadence(baseAmount, budget?.cadence || 'monthly', 'monthly');
  const currentDragValue = dragValue !== null ? dragValue : budgetedMonthly;

  const dragValueRef = useRef(dragValue);
  const budgetedMonthlyRef = useRef(budgetedMonthly);

  useEffect(() => {
    budgetedMonthlyRef.current = budgetedMonthly;
  }, [budgetedMonthly]);

  useEffect(() => {
    dragValueRef.current = dragValue;
  }, [dragValue]);

  const childAccountIds = useMemo(() => {
    if (!categoryData?.id) return [];
    return categories
      .filter((c) => c.parent_account_id === categoryData.id)
      .map((c) => c.id);
  }, [categories, categoryData?.id]);

  useEffect(() => {
    let cancelled = false;
    setDataLoading(true);
    setHistoricalData(null);

    if (!budget?.chart_account_id) {
      setDataLoading(false);
      return;
    }

    budgetAnalytics
      .getHistoricalSpending(
        budget.chart_account_id,
        12,
        budget.profile_id,
        childAccountIds,
        { isIncome }
      )
      .then((data) => {
        if (!cancelled) {
          setHistoricalData(data);
          setDataLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [budget?.chart_account_id, budget?.profile_id, childAccountIds, isIncome]);

  useEffect(() => {
    setDragValue(null);
    setIsDragging(false);
    setShowExactInput(false);
    setViewMonth(selectedMonth);
  }, [budget?.id, selectedMonth]);

  useEffect(() => {
    if (showExactInput && exactInputRef.current) {
      exactInputRef.current.focus();
      exactInputRef.current.select();
    }
  }, [showExactInput]);

  const chartData = useMemo(() => {
    if (!historicalData?.monthlyData) return [];
    return historicalData.monthlyData.map((m) => ({
      ...m,
      budget: spendingOnlyMode ? 0 : currentDragValue,
    }));
  }, [historicalData, currentDragValue, spendingOnlyMode]);

  const yMax = useMemo(() => {
    if (!chartData.length) return 100;
    const maxSpent = Math.max(...chartData.map((d) => d.totalSpent));
    const maxVal = spendingOnlyMode ? maxSpent : Math.max(maxSpent, Math.max(...chartData.map((d) => d.budget)), 0);
    if (maxVal === 0) return 100;
    return Math.ceil(maxVal * 1.15 / 50) * 50;
  }, [chartData, spendingOnlyMode]);

  const viewMonthTransactions = useMemo(() => {
    if (!transactions.length || !budget?.chart_account_id) return [];
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    const allCategoryIds = [budget.chart_account_id, ...childAccountIds];

    return transactions
      .filter((t) => {
        if (!t.date) return false;
        const tDate = new Date(t.date);
        if (isNaN(tDate.getTime())) return false;
        if (t.status !== 'posted') return false;
        if (t.type === 'transfer') return false;
        if (!allCategoryIds.includes(t.category_account_id)) return false;
        return tDate >= monthStart && tDate <= monthEnd;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions, budget?.chart_account_id, childAccountIds, viewMonth]);

  const viewMonthTotal = useMemo(() => {
    return viewMonthTransactions.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
  }, [viewMonthTransactions]);

  const handleSaveAmount = useCallback(
    async (newAmount) => {
      if (newAmount < 0) return;
      const rounded = Math.round(newAmount);
      if (rounded === Math.round(budgetedMonthly)) return;
      setIsSaving(true);
      try {
        await onAmountChange(rounded);
      } finally {
        setIsSaving(false);
      }
    },
    [onAmountChange, budgetedMonthly]
  );

  useEffect(() => {
    if (dragValue !== null && Math.round(budgetedMonthly) === dragValue) {
      setDragValue(null);
    }
  }, [budgetedMonthly, dragValue]);

  const handleDragStart = (e) => {
    if (isSaving) return;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragStartPosRef.current = { y: clientY, value: currentDragValue };
    dragMovedRef.current = false;
    dragYMaxRef.current = yMax;
    setIsDragging(true);
    setShowExactInput(false);
  };

  const handleDragMove = useCallback(
    (e) => {
      if (!chartContainerRef.current || !dragStartPosRef.current) return;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      if (Math.abs(clientY - dragStartPosRef.current.y) > 4) {
        dragMovedRef.current = true;
      }
      const rect = chartContainerRef.current.getBoundingClientRect();
      const chartHeight = rect.height;
      const relativeY = clientY - rect.top;
      const clampedY = Math.max(0, Math.min(chartHeight, relativeY));
      const ratio = 1 - clampedY / chartHeight;
      const activeYMax = dragYMaxRef.current ?? yMax;
      const rawValue = Math.round(ratio * activeYMax);
      setDragValue(snapToTen(rawValue));
    },
    [yMax]
  );

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    const moved = dragMovedRef.current;
    dragStartPosRef.current = null;
    dragYMaxRef.current = null;
    if (!moved) {
      setDragValue(null);
      return;
    }
    const finalDragValue = dragValueRef.current;
    if (finalDragValue !== null && finalDragValue !== Math.round(budgetedMonthlyRef.current)) {
      handleSaveAmount(finalDragValue);
    } else {
      setDragValue(null);
    }
  }, [handleSaveAmount]);

  useEffect(() => {
    if (!isDragging) return;
    const move = (e) => handleDragMove(e);
    const end = () => handleDragEnd();
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', end);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
    };
  }, [isDragging, handleDragMove, handleDragEnd]);

  const handleLineClick = () => {
    if (isSaving) return;
    if (dragMovedRef.current) return;
    setShowExactInput(true);
    setExactInputValue(String(Math.round(currentDragValue)));
  };

  const handleExactSubmit = () => {
    const numericValue = parseInt(exactInputValue.replace(/[^0-9]/g, ''), 10);
    setShowExactInput(false);
    if (isNaN(numericValue) || numericValue < 0) return;
    setDragValue(numericValue);
    handleSaveAmount(numericValue);
  };

  const handleExactKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExactSubmit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowExactInput(false);
    }
  };

  const summary = historicalData?.summary;
  const getTrendIcon = () => {
    if (!summary) return null;
    if (summary.trend === 'increasing') return <TrendingUp className="h-3.5 w-3.5 text-amber-600" />;
    if (summary.trend === 'decreasing') return <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />;
    return <Minus className="h-3.5 w-3.5 text-slate-400" />;
  };

  const lineY = currentDragValue;
  const lineColor = iconColor;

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

  return (
    <Card ref={cardRef} className="shadow-sm border-slate-200 bg-white">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <IconComponent className="h-4 w-4 flex-shrink-0" style={{ color: iconColor }} />
            <p className="text-sm font-semibold text-slate-900 truncate">
              {categoryData?.display_name || 'Category'}
            </p>
            <button
              onClick={() => setShowAccountOverlay(true)}
              className="flex-shrink-0 flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 transition-colors px-1"
              title="View full account details"
            >
              View Full Details
              <ExternalLink className="h-3 w-3" />
            </button>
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
        {dataLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : !historicalData || !historicalData.monthlyData?.length ? (
          <div className="flex items-center justify-center h-48 text-sm text-slate-400">
            No historical data available
          </div>
        ) : (
          <>
            {/* Chart */}
            <div className="relative">
              <div
                ref={chartContainerRef}
                className="w-full h-48 relative"
                style={{ cursor: spendingOnlyMode ? 'default' : (isDragging ? 'ns-resize' : 'pointer') }}
              >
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
                    <YAxis
                      domain={[0, yMax]}
                      hide
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        const overBudget = !spendingOnlyMode && d.budget > 0 && d.totalSpent > d.budget;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-2.5 text-xs">
                            <p className="font-semibold text-slate-900 mb-1.5">{d.month}</p>
                            <div className="space-y-1">
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">{isIncome ? 'Earned' : 'Spent'}</span>
                                <span className={`font-medium ${overBudget ? 'text-red-600' : 'text-slate-900'}`}>
                                  {formatCurrency(d.totalSpent)}
                                </span>
                              </div>
                              {!spendingOnlyMode && (
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-500">Budget</span>
                                  <span className="font-medium text-slate-700">{formatCurrency(d.budget)}</span>
                                </div>
                              )}
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Transactions</span>
                                <span className="font-medium text-slate-700">{d.transactionCount}</span>
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1.5">Click bar to view this month</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="totalSpent" radius={[2, 2, 0, 0]} maxBarSize={8} barSize={8} onClick={(d) => handleBarClick(d.monthKey)} style={{ cursor: 'pointer' }}>
                      {chartData.map((entry, index) => {
                        const overBudget = !spendingOnlyMode && entry.budget > 0 && entry.totalSpent > entry.budget;
                        const isViewMonth = format(viewMonth, 'yyyy-MM') === entry.monthKey;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={overBudget ? '#fca5a5' : iconColor}
                            fillOpacity={isViewMonth ? 0.95 : (overBudget ? 0.7 : 0.6)}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                {/* Budget line + value label — hidden in spending-only mode */}
                {!spendingOnlyMode && (
                  <div
                    className="absolute left-0 right-0 z-30 flex items-center"
                    style={{
                      top: `calc(${(1 - lineY / yMax)} * (100% - 20px))`,
                      height: '0px',
                    }}
                  >
                    {/* Amount box handle */}
                    <div
                      className="px-2 py-1 rounded-md text-[11px] font-bold text-white shadow-md select-none whitespace-nowrap"
                      style={{
                        backgroundColor: lineColor,
                        cursor: isDragging ? 'ns-resize' : 'pointer',
                        touchAction: 'none',
                      }}
                      onMouseDown={handleDragStart}
                      onTouchStart={handleDragStart}
                      onClick={handleLineClick}
                    >
                      {showExactInput ? (
                        <span className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          $
                          <input
                            ref={exactInputRef}
                            type="text"
                            value={exactInputValue}
                            onChange={(e) => setExactInputValue(e.target.value.replace(/[^0-9]/g, ''))}
                            onKeyDown={handleExactKeyDown}
                            onBlur={handleExactSubmit}
                            className="w-14 bg-white/95 text-slate-900 rounded px-1 text-[11px] font-bold tabular-nums focus:outline-none focus:ring-1 focus:ring-white"
                            placeholder={String(Math.round(budgetedMonthly))}
                          />
                        </span>
                      ) : (
                        formatCurrency(currentDragValue)
                      )}
                    </div>
                    {/* Horizontal line spanning the rest of the width */}
                    <div
                      className="flex-1 border-t-2 border-dashed"
                      style={{
                        borderColor: lineColor,
                        opacity: 0.8,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="bg-slate-50 rounded-lg px-2.5 py-2">
                <p className="text-[10px] text-slate-500">{format(viewMonth, 'MMMM')}</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatCurrency(viewMonthTotal)}
                </p>
                <p className="text-[10px] text-slate-400">
                  {spendingOnlyMode
                    ? `${viewMonthTransactions.length} transactions`
                    : `of ${formatCurrency(currentDragValue)} budget`
                  }
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg px-2.5 py-2">
                <div className="flex items-center gap-1">
                  <p className="text-[10px] text-slate-500">12-Mo Avg</p>
                  {getTrendIcon()}
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {summary ? formatCurrency(summary.average) : '—'}
                </p>
                <p className="text-[10px] text-slate-400">
                  High {summary ? formatCurrency(summary.max) : '—'} · Low {summary ? formatCurrency(summary.min) : '—'}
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
          </>
        )}
      </CardContent>

      <AccountDetailOverlay
        open={showAccountOverlay}
        onOpenChange={setShowAccountOverlay}
        accountId={budget.chart_account_id}
      />
    </Card>
  );
}

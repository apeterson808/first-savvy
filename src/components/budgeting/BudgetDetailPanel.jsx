import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell,
} from 'recharts';
import * as Icons from 'lucide-react';
import { ArrowLeft, ExternalLink, Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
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
}) {
  const navigate = useNavigate();
  const [historicalData, setHistoricalData] = useState(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [dragValue, setDragValue] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showExactInput, setShowExactInput] = useState(false);
  const [exactInputValue, setExactInputValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const chartContainerRef = useRef(null);
  const exactInputRef = useRef(null);

  const categoryData = budget?.chartAccount;
  const IconComponent = categoryData?.icon && Icons[categoryData.icon] ? Icons[categoryData.icon] : Icons.Circle;
  const iconColor = categoryData?.color || '#64748b';

  const baseAmount = parseFloat(budget?.allocated_amount || 0);
  const budgetedMonthly = convertCadence(baseAmount, budget?.cadence || 'monthly', 'monthly');
  const currentDragValue = dragValue !== null ? dragValue : budgetedMonthly;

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
  }, [budget?.id]);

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
      budget: currentDragValue,
    }));
  }, [historicalData, currentDragValue]);

  const yMax = useMemo(() => {
    if (!chartData.length) return 100;
    const maxSpent = Math.max(...chartData.map((d) => d.totalSpent));
    const maxBudget = Math.max(...chartData.map((d) => d.budget));
    const maxVal = Math.max(maxSpent, maxBudget, 0);
    if (maxVal === 0) return 100;
    return Math.ceil(maxVal * 1.15 / 50) * 50;
  }, [chartData]);

  const currentMonthTransactions = useMemo(() => {
    if (!transactions.length || !budget?.chart_account_id) return [];
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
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
  }, [transactions, budget?.chart_account_id, childAccountIds, selectedMonth]);

  const currentMonthTotal = useMemo(() => {
    return currentMonthTransactions.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
  }, [currentMonthTransactions]);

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
        setDragValue(null);
      }
    },
    [onAmountChange, budgetedMonthly]
  );

  const handleDragStart = (e) => {
    if (isSaving) return;
    setIsDragging(true);
    setShowExactInput(false);
    handleDragMove(e);
  };

  const pixelToValue = useCallback(
    (clientY) => {
      if (!chartContainerRef.current) return budgetedMonthly;
      const rect = chartContainerRef.current.getBoundingClientRect();
      const chartHeight = rect.height;
      const relativeY = clientY - rect.top;
      const clampedY = Math.max(0, Math.min(chartHeight, relativeY));
      const ratio = 1 - clampedY / chartHeight;
      return Math.round(ratio * yMax);
    },
    [yMax, budgetedMonthly]
  );

  const handleDragMove = useCallback(
    (e) => {
      if (!chartContainerRef.current) return;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const rawValue = pixelToValue(clientY);
      setDragValue(snapToTen(rawValue));
    },
    [pixelToValue]
  );

  const handleDragEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragValue !== null && dragValue !== Math.round(budgetedMonthly)) {
      handleSaveAmount(dragValue);
    } else {
      setDragValue(null);
    }
  }, [isDragging, dragValue, budgetedMonthly, handleSaveAmount]);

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
    if (isDragging || isSaving) return;
    setShowExactInput(true);
    setExactInputValue(String(Math.round(budgetedMonthly)));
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

  const handleSliderChange = (value) => {
    setDragValue(snapToTen(value[0]));
  };

  const handleSliderCommit = () => {
    if (dragValue !== null && dragValue !== Math.round(budgetedMonthly)) {
      handleSaveAmount(dragValue);
    } else {
      setDragValue(null);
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

  return (
    <Card className="shadow-sm border-slate-200 bg-white">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="flex-shrink-0 p-1 rounded hover:bg-slate-100 transition-colors"
              title="Back to allocation"
            >
              <ArrowLeft className="h-4 w-4 text-slate-500" />
            </button>
            <IconComponent className="h-4 w-4 flex-shrink-0" style={{ color: iconColor }} />
            <p className="text-sm font-semibold text-slate-900 truncate">
              {categoryData?.display_name || 'Category'}
            </p>
          </div>
          <button
            onClick={() => navigate(`/Banking/account/${budget.chart_account_id}`)}
            className="flex-shrink-0 flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 transition-colors px-1"
            title="Open full account details"
          >
            Details
            <ExternalLink className="h-3 w-3" />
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
                style={{ cursor: isDragging ? 'ns-resize' : 'pointer' }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      interval={1}
                      angle={-45}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis
                      domain={[0, yMax]}
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      tickFormatter={(v) => formatCurrency(v)}
                      width={48}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        const overBudget = d.totalSpent > d.budget && d.budget > 0;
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
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Budget</span>
                                <span className="font-medium text-slate-700">{formatCurrency(d.budget)}</span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Transactions</span>
                                <span className="font-medium text-slate-700">{d.transactionCount}</span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="totalSpent" radius={[3, 3, 0, 0]} maxBarSize={28}>
                      {chartData.map((entry, index) => {
                        const overBudget = entry.budget > 0 && entry.totalSpent > entry.budget;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={overBudget ? '#fca5a5' : iconColor}
                            fillOpacity={overBudget ? 0.7 : 0.6}
                          />
                        );
                      })}
                    </Bar>
                    <ReferenceLine
                      y={lineY}
                      stroke={lineColor}
                      strokeWidth={2}
                      style={{ cursor: 'ns-resize' }}
                      onMouseDown={handleDragStart}
                      onTouchStart={handleDragStart}
                      onClick={handleLineClick}
                    />
                  </BarChart>
                </ResponsiveContainer>

                {/* Drag value label */}
                {(isDragging || dragValue !== null) && (
                  <div
                    className="absolute right-2 px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow-md pointer-events-none z-30"
                    style={{
                      backgroundColor: lineColor,
                      top: `${(1 - lineY / yMax) * 100}%`,
                      transform: 'translateY(-50%)',
                    }}
                  >
                    {formatCurrency(currentDragValue)}
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-400 text-center mt-1">
                Drag the line to adjust · Click to enter exact amount
              </p>
            </div>

            {/* Exact amount input */}
            {showExactInput && (
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs text-slate-500">Set budget:</span>
                <div className="flex items-center">
                  <span className="text-xs text-slate-400">$</span>
                  <input
                    ref={exactInputRef}
                    type="text"
                    value={exactInputValue}
                    onChange={(e) => setExactInputValue(e.target.value.replace(/[^0-9]/g, ''))}
                    onKeyDown={handleExactKeyDown}
                    onBlur={handleExactSubmit}
                    className="w-20 text-right border border-slate-300 rounded px-1.5 py-1 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-400"
                    placeholder={String(Math.round(budgetedMonthly))}
                  />
                </div>
                <span className="text-[10px] text-slate-400">/mo · Press Enter</span>
              </div>
            )}

            {/* Slider */}
            <div className="px-1">
              <Slider
                value={[currentDragValue]}
                min={0}
                max={Math.max(yMax, budgetedMonthly * 1.5, 100)}
                step={SNAP_INCREMENT}
                onValueChange={handleSliderChange}
                onValueCommit={handleSliderCommit}
                disabled={isSaving}
                className="mt-1"
              />
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="bg-slate-50 rounded-lg px-2.5 py-2">
                <p className="text-[10px] text-slate-500">This Month</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatCurrency(currentMonthTotal)}
                </p>
                <p className="text-[10px] text-slate-400">
                  of {formatCurrency(currentDragValue)} budget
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
                  {format(selectedMonth, 'MMMM')} Transactions
                </p>
                <div className="flex items-center gap-2">
                  <p className="text-[10px] text-slate-400">
                    {currentMonthTransactions.length} txn{currentMonthTransactions.length !== 1 ? 's' : ''}
                  </p>
                  <span className="text-[10px] text-slate-300">·</span>
                  <p className="text-[10px] font-semibold text-slate-700">
                    {formatCurrency(currentMonthTotal)}
                  </p>
                </div>
              </div>
              {currentMonthTransactions.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  No transactions this month
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                  {currentMonthTransactions.map((t) => (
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
    </Card>
  );
}

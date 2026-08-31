import React, { useState, useEffect, useRef } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Sector } from 'recharts';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion, AnimatePresence } from 'framer-motion';
import { convertCadence } from '@/utils/cadenceUtils';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCurrencyDetailed(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const DEFAULT_COLORS = [
  '#52A5CE',
  '#AACC96',
  '#EF6F3C',
  '#FF7BAC',
  '#EFCE7B',
  '#D3B6D3',
  '#25533F',
  '#F4BEAE',
  '#876029',
  '#B8CEE8',
  '#6D1F42',
  '#AFAB23',
];

function hexToTint(hex, amount = 0.88) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const tint = (channel) =>
    Math.round(channel + (255 - channel) * amount)
      .toString(16)
      .padStart(2, '0');
  return `#${tint(r)}${tint(g)}${tint(b)}`;
}

const MIN_SLICE_FRACTION = 0.03;

function applyMinSliceSize(data) {
  if (data.length === 0) return data;
  const total = data.reduce((sum, d) => sum + d.value, 0);
  if (total <= 0) return data;
  const minValue = total * MIN_SLICE_FRACTION;
  return data.map((d) => ({
    ...d,
    value: Math.max(d.value, minValue),
    isMinBumped: d.value < minValue,
  }));
}

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius - 2}
        outerRadius={outerRadius + 5}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  );
};

const ConfettiParticle = ({ delay, color }) => {
  const angle = Math.random() * Math.PI * 2;
  const distance = 60 + Math.random() * 80;
  const endX = Math.cos(angle) * distance;
  const endY = Math.sin(angle) * distance;

  return (
    <motion.div
      className="absolute w-2 h-2 rounded-full"
      style={{
        backgroundColor: color,
        left: '50%',
        top: '50%',
        marginLeft: -4,
        marginTop: -4,
      }}
      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      animate={{
        x: endX,
        y: endY,
        scale: 0,
        opacity: 0,
        rotate: Math.random() * 720 - 360,
      }}
      transition={{ duration: 1.2, delay, ease: 'easeOut' }}
    />
  );
};

const CONFETTI_COLORS = ['#FFD700', '#FFA500', '#FF6347', '#32CD32', '#1E90FF', '#9370DB', '#FF69B4'];

export default function BudgetAllocationRing({
  budgets,
  spendingByCategory,
  incomeByCategory,
  onHoverChange,
  hoveredCategory,
  totalIncomeActual,
  totalIncomeBudgeted: totalIncomeBudgetedProp,
  totalExpenseActual,
  totalExpenseBudgeted: totalExpenseBudgetedProp,
}) {
  const [activeSegment, setActiveSegment] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [hasShownCelebration, setHasShownCelebration] = useState(false);
  const prevNetRef = useRef(0);

  const incomeBudgets = budgets.filter((b) => b.chartAccount?.class === 'income');
  const expenseBudgets = budgets.filter((b) => b.chartAccount?.class === 'expense');

  const expenseChartData = expenseBudgets
    .map((budget, index) => {
      const budgeted = convertCadence(
        parseFloat(budget.allocated_amount || 0),
        budget.cadence || 'monthly',
        'monthly'
      );
      const spent = spendingByCategory[budget.chart_account_id] || 0;
      const segmentWidth = Math.max(budgeted, spent);
      return {
        name:
          budget.chartAccount?.display_name ||
          budget.chartAccount?.account_detail ||
          'Uncategorized',
        budgeted,
        spent,
        segmentWidth,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        kind: 'expense',
        isOverBudget: spent > budgeted,
      };
    })
    .filter((item) => item.segmentWidth > 0)
    .sort((a, b) => b.segmentWidth - a.segmentWidth);

  const totalExpenseExpanded = expenseChartData.reduce(
    (sum, item) => sum + item.segmentWidth,
    0
  );

  const incomeChartData = incomeBudgets
    .map((budget, index) => {
      const budgeted = convertCadence(
        parseFloat(budget.allocated_amount || 0),
        budget.cadence || 'monthly',
        'monthly'
      );
      const earned = incomeByCategory[budget.chart_account_id] || 0;
      return {
        name:
          budget.chartAccount?.display_name ||
          budget.chartAccount?.account_detail ||
          'Uncategorized',
        budgeted,
        earned,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        kind: 'income',
      };
    })
    .filter((item) => item.budgeted > 0)
    .sort((a, b) => b.budgeted - a.budgeted);

  const totalIncomeBudgeted = incomeBudgets.reduce((sum, budget) => {
    const budgeted = convertCadence(
      parseFloat(budget.allocated_amount || 0),
      budget.cadence || 'monthly',
      'monthly'
    );
    return sum + budgeted;
  }, 0);

  const netBudget = totalIncomeBudgetedProp - totalExpenseBudgetedProp;
  const isFullyBalanced = totalIncomeBudgetedProp > 0 && netBudget >= 0;

  useEffect(() => {
    if (isFullyBalanced && prevNetRef.current < 0 && !hasShownCelebration) {
      setShowCelebration(true);
      setHasShownCelebration(true);
      setTimeout(() => setShowCelebration(false), 2000);
    }
    if (!isFullyBalanced) {
      setHasShownCelebration(false);
    }
    prevNetRef.current = netBudget;
  }, [isFullyBalanced, hasShownCelebration, netBudget]);

  const expenseRingData = applyMinSliceSize(
    expenseChartData.map((item) => ({
      name: item.name,
      value: item.segmentWidth,
      color: item.color,
      budgeted: item.budgeted,
      spent: item.spent,
      kind: 'expense',
      isOverBudget: item.isOverBudget,
    }))
  );

  const incomeRingData = applyMinSliceSize(
    incomeChartData.map((item) => ({
      name: item.name,
      value: item.budgeted,
      color: item.color,
      budgeted: item.budgeted,
      spent: item.earned,
      kind: 'income',
      isOverBudget: false,
    }))
  );

  const expenseActualData = expenseChartData.map((item) => ({
    name: item.name,
    value: Math.min(item.spent, item.segmentWidth),
    color: item.color,
  }));

  const incomeActualData = incomeChartData.map((item) => ({
    name: item.name,
    value: Math.min(item.earned, item.budgeted),
    color: item.color,
  }));

  useEffect(() => {
    if (onHoverChange) {
      onHoverChange(activeSegment || null);
    }
  }, [activeSegment, onHoverChange]);

  const hasData = expenseRingData.length > 0 || incomeRingData.length > 0;

  const activeItem = activeSegment || hoveredCategory;

  const expenseActiveIndex =
    activeSegment?.kind === 'expense'
      ? expenseRingData.findIndex((d) => d.name === activeSegment.name)
      : null;
  const incomeActiveIndex =
    activeSegment?.kind === 'income'
      ? incomeRingData.findIndex((d) => d.name === activeSegment.name)
      : null;

  if (!hasData) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
            Allocation Overview
          </p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center justify-center h-48 text-sm text-slate-400">
            Add budget categories to see allocation
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
            Allocation Overview
          </p>
          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full border border-slate-300 bg-white" />
              Income
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300" />
              Expenses
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-col">
          <div className="h-[240px] relative" onMouseLeave={() => setActiveSegment(null)}>
            {/* Gold background ring when income covers expenses */}
            <AnimatePresence>
              {isFullyBalanced && (
                <motion.div
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                >
                  <motion.div
                    className="rounded-full"
                    style={{
                      width: 130,
                      height: 130,
                      background: 'rgba(255, 193, 7, 0.35)',
                    }}
                    animate={
                      showCelebration
                        ? { scale: [1, 1.08, 1], opacity: [0.35, 0.7, 0.5] }
                        : { scale: 1, opacity: 0.5 }
                    }
                    transition={
                      showCelebration
                        ? { duration: 0.6, repeat: 3, ease: 'easeInOut' }
                        : { duration: 0.3 }
                    }
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                {/* Expense ring (outer) — budgeted/tinted */}
                <Pie
                  data={expenseRingData}
                  cx="50%"
                  cy="50%"
                  innerRadius={72}
                  outerRadius={95}
                  paddingAngle={2}
                  cornerRadius={4}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  activeIndex={expenseActiveIndex ?? undefined}
                  activeShape={renderActiveShape}
                  onMouseEnter={(_, index) => setActiveSegment(expenseRingData[index])}
                >
                  {expenseRingData.map((entry, index) => (
                    <Cell
                      key={`expense-${index}`}
                      fill={hexToTint(entry.color)}
                      opacity={
                        activeSegment === null || activeSegment.name === entry.name
                          ? 1
                          : 0.35
                      }
                      stroke={entry.isOverBudget ? '#ef4444' : 'none'}
                      strokeWidth={entry.isOverBudget ? 2 : 0}
                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    />
                  ))}
                </Pie>

                {/* Expense ring — actual spent fill */}
                <Pie
                  data={expenseActualData}
                  cx="50%"
                  cy="50%"
                  innerRadius={72}
                  outerRadius={95}
                  paddingAngle={2}
                  cornerRadius={4}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  onMouseEnter={(_, index) => setActiveSegment(expenseRingData[index])}
                >
                  {expenseActualData.map((entry, index) => (
                    <Cell
                      key={`expense-actual-${index}`}
                      fill={entry.color}
                      opacity={
                        activeSegment === null || activeSegment.name === entry.name
                          ? 1
                          : 0.35
                      }
                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    />
                  ))}
                </Pie>

                {/* Income ring (inner) — budgeted/tinted */}
                <Pie
                  data={incomeRingData}
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={61}
                  paddingAngle={2}
                  cornerRadius={4}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  activeIndex={incomeActiveIndex ?? undefined}
                  activeShape={renderActiveShape}
                  onMouseEnter={(_, index) => setActiveSegment(incomeRingData[index])}
                >
                  {incomeRingData.map((entry, index) => (
                    <Cell
                      key={`income-${index}`}
                      fill={hexToTint(entry.color)}
                      opacity={
                        activeSegment === null || activeSegment.name === entry.name
                          ? 1
                          : 0.35
                      }
                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    />
                  ))}
                </Pie>

                {/* Income ring — actual earned fill */}
                <Pie
                  data={incomeActualData}
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={61}
                  paddingAngle={2}
                  cornerRadius={4}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  onMouseEnter={(_, index) => setActiveSegment(incomeRingData[index])}
                >
                  {incomeActualData.map((entry, index) => (
                    <Cell
                      key={`income-actual-${index}`}
                      fill={entry.color}
                      opacity={
                        activeSegment === null || activeSegment.name === entry.name
                          ? 1
                          : 0.35
                      }
                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Center label */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {/* Confetti */}
              <AnimatePresence>
                {showCelebration &&
                  [...Array(30)].map((_, i) => (
                    <ConfettiParticle
                      key={i}
                      delay={i * 0.02}
                      color={CONFETTI_COLORS[i % CONFETTI_COLORS.length]}
                    />
                  ))}
              </AnimatePresence>

              <div className="text-center relative z-10">
                {activeItem ? (
                  <>
                    <p className="text-lg font-semibold text-slate-900">
                      {formatCurrency(activeItem.spent)}
                    </p>
                    <p
                      className="text-xs font-medium truncate max-w-[110px]"
                      style={{ color: activeItem.color }}
                    >
                      {activeItem.name}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      of {formatCurrency(activeItem.budgeted)}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-semibold text-slate-900">
                      {formatCurrency(totalIncomeBudgetedProp)}
                    </p>
                    <p className="text-[10px] text-slate-500">Income Budget</p>
                    <p className="text-sm font-semibold text-slate-700 mt-1">
                      {formatCurrency(totalExpenseBudgetedProp)}
                    </p>
                    <p className="text-[10px] text-slate-500">Expense Budget</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="w-full mt-2 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Income</span>
              <span className="font-medium text-slate-700">
                {formatCurrency(totalIncomeBudgetedProp)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Expenses</span>
              <span className="font-medium text-slate-700">
                -{formatCurrency(totalExpenseBudgetedProp)}
              </span>
            </div>
            <div className="flex justify-between border-t pt-1.5">
              <span className="text-slate-500">Net</span>
              <span
                className={`font-semibold ${
                  netBudget >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {netBudget >= 0 ? '+' : ''}
                {formatCurrency(netBudget)}
              </span>
            </div>
          </div>

          {/* Hover detail line */}
          <div className="mt-2 flex items-center gap-2 min-h-[20px]">
            {activeItem ? (
              <>
                <div
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: activeItem.color }}
                />
                <span className="text-sm font-medium text-slate-900 truncate">
                  {activeItem.name}
                </span>
                <span className="text-sm tabular-nums text-slate-500 whitespace-nowrap">
                  {formatCurrencyDetailed(activeItem.spent)} of{' '}
                  {formatCurrencyDetailed(activeItem.budgeted)}
                </span>
                <span
                  className={`text-sm font-semibold tabular-nums whitespace-nowrap ${
                    activeItem.budgeted - activeItem.spent >= 0
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}
                >
                  {activeItem.budgeted - activeItem.spent >= 0
                    ? `${formatCurrency(activeItem.budgeted - activeItem.spent)} left`
                    : `${formatCurrency(
                        Math.abs(activeItem.budgeted - activeItem.spent)
                      )} over`}
                </span>
              </>
            ) : (
              <span
                className={`text-sm font-semibold ${
                  totalExpenseBudgetedProp - totalExpenseActual >= 0
                    ? 'text-green-600'
                    : 'text-red-600'
                }`}
              >
                {totalExpenseBudgetedProp - totalExpenseActual >= 0
                  ? `${formatCurrency(
                      totalExpenseBudgetedProp - totalExpenseActual
                    )} left to spend this month`
                  : `${formatCurrency(
                      Math.abs(totalExpenseBudgetedProp - totalExpenseActual)
                    )} over budget`}
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}


export default BudgetAllocationRing
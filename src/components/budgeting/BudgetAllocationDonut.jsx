import React, { useState, useEffect, useRef } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Sector, PolarAngleAxis } from 'recharts';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useAuth } from '@/contexts/AuthContext';
import { getUserChartOfAccounts } from '@/api/chartOfAccounts';
import { convertCadence } from '@/utils/cadenceUtils';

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
  '#AFAB23'
];

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius - 2}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  );
};



// Confetti particle component
const ConfettiParticle = ({ delay, color, startX, startY }) => {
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
        marginTop: -4
      }}
      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      animate={{ 
        x: endX, 
        y: endY, 
        scale: 0,
        opacity: 0,
        rotate: Math.random() * 720 - 360
      }}
      transition={{ 
        duration: 1.2, 
        delay: delay,
        ease: "easeOut"
      }}
    />
  );
};

const CONFETTI_COLORS = ['#FFD700', '#FFA500', '#FF6347', '#32CD32', '#1E90FF', '#9370DB', '#FF69B4'];

export default function BudgetAllocationDonut({ budgets, groups, totalIncome }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [hasShownCelebration, setHasShownCelebration] = useState(false);
  const prevPercentRef = useRef(0);
  const { user } = useAuth();

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chart-accounts', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const accounts = await getUserChartOfAccounts(user.id);
      return accounts.filter(a => a.level === 3);
    },
    enabled: !!user
  });

  const getChartAccount = (id) => chartAccounts.find(c => c.id === id);

  const getBudgetColor = (budget, index) => {
    if (budget.chartAccount?.color) return budget.chartAccount.color;
    const chartAccount = getChartAccount(budget.chart_account_id);
    if (chartAccount?.color) return chartAccount.color;
    return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
  };

  // Filter to only parent expense budgets (exclude children)
  const parentExpenseBudgets = budgets.filter(b => b.chartAccount?.class === 'expense' && !b.chartAccount?.parent_account_id && b.is_active && b.chartAccount?.is_active !== false);

  // Calculate total allocated (convert all amounts to monthly for fair comparison)
  const totalAllocated = parentExpenseBudgets.reduce((sum, b) => {
    const monthlyAmount = convertCadence(parseFloat(b.allocated_amount || 0), b.cadence || 'monthly', 'monthly');
    return sum + monthlyAmount;
  }, 0);
  const remaining = totalIncome > 0 ? Math.max(0, totalIncome - totalAllocated) : 0;

  // Build chart data
  const chartData = parentExpenseBudgets.map((budget, index) => ({
    name: budget.chartAccount?.display_name || budget.chartAccount?.account_detail || 'Unnamed',
    value: convertCadence(parseFloat(budget.allocated_amount || 0), budget.cadence || 'monthly', 'monthly'),
    color: getBudgetColor(budget, index)
  }));

  // Add remaining slice if there's unallocated income
  if (totalIncome > 0 && remaining > 0) {
    chartData.push({
      name: 'Unallocated',
      value: remaining,
      color: '#e2e8f0'
    });
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD', 
      minimumFractionDigits: 0, 
      maximumFractionDigits: 0 
    }).format(amount);
  };

  const percentAllocated = totalIncome > 0 ? Math.round((totalAllocated / totalIncome) * 100) : (totalAllocated > 0 ? 100 : 0);

  // Trigger celebration when hitting 100%
  useEffect(() => {
    if (percentAllocated >= 100 && prevPercentRef.current < 100 && !hasShownCelebration) {
      setShowCelebration(true);
      setHasShownCelebration(true);
      setTimeout(() => setShowCelebration(false), 2000);
    }
    if (percentAllocated < 100) {
      setHasShownCelebration(false);
    }
    prevPercentRef.current = percentAllocated;
  }, [percentAllocated, hasShownCelebration]);

  // Get active item info
  const activeItem = activeIndex !== null ? chartData[activeIndex] : null;
  
  const isFullyAllocated = percentAllocated >= 100;

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{totalIncome > 0 ? 'Income Allocation' : 'Expense Breakdown'}</p>
      </CardHeader>
      <CardContent className="pt-0">
        {totalAllocated === 0 && totalIncome === 0 ? (
          <div className="flex items-center justify-center h-48 text-sm text-slate-400">
            Add budget categories to see allocation
          </div>
        ) : (
                        <div className="flex flex-col">
                          <div className="h-[240px] relative" onMouseLeave={() => setActiveIndex(null)}>
                                            {/* Gold background ring - appears at 100% */}
                                            <AnimatePresence>
                                              {isFullyAllocated && (
                                                <motion.div
                                                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                                                  initial={{ opacity: 0, scale: 0.8 }}
                                                  animate={{ opacity: 1, scale: 1 }}
                                                  exit={{ opacity: 0, scale: 0.8 }}
                                                >
                                                  <motion.div
                                                    className="rounded-full"
                                                    style={{
                                                      width: 164,
                                                      height: 164,
                                                      background: 'rgba(255, 193, 7, 0.5)',
                                                    }}
                                                    animate={showCelebration ? {
                                                      scale: [1, 1.08, 1],
                                                      opacity: [0.5, 1, 0.7],
                                                    } : { scale: 1, opacity: 0.7 }}
                                                    transition={showCelebration ? {
                                                      duration: 0.6,
                                                      repeat: 3,
                                                      ease: "easeInOut"
                                                    } : { duration: 0.3 }}
                                                  />
                                                </motion.div>
                                              )}
                                            </AnimatePresence>

                                                                          <ResponsiveContainer width="100%" height="100%">
                                                                            <PieChart>
                                                                              <Pie
                                  data={chartData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={78}
                                  outerRadius={95}
                                  paddingAngle={2}
                                  cornerRadius={5}
                                  dataKey="value"
                                  startAngle={90}
                                  endAngle={-270}
                                  activeIndex={activeIndex}
                                  activeShape={renderActiveShape}
                                  onMouseEnter={(_, index) => setActiveIndex(index)}
                                  onMouseLeave={() => setActiveIndex(null)}
                                >
                                  {chartData.map((entry, index) => (
                                    <Cell 
                                      key={`cell-${index}`} 
                                      fill={entry.color}
                                      opacity={activeIndex === null || activeIndex === index ? 1 : 0.4}
                                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                                    />
                                  ))}
                                </Pie>
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                              {/* Confetti */}
                                              <AnimatePresence>
                                                {showCelebration && (
                                                  <>
                                                    {[...Array(30)].map((_, i) => (
                                                      <ConfettiParticle 
                                                        key={i} 
                                                        delay={i * 0.02} 
                                                        color={CONFETTI_COLORS[i % CONFETTI_COLORS.length]}
                                                      />
                                                    ))}
                                                  </>
                                                )}
                                              </AnimatePresence>

                                              <div className="text-center relative z-10">
                                                {activeItem ? (
                                                  <>
                                                    <p className="text-lg font-semibold text-slate-900">{formatCurrency(activeItem.value)}</p>
                                                    <p className="text-xs font-medium capitalize truncate max-w-[100px]" style={{ color: activeItem.color }}>{activeItem.name}</p>
                                                    <p className="text-[10px] text-slate-500">{totalIncome > 0 ? ((activeItem.value / totalIncome) * 100).toFixed(1) : ((activeItem.value / totalAllocated) * 100).toFixed(1)}%</p>
                                                  </>
                                                ) : isFullyAllocated ? (
                                                  <motion.div
                                                    initial={showCelebration ? { scale: 0.5, opacity: 0 } : false}
                                                    animate={{ scale: 1, opacity: 1 }}
                                                    transition={{ delay: 0.3, type: "spring" }}
                                                  >
                                                    <p className="text-xs font-semibold text-amber-600">Fully Allocated!</p>
                                                  </motion.div>
                                                ) : (
                                                  <>
                                                    <p className="text-lg font-semibold text-slate-900">{formatCurrency(totalAllocated)}</p>
                                                    <p className="text-[10px] text-slate-500">{percentAllocated}% Allocated</p>
                                                  </>
                                                )}
                                              </div>
                                            </div>
                          </div>

                          {/* Summary */}
                          <div className="w-full mt-2 space-y-1.5 text-xs">
                            {totalIncome > 0 ? (
                              <>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Income</span>
                                  <span className="font-medium text-slate-700">{formatCurrency(totalIncome)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Expenses</span>
                                  <span className="font-medium text-slate-700">-{formatCurrency(totalAllocated)}</span>
                                </div>
                                <div className="flex justify-between border-t pt-1.5">
                                  <span className="text-slate-500">Remaining</span>
                                  <span className={`font-semibold ${remaining > 0 ? 'text-green-600' : 'text-slate-700'}`}>
                                    {formatCurrency(remaining)}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Total Budgeted</span>
                                  <span className="font-medium text-slate-700">{formatCurrency(totalAllocated)}</span>
                                </div>
                                <div className="flex justify-between border-t pt-1.5">
                                  <span className="text-slate-500">Categories</span>
                                  <span className="font-medium text-slate-700">{parentExpenseBudgets.length}</span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}
      </CardContent>
    </Card>
  );
}
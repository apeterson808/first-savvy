import React, { useState, useEffect, useRef } from 'react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Customized, ComposedChart } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import AccountDropdown from '../components/common/AccountDropdown';
import TimeRangeDropdown from '../components/common/TimeRangeDropdown';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowUp, Plus, AlertCircle, CheckCircle, Sparkles } from 'lucide-react';
import * as Icons from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from './utils';
import { format, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, startOfDay, endOfDay, addDays, startOfYear, subDays, startOfQuarter, endOfQuarter, subQuarters, subYears, startOfYear as getStartOfYear, getDate, getDaysInMonth } from 'date-fns';
import CreditScoreCard from '../components/dashboard/CreditScoreCard';
import RecentTransactionsCard from '../components/dashboard/RecentTransactionsCard';
import AnimatedProgressBar from '../components/dashboard/AnimatedProgressBar';
import SpendingAverageBar from '../components/dashboard/SpendingAverageBar';
import FamilyConnectionsCard from '../components/dashboard/FamilyConnectionsCard';
import HouseholdSummaryCard from '../components/dashboard/HouseholdSummaryCard';
import CalendarCard from '../components/dashboard/CalendarCard';
import PlaidLinkModal from '../components/banking/PlaidLinkModal';
import ChildDashboard from '../components/dashboard/ChildDashboard';
import RetirementSettingsModal from '../components/dashboard/RetirementSettingsModal';
import NetWorthChart from '../components/networth/NetWorthChart';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { getRetirementSettings } from '@/api/retirementSettings';

import { getUserChartOfAccounts, getDisplayName, getHouseholdChartOfAccounts } from '@/api/chartOfAccounts';
import { useBudgetData } from '@/hooks/useBudgetData';
import { convertCadence } from '@/utils/cadenceUtils';
import { useIsMobile } from '@/hooks/use-mobile';
import { getViewPreferences } from '@/api/viewPreferences';

export default function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeProfile, viewingChildProfile } = useProfile();
  const { isFamilyMode, isMoneyPlan } = usePlanMode();
  const isMobile = useIsMobile();
  const [selectedAccount, setSelectedAccount] = useState('all');
  const [chartView, setChartView] = useState('networth');
  const [timeRange, setTimeRange] = useState('ytd');
  const [plaidOpen, setPlaidOpen] = useState(false);
  const [retirementModalOpen, setRetirementModalOpen] = useState(false);
  const [isLoggedInAsChild, setIsLoggedInAsChild] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState(null);
  const [retirementSettings, setRetirementSettings] = useState(null);

  const { budgets: budgetData, spendingWithChildren, spendingByCategory, categories: budgetCategories } = useBudgetData();

  const { data: budgetingPrefs } = useQuery({
    queryKey: ['view-prefs', 'budgeting', activeProfile?.id],
    queryFn: async () => {
      const { data } = await getViewPreferences(activeProfile.id, 'budgeting');
      return data || {};
    },
    enabled: !!activeProfile?.id,
    staleTime: 10000,
  });
  const spendingOnlyMode = budgetingPrefs?.spendingOnlyMode === true;

  const handleChartPointClick = (data) => {
    if ((chartView === 'spending' || chartView === 'balance') && data?.fullDate) {
      const clickedDate = format(data.fullDate, 'yyyy-MM-dd');
      navigate(`${createPageUrl('Banking')}?tab=transactions&date=${clickedDate}&account=${selectedAccount}`);
    }
  };

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', 'posted', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Transaction.filter({ status: 'posted' }, '-date,id', 10000),
    enabled: !!activeProfile?.id,
    staleTime: 30000
  });

  const { data: assets = [] } = useQuery({
    queryKey: ['assets', activeProfile?.id],
    queryFn: () => getHouseholdChartOfAccounts('asset'),
    enabled: !!activeProfile?.id
  });

  const { data: liabilities = [] } = useQuery({
    queryKey: ['liabilities', activeProfile?.id],
    queryFn: () => getHouseholdChartOfAccounts('liability'),
    enabled: !!activeProfile?.id
  });

  const { data: chartAccounts = [] } = useQuery({
    queryKey: ['chart-accounts', activeProfile?.id],
    queryFn: async () => {
      const accounts = await getUserChartOfAccounts(activeProfile.id);
      return accounts.filter(a => a.level === 3);
    },
    enabled: !!activeProfile?.id,
    staleTime: 30000,
    refetchOnMount: true
  });

  const getChartAccountById = (id) => chartAccounts.find(c => c.id === id);

  const bankAccounts = [
    ...assets.filter(acc => ['checking_account', 'savings_account', 'Checking', 'Savings'].includes(acc.account_detail)),
    ...liabilities.filter(acc => acc.account_type === 'credit_card' || acc.account_type === 'Credit Card')
  ];

  useEffect(() => {
    const checkChildProfile = async () => {
      if (!user?.id) return;
      const { data: childProfile } = await firstsavvy
        .from('child_profiles')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();
      setIsLoggedInAsChild(!!childProfile);
    };

    checkChildProfile();
  }, [user]);


  useEffect(() => {
    if (!user?.id) return;
    const load = async () => {
      try {
        const { data: prof } = await firstsavvy
          .from('user_settings')
          .select('date_of_birth')
          .eq('id', user.id)
          .maybeSingle();
        if (prof?.date_of_birth) setDateOfBirth(prof.date_of_birth);
        const rs = await getRetirementSettings(user.id);
        if (rs) setRetirementSettings(rs);
      } catch { /* non-fatal */ }
    };
    load();
  }, [user?.id, retirementModalOpen]);

  const totalAssets = assets.filter(a => a.is_active !== false).reduce((sum, asset) => sum + (asset.current_balance || 0), 0);
  const totalLiabilities = liabilities.filter(l => l.is_active !== false).reduce((sum, liability) => sum + (liability.current_balance || 0), 0);
  const netWorth = totalAssets - totalLiabilities;

  const avgMonthlySavings = (() => {
    if (transactions.length === 0) return 2000;
    const recentMonths = 3;
    const cutoff = format(subMonths(new Date(), recentMonths), 'yyyy-MM-dd');
    const recent = transactions.filter(t => t.date >= cutoff);
    const income = recent.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = recent.filter(t => t.type === 'expense').reduce((s, t) => s + Math.abs(t.amount), 0);
    return Math.max(0, Math.round((income - expenses) / recentMonths));
  })();

  const budgetUtilization = budgetData
    .filter(b => b.chartAccount?.class === 'expense')
    .map(budget => {
      const categoryData = budget.chartAccount;
      const budgetedAmount = convertCadence(
        parseFloat(budget.allocated_amount || 0),
        budget.cadence || 'monthly',
        'monthly'
      );
      const spent = spendingWithChildren(budget.chart_account_id);
      const percentage = budgetedAmount > 0 ? (spent / budgetedAmount) * 100 : 0;

      const isOverBudget = percentage >= 100;
      const isNearLimit = percentage >= 75 && percentage < 100;

      let progressColor, bgColor;

      if (isOverBudget) {
        progressColor = 'rgba(254, 202, 202, 0.85)';
        bgColor = '#f8fafc';
      } else if (isNearLimit) {
        progressColor = 'rgba(254, 243, 199, 0.85)';
        bgColor = '#f8fafc';
      } else {
        progressColor = 'rgba(220, 252, 231, 0.85)';
        bgColor = '#f8fafc';
      }

      return {
        categoryName: categoryData?.display_name || 'Unknown',
        icon: categoryData?.icon || 'Circle',
        spent,
        limit: budgetedAmount,
        percentage,
        progressColor,
        bgColor
      };
    })
    .filter(item => item.limit > 0)
    .sort((a, b) => b.percentage - a.percentage);

  const topSpendingCategories = React.useMemo(() => {
    if (!spendingOnlyMode) return [];
    const now = new Date();
    const currentDayOfMonth = getDate(now);

    // 6-month prorated average per expense category (top-level only)
    const expenseCats = budgetCategories.filter(
      c => c.class === 'expense' && c.is_active !== false && !c.parent_account_id
    );

    const averages = {};
    expenseCats.forEach(category => {
      const childCategories = budgetCategories.filter(c => c.parent_account_id === category.id);
      const relevantIds = [category.id, ...childCategories.map(c => c.id)];
      const categoryTransactions = transactions.filter(
        t => relevantIds.includes(t.category_account_id) && t.status === 'posted' && t.type !== 'transfer'
      );
      if (categoryTransactions.length === 0) { averages[category.id] = 0; return; }
      const partialTotals = [];
      for (let i = 1; i <= 6; i++) {
        const targetDate = subMonths(now, i);
        const targetMonth = targetDate.getMonth();
        const targetYear = targetDate.getFullYear();
        const daysInTargetMonth = getDaysInMonth(targetDate);
        const cutoffDay = Math.min(currentDayOfMonth, daysInTargetMonth);
        let monthTotal = 0;
        categoryTransactions.forEach(t => {
          if (!t.date) return;
          const tDate = new Date(t.date);
          if (isNaN(tDate.getTime())) return;
          if (tDate.getFullYear() === targetYear && tDate.getMonth() === targetMonth && tDate.getDate() <= cutoffDay) {
            monthTotal += Math.abs(t.amount);
          }
        });
        if (monthTotal > 0) partialTotals.push(monthTotal);
      }
      averages[category.id] = partialTotals.length > 0
        ? partialTotals.reduce((s, a) => s + a, 0) / partialTotals.length
        : 0;
    });

    return expenseCats
      .map(category => {
        const spent = spendingWithChildren(category.id);
        if (spent <= 0) return null;
        const average = averages[category.id] || 0;
        const overBy = spent - average;
        return {
          categoryName: category.display_name || 'Unknown',
          icon: category.icon || 'Circle',
          color: category.color,
          spent,
          average,
          overBy,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.overBy - a.overBy)
      .slice(0, 7);
  }, [spendingOnlyMode, budgetCategories, transactions, spendingWithChildren]);

  const upcomingBills = [];

  if (isLoggedInAsChild) {
    return <ChildDashboard />;
  }

  const showChildDash = !!(viewingChildProfile && viewingChildProfile.loginType === 'parent-selected');
  const showMainDash = !showChildDash;
  const showFamilyDashboard = showMainDash && isFamilyMode;

  if (showFamilyDashboard) {
    return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <HouseholdSummaryCard />

        <FamilyConnectionsCard />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card
              className="shadow-sm border-slate-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer"
              onClick={() => navigate('/tasks')}
            >
              <CardContent className="pt-5 pb-5 px-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                  <Icons.ListTodo className="w-6 h-6 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">Tasks</p>
                  <p className="text-xs text-slate-500 mt-0.5">Assign chores and track completions</p>
                </div>
              </CardContent>
            </Card>

            <Card
              className="shadow-sm border-slate-200 hover:shadow-md hover:border-amber-300 transition-all cursor-pointer"
              onClick={() => navigate('/calendar')}
            >
              <CardContent className="pt-5 pb-5 px-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Icons.Calendar className="w-6 h-6 text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">Calendar</p>
                  <p className="text-xs text-slate-500 mt-0.5">Family events, meals, and trips</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {isMoneyPlan && (
            <button
              onClick={() => navigate('/upgrade')}
              className="w-full bg-white border border-slate-200 rounded-xl p-5 text-left transition-all hover:shadow-md hover:border-slate-300"
            >
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                  <Icons.Sparkles className="w-6 h-6 text-slate-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">First Savvy Money</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Budgeting, accounts, net worth and more — you already have access, you're just previewing Family Mode.
                  </p>
                </div>
                <span className="text-sm font-medium text-[#2b8179] shrink-0">Back to Money Mode</span>
              </div>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <DashKeepAlive visible={showChildDash}><ChildDashboard /></DashKeepAlive>
      <DashKeepAlive visible={showMainDash}>
        {(visibilityCount) => (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      <div className="flex flex-col lg:flex-row gap-3">
        {/* Left Column - Chart & Transactions */}
        <div className="flex-[2] space-y-3">
          {/* Main Chart Card */}
          <Card className="shadow-sm border-slate-200">
            <CardContent className="pt-2 pb-2 px-4">
              <NetWorthChart visibilityCount={visibilityCount} showViewToggle linkToNetWorth height={298} />
            </CardContent>
          </Card>

          {/* Family card — mobile only */}
          <div className="lg:hidden">
            <FamilyConnectionsCard />
          </div>

          {/* Two-column section below chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Recent Transactions */}
            <RecentTransactionsCard />

            {/* Top Utilized Budgets */}
            <Card className="shadow-sm border-slate-200 flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4 px-4 shrink-0">
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  {spendingOnlyMode ? 'Top Spending Categories' : 'Top Utilized Budgets'}
                </p>
                <Button
                  variant="link"
                  className="text-xs p-0 h-auto text-sky-blue"
                  onClick={() => navigate(createPageUrl('Budgeting'))}
                >
                  View all
                </Button>
              </CardHeader>
              <CardContent className="px-4 pb-4 flex-1 overflow-hidden">
                {(() => {
                  if (spendingOnlyMode) {
                    return topSpendingCategories.length > 0 ? (
                      <div className="space-y-2 h-full overflow-y-auto">
                        {topSpendingCategories.map((item, index) => (
                          <SpendingAverageBar key={index} item={item} />
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-8 px-4">
                        <div className="w-12 h-12 bg-light-blue/20 rounded-full flex items-center justify-center mb-3">
                          <Sparkles className="w-6 h-6 text-sky-blue" />
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 mb-1">No Spending Yet</h3>
                        <p className="text-xs text-slate-600 text-center mb-4 max-w-[200px]">
                          Record transactions to see your top spending categories
                        </p>
                        <div className="flex flex-col gap-2 w-full">
                          <Button
                            onClick={() => navigate(createPageUrl('Budgeting'))}
                            className="w-full h-8 text-xs bg-primary hover:bg-primary/90"
                            size="sm"
                          >
                            <Sparkles className="w-3 h-3 mr-1.5" />
                            View Spending
                          </Button>
                        </div>
                      </div>
                    );
                  }
                  return budgetUtilization.length > 0 ? (
                  <div className="space-y-2 h-full overflow-y-auto">
                    {budgetUtilization.slice(0, 7).map((item, index) => (
                      <AnimatedProgressBar key={index} item={item} />
                    ))}
                  </div>
                  ) : (
                  <div className="flex flex-col items-center justify-center py-8 px-4">
                    <div className="w-12 h-12 bg-light-blue/20 rounded-full flex items-center justify-center mb-3">
                      <Sparkles className="w-6 h-6 text-sky-blue" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-1">No Budget Yet</h3>
                    <p className="text-xs text-slate-600 text-center mb-4 max-w-[200px]">
                      {transactions.length > 0
                        ? "Create a budget from your spending history"
                        : "Start tracking your spending with a budget"
                      }
                    </p>
                    <div className="flex flex-col gap-2 w-full">
                      <Button
                        onClick={() => navigate(createPageUrl('Budgeting'))}
                        className="w-full h-8 text-xs bg-primary hover:bg-primary/90"
                        size="sm"
                      >
                        <Sparkles className="w-3 h-3 mr-1.5" />
                        Set Up Budget
                      </Button>
                    </div>
                  </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Column - Credit Score, Family, Calendar */}
        <div className="flex flex-col gap-3 w-full lg:w-1/3 lg:max-w-none">
          <HouseholdSummaryCard />
          <CreditScoreCard />

          {/* Family Connections Card — hidden on mobile, shown via inline slot above */}
          <div className="hidden md:block">
            <FamilyConnectionsCard />
          </div>

          <CalendarCard />
        </div>
      </div>

      <PlaidLinkModal
        open={plaidOpen}
        onOpenChange={setPlaidOpen}
      />

      <RetirementSettingsModal
        open={retirementModalOpen}
        onClose={() => setRetirementModalOpen(false)}
        dateOfBirth={dateOfBirth}
        currentNetWorth={netWorth}
        avgMonthlySavings={avgMonthlySavings}
      />
    </div>
        )}
      </DashKeepAlive>
    </>
  );
}

function DashKeepAlive({ visible, children }) {
  const [mounted, setMounted] = useState(visible);
  const [visibilityCount, setVisibilityCount] = useState(visible ? 1 : 0);
  const prevVisible = useRef(visible);
  useEffect(() => {
    if (visible && !mounted) setMounted(true);
    if (visible && !prevVisible.current) setVisibilityCount(c => c + 1);
    prevVisible.current = visible;
  }, [visible, mounted]);
  if (!mounted) return null;
  return (
    <div style={{ display: visible ? undefined : 'none' }}>
      {typeof children === 'function' ? children(visibilityCount) : children}
    </div>
  );
}

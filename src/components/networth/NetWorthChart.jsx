import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AreaChart, Area, BarChart, Bar, ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Customized } from 'recharts';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowUp } from 'lucide-react';
import { format, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, startOfDay, endOfDay, subDays, startOfYear, startOfQuarter, subQuarters, subYears, addDays } from 'date-fns';
import { getHouseholdChartOfAccounts } from '@/api/chartOfAccounts';
import { getRetirementSettings } from '@/api/retirementSettings';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { useIsMobile } from '@/hooks/use-mobile';
import RetirementSettingsModal from '@/components/dashboard/RetirementSettingsModal';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/pages/utils';

/**
 * Standalone net worth chart component.
 * Used on both the Dashboard and the Net Worth page.
 *
 * Props:
 *   filteredAssets   - optional pre-filtered asset accounts (pass to scope the chart to a specific owner)
 *   filteredLiabilities - optional pre-filtered liability accounts
 *   showViewToggle   - show Net Worth / Spending / In/Out / Balance tabs (default true on dashboard)
 *   linkToNetWorth   - show "View details →" link (default true on dashboard)
 *   height           - chart height in px (default 298)
 */
export default function NetWorthChart({
  filteredAssets,
  filteredLiabilities,
  showViewToggle = true,
  linkToNetWorth = false,
  height = 298,
  visibilityCount = 0,
}) {
  const { user } = useAuth();
  const { activeProfile } = useProfile();
  const isMobile = useIsMobile();

  const [chartView, setChartView] = useState('networth');
  const [timeRange, setTimeRange] = useState('ytd');
  const [retirementModalOpen, setRetirementModalOpen] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState(null);
  const [retirementSettings, setRetirementSettings] = useState(null);
  const [chartRenderKey, setChartRenderKey] = useState(0);
  const isFirstRender = useRef(true);
  const prevVisibilityCount = useRef(visibilityCount);

  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    setChartRenderKey(k => k + 1);
  }, [chartView, timeRange]);

  useEffect(() => {
    if (prevVisibilityCount.current === visibilityCount) return;
    prevVisibilityCount.current = visibilityCount;
    const id = requestAnimationFrame(() => setChartRenderKey(k => k + 1));
    return () => cancelAnimationFrame(id);
  }, [visibilityCount]);

  const { data: allAssets = [] } = useQuery({
    queryKey: ['assets', activeProfile?.id],
    queryFn: () => getHouseholdChartOfAccounts('asset'),
    enabled: !!activeProfile?.id && !filteredAssets,
  });

  const { data: allLiabilities = [] } = useQuery({
    queryKey: ['liabilities', activeProfile?.id],
    queryFn: () => getHouseholdChartOfAccounts('liability'),
    enabled: !!activeProfile?.id && !filteredLiabilities,
  });

  const assets = filteredAssets ?? allAssets;
  const liabilities = filteredLiabilities ?? allLiabilities;

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', 'posted', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Transaction.filter({ status: 'posted' }, '-date,id', 10000),
    enabled: !!activeProfile?.id,
    staleTime: 30000,
  });

  // Load retirement settings
  React.useEffect(() => {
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

  const totalAssets = assets.filter(a => a.is_active !== false).reduce((s, a) => s + (a.current_balance || 0), 0);
  const totalLiabilities = liabilities.filter(l => l.is_active !== false).reduce((s, l) => s + (l.current_balance || 0), 0);
  const netWorth = totalAssets - totalLiabilities;

  const bankAccounts = [
    ...assets.filter(a => ['checking_account', 'savings_account', 'Checking', 'Savings'].includes(a.account_detail)),
    ...liabilities.filter(a => a.account_type === 'credit_card' || a.account_type === 'Credit Card'),
  ];

  // Net worth change from last month
  const netWorthChange = (() => {
    const today = new Date();
    const thisMonthStart = format(startOfMonth(today), 'yyyy-MM-dd');
    const thisMonthTransactions = transactions.filter(t => t.date >= thisMonthStart);
    let lastMonthNW = netWorth;
    thisMonthTransactions.forEach(t => {
      if (t.type === 'income') lastMonthNW -= t.amount;
      else if (t.type === 'expense') lastMonthNW += t.amount;
    });
    const change = netWorth - lastMonthNW;
    const percentChange = lastMonthNW !== 0 ? (change / Math.abs(lastMonthNW)) * 100 : 0;
    return { change, percentChange, hasData: lastMonthNW !== 0 || netWorth !== 0 };
  })();

  const avgMonthlySavings = (() => {
    if (transactions.length === 0) return 2000;
    const cutoff = format(subMonths(new Date(), 3), 'yyyy-MM-dd');
    const recent = transactions.filter(t => t.date >= cutoff);
    const income = recent.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = recent.filter(t => t.type === 'expense').reduce((s, t) => s + Math.abs(t.amount), 0);
    return Math.max(0, Math.round((income - expenses) / 3));
  })();

  const getTimeRangeConfig = (tr) => {
    const today = new Date();
    switch (tr) {
      case '7d': return { startDate: subDays(today, 7), monthsToShow: 1 };
      case '30d': return { startDate: subDays(today, 30), monthsToShow: 1 };
      case '90d': return { startDate: subDays(today, 90), monthsToShow: 3 };
      case 'mtd': return { startDate: startOfMonth(today), monthsToShow: 1 };
      case 'qtd': return { startDate: startOfQuarter(today), monthsToShow: (today.getMonth() % 3) + 1 };
      case 'lastQuarter': { const lq = subQuarters(today, 1); return { startDate: startOfQuarter(lq), monthsToShow: 3 }; }
      case 'ytd': return { startDate: startOfYear(today), monthsToShow: today.getMonth() + 1 };
      case 'lastYear': { const ly = subYears(today, 1); return { startDate: startOfYear(ly), monthsToShow: 12 }; }
      case 'all': return { startDate: null, monthsToShow: null };
      default: return { startDate: addDays(subMonths(today, parseInt(tr)), 1), monthsToShow: parseInt(tr) };
    }
  };

  const generateChartData = () => {
    const data = [];
    const today = new Date();

    if (chartView === 'spending') {
      let cumulativeSpending = 0;
      const { startDate } = getTimeRangeConfig(timeRange);
      const finalStartDate = timeRange === 'all'
        ? (transactions.length > 0 ? new Date(Math.min(...transactions.map(t => new Date(t.date).getTime()))) : subMonths(today, 12))
        : startDate;
      const activeAccountIds = bankAccounts.map(a => a.id);
      eachDayOfInterval({ start: finalStartDate, end: today }).forEach(currentDayDate => {
        const currentDayStr = format(currentDayDate, 'yyyy-MM-dd');
        const dayTransactions = transactions.filter(t => {
          if (!t.date || isNaN(new Date(t.date).getTime())) return false;
          return t.date.substring(0, 10) === currentDayStr && t.type === 'expense' && activeAccountIds.includes(t.bank_account_id) && t.type !== 'transfer';
        });
        const dailySpending = dayTransactions.reduce((sum, t) => sum + Math.abs(t.amount), 0);
        cumulativeSpending += dailySpending;
        data.push({ date: format(currentDayDate, 'MMM d'), fullDate: currentDayDate, spending: cumulativeSpending, dailySpending, income: 0, balance: 0 });
      });
    } else {
      const { monthsToShow, startDate: rangeStartDate } = getTimeRangeConfig(timeRange);
      const finalMonthsToShow = timeRange === 'all'
        ? (transactions.length > 0 ? Math.ceil((today - new Date(Math.min(...transactions.map(t => new Date(t.date).getTime())))) / (1000 * 60 * 60 * 24 * 30)) : 12)
        : monthsToShow;
      const activeAccountIds = bankAccounts.map(a => a.id);
      const monthlyData = [];
      for (let i = finalMonthsToShow - 1; i >= 0; i--) {
        const date = subMonths(new Date(), i);
        const monthStartStr = format(startOfMonth(date), 'yyyy-MM-dd');
        const monthEndStr = i === 0 ? format(today, 'yyyy-MM-dd') : format(endOfMonth(date), 'yyyy-MM-dd');
        const monthTransactions = transactions.filter(t => {
          if (!t.date || isNaN(new Date(t.date).getTime())) return false;
          const tStr = t.date.substring(0, 10);
          return tStr >= monthStartStr && tStr <= monthEndStr && activeAccountIds.includes(t.bank_account_id) && t.type !== 'transfer';
        });
        monthlyData.push({
          date: format(date, 'MMM'),
          spending: monthTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + Math.abs(t.amount), 0),
          income: monthTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
          monthTransactions,
        });
      }

      if (chartView === 'balance') {
        const CASH_DETAILS = ['checking_account','savings_account','Checking','Savings','high_yield_savings','money_market','cash_on_hand','physical_cash','emergency_cash','petty_cash','digital_wallet_cash'];
        const cashAccounts = [...assets, ...liabilities].filter(a => a.is_active && (CASH_DETAILS.includes(a.account_detail) || (a.class === 'liability' && (a.account_detail === 'personal_credit_card' || a.account_detail === 'Credit Card' || a.account_type === 'Credit Card'))));
        const cashAccountIds = cashAccounts.map(a => a.id);
        const cashTx = transactions.filter(t => t.date && !isNaN(new Date(t.date).getTime()) && cashAccountIds.includes(t.bank_account_id));
        const finalStartDate = timeRange === 'all'
          ? (cashTx.length > 0 ? new Date(Math.min(...cashTx.map(t => new Date(t.date).getTime()))) : subMonths(today, finalMonthsToShow))
          : rangeStartDate;
        const currentCashBalance = cashAccounts.reduce((s, a) => a.class === 'liability' ? s - (a.current_balance || 0) : s + (a.current_balance || 0), 0);
        eachDayOfInterval({ start: finalStartDate, end: today }).forEach(currentDayDate => {
          const currentDayStr = format(currentDayDate, 'yyyy-MM-dd');
          let balanceAtDay = currentCashBalance;
          cashTx.forEach(t => {
            if (t.date.substring(0, 10) > currentDayStr) {
              if (t.type === 'income') balanceAtDay -= t.amount;
              else if (t.type === 'expense') balanceAtDay += t.amount;
            }
          });
          const dayTx = cashTx.filter(t => t.date.substring(0, 10) === currentDayStr);
          data.push({
            date: format(currentDayDate, 'MMM d'),
            fullDate: currentDayDate,
            spending: dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + Math.abs(t.amount), 0),
            income: dayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
            balance: balanceAtDay,
          });
        });
      } else {
        for (const m of monthlyData) {
          data.push({ date: m.date, spending: m.spending, income: m.income, balance: m.income - m.spending });
        }
      }
    }

    if (chartView === 'networth') {
      const allAccounts = [...assets, ...liabilities].filter(a => a.is_active);
      const allAccountIds = allAccounts.map(a => a.id);
      const nwTx = transactions.filter(t => t.date && !isNaN(new Date(t.date).getTime()) && allAccountIds.includes(t.bank_account_id));
      const netWorthChangingTx = nwTx.filter(t => t.type === 'income' || t.type === 'expense');
      const firstChangeDate = netWorthChangingTx.length > 0
        ? startOfDay(new Date(Math.min(...netWorthChangingTx.map(t => new Date(t.date).getTime()))))
        : null;
      const { startDate } = getTimeRangeConfig(timeRange);
      const finalStartDate = timeRange === 'all'
        ? (firstChangeDate ? subDays(firstChangeDate, 1) : subMonths(today, 12))
        : startDate;
      eachDayOfInterval({ start: finalStartDate, end: today }).forEach(currentDayDate => {
        const currentDayStr = format(currentDayDate, 'yyyy-MM-dd');
        let networthAtDay = firstChangeDate && currentDayDate < firstChangeDate ? 0 : netWorth;
        nwTx.forEach(t => {
          if (t.date.substring(0, 10) > currentDayStr) {
            const acc = allAccounts.find(a => a.id === t.bank_account_id);
            if (!acc) return;
            if (firstChangeDate && currentDayDate < firstChangeDate) return;
            if (acc.class === 'asset') {
              if (t.type === 'income') networthAtDay -= t.amount;
              else if (t.type === 'expense') networthAtDay += Math.abs(t.amount);
            } else if (acc.class === 'liability') {
              if (t.type === 'expense') networthAtDay -= Math.abs(t.amount);
              else if (t.type === 'income') networthAtDay += t.amount;
            }
          }
        });
        data.push({ date: format(currentDayDate, 'MMM d'), fullDate: currentDayDate, networth: networthAtDay, balance: 0, spending: 0, income: 0 });
      });

      // Forward projection
      const currentAge = dateOfBirth
        ? Math.floor((today.getTime() - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000))
        : 35;
      const retirementAge = retirementSettings?.retirement_age ?? 65;
      const monthlyRate = (retirementSettings?.assumed_growth_rate ?? 0.07) / 12;
      const monthlySavings = retirementSettings?.monthly_savings ?? avgMonthlySavings;
      const monthlySpend = (retirementSettings?.monthly_retirement_spending ?? 5000) *
        ({ thrifty: 0.7, moderate: 1.0, spendy: 1.5 }[retirementSettings?.spending_style ?? 'moderate'] ?? 1.0);
      const endAge = 90;
      const annualRate = retirementSettings?.assumed_growth_rate ?? 0.07;
      const retirementYears = endAge - retirementAge;
      const neededAtRetirement = retirementYears > 0
        ? monthlySpend * 12 * ((1 - Math.pow(1 + annualRate, -retirementYears)) / annualRate)
        : monthlySpend * 12 * 25;
      const ageMilestones = [];
      for (let age = Math.ceil(currentAge) + 1; age <= endAge; age++) ageMilestones.push(age);
      if (!ageMilestones.includes(retirementAge) && retirementAge > currentAge && retirementAge <= endAge) {
        ageMilestones.push(retirementAge);
        ageMilestones.sort((a, b) => a - b);
      }
      data.push({ date: 'Today', fullDate: today, networth: netWorth, projected: netWorth, needed: null, isToday: true, isProjection: false, balance: 0, spending: 0, income: 0 });
      ageMilestones.forEach(age => {
        const yearsFromNow = age - currentAge;
        const months = yearsFromNow * 12;
        const retirementMonths = Math.max(0, retirementAge - currentAge) * 12;
        let haveVal;
        if (age <= retirementAge) {
          haveVal = monthlyRate > 0
            ? netWorth * Math.pow(1 + monthlyRate, months) + monthlySavings * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate)
            : netWorth + monthlySavings * months;
        } else {
          const atRetirement = monthlyRate > 0
            ? netWorth * Math.pow(1 + monthlyRate, retirementMonths) + monthlySavings * ((Math.pow(1 + monthlyRate, retirementMonths) - 1) / monthlyRate)
            : netWorth + monthlySavings * retirementMonths;
          const monthsInRetirement = (age - retirementAge) * 12;
          haveVal = monthlyRate > 0
            ? atRetirement * Math.pow(1 + monthlyRate, monthsInRetirement) - monthlySpend * ((Math.pow(1 + monthlyRate, monthsInRetirement) - 1) / monthlyRate)
            : atRetirement - monthlySpend * monthsInRetirement;
        }
        const yearsToRetirement = Math.max(0, retirementAge - currentAge);
        let needVal = null;
        if (age <= retirementAge) {
          needVal = yearsToRetirement > 0 ? neededAtRetirement * (yearsFromNow / yearsToRetirement) : neededAtRetirement;
        } else {
          const remainingYears = Math.max(0, endAge - age);
          needVal = monthlyRate > 0 && remainingYears > 0
            ? monthlySpend * 12 * ((1 - Math.pow(1 + annualRate, -remainingYears)) / annualRate)
            : monthlySpend * 12 * remainingYears;
        }
        data.push({
          date: age === retirementAge ? `Retire ${age}` : `Age ${age}`,
          fullDate: null,
          networth: null,
          projected: Math.max(0, haveVal),
          needed: Math.max(0, needVal),
          isProjection: true,
          isRetirementAge: age === retirementAge,
          ageLabel: age,
          balance: 0, spending: 0, income: 0,
        });
      });
    }

    return data;
  };

  const chartData = generateChartData();
  const hasProjection = chartView === 'networth' && chartData.some(d => d.isProjection);

  const makeYTicks = (values) => {
    if (values.length === 0) return [0];
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const min = rawMin >= 0 ? 0 : rawMin;
    const max = rawMax;
    if (max === min) return [0, max || 1];
    const range = max - min;
    const roughStep = range / 6;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const niceSteps = [1, 2, 2.5, 5, 10];
    const step = niceSteps.map(s => s * magnitude).find(s => s >= roughStep) || roughStep;
    const start = Math.floor(min / step) * step;
    const ticks = [];
    for (let v = start; ticks.length < 8 && v <= max + step * 0.01; v += step) ticks.push(Math.round(v));
    return ticks;
  };

  const chartYTicks = (() => {
    let values;
    if (chartView === 'networth') {
      values = chartData.flatMap(d => [d.networth, d.projected, d.needed]).filter(v => v != null && isFinite(v));
    } else if (chartView === 'income') {
      values = chartData.flatMap(d => [d.income, d.spending]).filter(v => v != null && isFinite(v));
    } else {
      const key = chartView === 'spending' ? 'spending' : 'balance';
      values = chartData.map(d => d[key]).filter(v => v != null && isFinite(v));
    }
    return makeYTicks(values);
  })();

  // Anchor-based ticks for the simple net worth chart — keeps Today at 25% from bottom
  // while tightening the range to the actual data spread instead of starting at $0
  const simpleNwTicks = (() => {
    if (chartView !== 'networth') return null;
    const nwValues = chartData.map(d => d.networth).filter(v => v != null && isFinite(v));
    if (nwValues.length === 0) return null;
    const todayVal = nwValues[nwValues.length - 1];
    const dataMin = Math.min(...nwValues);
    const dataMax = Math.max(...nwValues);
    const ANCHOR_FRAC = 0.25;
    const MIN_RANGE = 20000;
    const belowToday = Math.max(todayVal - dataMin, 0);
    const aboveToday = Math.max(dataMax - todayVal, 0);
    const totalRange = Math.max(
      belowToday > 0 ? belowToday / ANCHOR_FRAC : MIN_RANGE,
      aboveToday > 0 ? aboveToday / (1 - ANCHOR_FRAC) : MIN_RANGE,
      MIN_RANGE
    );
    const rawMin = todayVal - ANCHOR_FRAC * totalRange;
    const rawMax = todayVal + (1 - ANCHOR_FRAC) * totalRange;
    const roughStep = (rawMax - rawMin) / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(roughStep, 1))));
    const niceSteps = [1, 2, 2.5, 5, 10];
    const step = niceSteps.map(s => s * magnitude).find(s => s >= roughStep) || roughStep;
    const ticks = [];
    for (let v = Math.floor(rawMin / step) * step; ticks.length < 8 && v <= rawMax + step * 0.01; v += step) {
      ticks.push(Math.round(v));
    }
    return ticks;
  })();

  // How many months apart each X-axis tick should be, based on the selected range
  const xTickInterval = (() => {
    if (timeRange === 'mtd' || timeRange === '7d' || timeRange === '30d') return 1;
    if (timeRange === '3') return 1;
    if (timeRange === '6') return 2;
    if (timeRange === 'ytd') {
      const mo = new Date().getMonth() + 1; // 1–12
      if (mo <= 4) return 1;
      if (mo <= 8) return 2;
      return 3;
    }
    if (timeRange === '12') return 3;
    if (timeRange === 'lastYear') return 3;
    // 'all' — adaptive
    return 4;
  })();

  const chartXTicks = (() => {
    const seen = new Set();
    const allMonths = [];
    chartData.forEach(d => {
      if (d.isProjection || d.isToday) return;
      if (d.fullDate) {
        const key = `${d.fullDate.getFullYear()}-${d.fullDate.getMonth()}`;
        if (seen.has(key)) return;
        seen.add(key);
        allMonths.push({ date: d.date, label: format(d.fullDate, 'MMM'), monthIndex: d.fullDate.getMonth(), year: d.fullDate.getFullYear() });
      } else if (d.date) {
        if (seen.has(d.date)) return;
        seen.add(d.date);
        allMonths.push({ date: d.date, label: d.date, monthIndex: -1, year: -1 });
      }
    });
    // Thin by interval: always include first and last, then every xTickInterval months in between
    const ticks = allMonths.filter((m, i) => {
      if (i === 0 || i === allMonths.length - 1) return true;
      return i % xTickInterval === 0;
    });
    return ticks;
  })();

  const yFmt = v => {
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= 1_000_000) return `${sign}$${(abs/1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
    if (abs >= 1_000) return `${sign}$${(abs/1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}k`;
    return `${sign}$${abs}`;
  };

  const CHART_H = height;
  const MT = 10;
  const MB = isMobile ? 10 : 5;
  const HIST_LEFT = isMobile ? 30 : 44;
  const PROJ_RIGHT = isMobile ? 30 : 44;

  const renderProjectionChart = () => {
    const todayPoint = chartData.find(d => d.isToday);
    const rawHist = chartData.filter(d => !d.isProjection && !d.isToday);
    const rawProj = chartData.filter(d => d.isProjection);
    const retirePoint = chartData.find(d => d.isRetirementAge);
    const haveVal = retirePoint?.projected ?? 0;
    const SLOTS = 100;
    const TODAY_XI = SLOTS;

    const histSlotted = rawHist.map((d, i) => ({
      ...d,
      _xi: rawHist.length === 1 ? 0 : Math.round(i * (SLOTS - 1) / (rawHist.length - 1)),
    }));
    const projSlotted = rawProj.map((d, i) => ({
      ...d,
      _xi: TODAY_XI + 1 + (rawProj.length === 1 ? 0 : Math.round(i * (SLOTS - 1) / (rawProj.length - 1))),
    }));
    const todayMerged = todayPoint ? [{ ...todayPoint, projected: todayPoint.networth, needed: null, _xi: TODAY_XI }] : [];
    const mergedData = [...histSlotted, ...todayMerged, ...projSlotted];

    const histValues = rawHist.map(d => d.networth ?? 0);
    const todayValue = todayPoint?.networth ?? (histValues[histValues.length - 1] ?? 0);
    const histMin = histValues.length > 0 ? Math.min(...histValues) : todayValue;
    const histMax = histValues.length > 0 ? Math.max(...histValues) : todayValue;
    // Build domain anchored to Today at 25% from bottom — keeps Today's screen position
    // constant while the range tightens to reflect actual data variance
    const ANCHOR_FRAC = 0.25;
    const MIN_RANGE = 20000;
    const belowToday = Math.max(todayValue - histMin, 0);
    const aboveToday = Math.max(histMax - todayValue, 0);
    const totalRange = Math.max(
      belowToday > 0 ? belowToday / ANCHOR_FRAC : MIN_RANGE,
      aboveToday > 0 ? aboveToday / (1 - ANCHOR_FRAC) : MIN_RANGE,
      MIN_RANGE
    );
    const rawDomainMin = todayValue - ANCHOR_FRAC * totalRange;
    const rawDomainMax = todayValue + (1 - ANCHOR_FRAC) * totalRange;
    const niceStep = (() => {
      const tickCount = 5;
      const raw = (rawDomainMax - rawDomainMin) / (tickCount - 1);
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
      const r = raw / mag;
      if (r <= 1) return mag;
      if (r <= 2) return 2 * mag;
      if (r <= 5) return 5 * mag;
      return 10 * mag;
    })();
    const histDomainMin = Math.floor(rawDomainMin / niceStep) * niceStep;
    const histDomainMax = Math.ceil(rawDomainMax / niceStep) * niceStep;
    const histYTicks = [];
    for (let v = histDomainMin; v <= histDomainMax + niceStep * 0.01; v += niceStep) histYTicks.push(Math.round(v));
    const histYDomain = [histYTicks[0], histYTicks[histYTicks.length - 1]];
    const histYTicksMobile = histYTicks.length > 3
      ? [histYTicks[0], histYTicks[Math.floor(histYTicks.length / 2)], histYTicks[histYTicks.length - 1]]
      : histYTicks;

    const projMax = chartYTicks[chartYTicks.length - 1];
    const todayFrac = (histYDomain[1] - histYDomain[0]) > 0
      ? Math.min(0.95, Math.max(0.05, (todayValue - histYDomain[0]) / (histYDomain[1] - histYDomain[0])))
      : 0.15;
    const projMin = todayValue - (todayFrac / (1 - todayFrac)) * (projMax - todayValue);
    const yDomain = [projMin, projMax];
    const projYTickCount = Math.max(chartYTicks.length, 4);
    const projYStep = (projMax - projMin) / (projYTickCount - 1);
    const projYTicks = Array.from({ length: projYTickCount }, (_, i) => projMin + i * projYStep).filter(v => v >= 0);
    const projYTicksMobile = projYTicks.length > 3
      ? [projYTicks[0], projYTicks[Math.floor(projYTicks.length / 2)], projYTicks[projYTicks.length - 1]]
      : projYTicks;

    const seen = new Set();
    const now = new Date();
    const todayMonth = now.getMonth();
    const todayYear = now.getFullYear();
    // projHistInterval: on the projection chart the hist side is ~50% of the
    // width, so use at least 2 to avoid crowding on short ranges.
    const projHistInterval = Math.max(xTickInterval, 2);
    // rangeStartDate: used to skip partial first months so tick spacing is even.
    const rangeStartDate = rawHist[0]?.fullDate;
    const histTickDates = rawHist.filter(d => {
      if (!d.fullDate) return false;
      const key = `${d.fullDate.getFullYear()}-${d.fullDate.getMonth()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      // Skip today's month — the "Today" label covers that position.
      if (d.fullDate.getMonth() === todayMonth && d.fullDate.getFullYear() === todayYear) return false;
      // Skip the opening partial month so the first visible tick is a full
      // calendar month, keeping equal visual gaps between all labels.
      if (rangeStartDate &&
          d.fullDate.getFullYear() === rangeStartDate.getFullYear() &&
          d.fullDate.getMonth() === rangeStartDate.getMonth() &&
          rangeStartDate.getDate() > 1) return false;
      return true;
    }).filter((d, i, arr) => {
      if (i === 0 || i === arr.length - 1) return true;
      return i % projHistInterval === 0;
    }).map(d => d.date);
    const histTickXi = histTickDates.map(date => histSlotted.find(d => d.date === date)?._xi).filter(v => v != null);

    const lastProjPoint = projSlotted.filter(d => !d.isToday).slice(-1)[0];
    const projTickDates = projSlotted
      .filter(d => !d.isToday && (d.isRetirementAge || (!isMobile && d.ageLabel && d.ageLabel % 10 === 0)))
      .map(d => d.date);
    if (lastProjPoint && !projTickDates.includes(lastProjPoint.date)) projTickDates.push(lastProjPoint.date);
    const projTickXi = projTickDates.map(date => projSlotted.find(d => d.date === date)?._xi).filter(v => v != null);

    const allTicks = [...histTickXi, TODAY_XI, ...projTickXi];
    const xiToHist = Object.fromEntries(histSlotted.map(d => [d._xi, d]));
    const xiToProj = Object.fromEntries(projSlotted.map(d => [d._xi, d]));

    const UnifiedAxisTick = ({ x, y, payload }) => {
      const xi = payload?.value;
      if (xi === TODAY_XI) {
        return <g transform={`translate(${x},${y})`}><text x={0} y={0} dy={12} textAnchor="middle" fontSize={isMobile ? 10 : 11} fill="#64748b" fontWeight={600}>Today</text></g>;
      }
      const hp = xiToHist[xi];
      if (hp) {
        const label = hp.fullDate ? format(hp.fullDate, 'MMM') : hp.date;
        return <g transform={`translate(${x},${y})`}><text x={0} y={0} dy={12} textAnchor="middle" fontSize={isMobile ? 10 : 11} fill="#64748b">{label}</text></g>;
      }
      const pp = xiToProj[xi];
      if (pp) {
        if (pp.date?.startsWith('Retire ')) {
          const age = pp.date.split(' ')[1];
          return <g transform={`translate(${x},${y})`}><text x={0} y={0} dy={10} textAnchor="middle" fontSize={isMobile ? 10 : 11} fill="#64748b" fontWeight={600}>{age}</text><text x={0} y={0} dy={22} textAnchor="middle" fontSize={isMobile ? 9 : 10} fill="#64748b">Retire</text></g>;
        }
        const label = pp.date?.startsWith('Age ') ? pp.date.split(' ')[1] : pp.date;
        return <g transform={`translate(${x},${y})`}><text x={0} y={0} dy={12} textAnchor="middle" fontSize={isMobile ? 10 : 11} fill="#64748b">{label}</text></g>;
      }
      return null;
    };

    const UnifiedTooltip = ({ active, payload }) => {
      if (!active || !payload?.length) return null;
      const d = payload[0]?.payload;
      if (!d || d.isToday) return null;
      if (d.isProjection) {
        const fmt = v => { if (v == null) return '—'; const abs = Math.abs(v); if (abs >= 1_000_000) return `$${(abs/1_000_000).toFixed(1)}M`; if (abs >= 1_000) return `$${(abs/1_000).toFixed(0)}K`; return `$${Math.round(abs)}`; };
        return (
          <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
            <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wide">Projected · {d.date}</div>
            <div className="flex items-center gap-2 mb-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /><span className="text-slate-500 text-xs">You'll have</span><span className="font-semibold text-emerald-600 ml-auto">{fmt(d.projected)}</span></div>
            {d.needed != null && <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-slate-400" /><span className="text-slate-500 text-xs">You'll need</span><span className="font-semibold text-slate-700 ml-auto">{fmt(d.needed)}</span></div>}
          </div>
        );
      }
      const nw = d.networth ?? 0;
      return (
        <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
          <div className="text-xs text-slate-500 mb-1">{d.fullDate ? format(d.fullDate, 'MMM d, yyyy') : d.date}</div>
          <div className={`text-lg font-semibold ${nw >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{nw < 0 ? '-' : ''}${Math.abs(nw).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
        </div>
      );
    };

    return (
      <ResponsiveContainer width="100%" height={CHART_H}>
        <ComposedChart data={mergedData} margin={{ top: MT, right: 6, left: 6, bottom: MB }}>
          <defs>
            <linearGradient id="nwHistGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="nwProjGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.12}/>
              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <Customized component={({ xAxisMap, yAxisMap, offset: chartOffset }) => {
            const xAxis = xAxisMap && Object.values(xAxisMap)[0];
            const histAxis = yAxisMap && Object.values(yAxisMap).find(a => a.orientation === 'left');
            const projAxis = yAxisMap && Object.values(yAxisMap).find(a => a.orientation === 'right');
            if (!xAxis?.scale || !histAxis?.scale || !projAxis?.scale) return null;
            const left = chartOffset?.left ?? 0;
            const right = (chartOffset?.left ?? 0) + (chartOffset?.width ?? 0);
            const todayX = xAxis.scale(TODAY_XI);
            if (todayX == null) return null;
            const top = chartOffset?.top ?? 0;
            const bottom = top + (chartOffset?.height ?? 0);
            return (
              <g>
                {(isMobile ? histYTicksMobile : histYTicks).map(tick => {
                  const y = histAxis.scale(tick);
                  if (y == null || y < top - 1 || y > bottom + 1) return null;
                  return <line key={`hg-${tick}`} x1={left} y1={y} x2={todayX} y2={y} stroke="#e2e8f0" strokeWidth={isMobile ? 0.75 : 1} strokeDasharray={isMobile ? "2 4" : "3 3"} />;
                })}
                {(isMobile ? projYTicksMobile : projYTicks).map(tick => {
                  const y = projAxis.scale(tick);
                  if (y == null || y < top - 1 || y > bottom + 1) return null;
                  return <line key={`pg-${tick}`} x1={todayX} y1={y} x2={right} y2={y} stroke="#e2e8f0" strokeWidth={isMobile ? 0.75 : 1} strokeDasharray={isMobile ? "2 4" : "3 3"} />;
                })}
              </g>
            );
          }} />
          <XAxis dataKey="_xi" type="number" domain={[0, SLOTS * 2]} axisLine={false} tickLine={false} ticks={allTicks} interval={0} tick={<UnifiedAxisTick />} height={isMobile ? 28 : 34} />
          <YAxis yAxisId="hist" orientation="left" width={HIST_LEFT} ticks={isMobile ? histYTicksMobile : histYTicks} domain={histYDomain} tickFormatter={yFmt} tick={{ fontSize: isMobile ? 9 : 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDataOverflow={true} />
          <YAxis yAxisId="proj" orientation="right" width={PROJ_RIGHT} ticks={isMobile ? projYTicksMobile : projYTicks} domain={yDomain} tickFormatter={yFmt} tick={{ fontSize: isMobile ? 9 : 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDataOverflow={true} />
          <Tooltip position={{ y: 0 }} offset={16} cursor={{ stroke: '#10b981', strokeWidth: 1, strokeDasharray: '3 3' }} wrapperStyle={{ pointerEvents: 'none' }} content={<UnifiedTooltip />} />
          <ReferenceLine yAxisId="hist" x={TODAY_XI} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 3" />
          <Area yAxisId="hist" type="monotone" dataKey="networth" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#nwHistGrad)" connectNulls={false} dot={false} baseValue={0} activeDot={{ r: 4, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }} />
          <Area yAxisId="proj" type="monotone" dataKey="projected" stroke="#10b981" strokeWidth={2.5} strokeDasharray="8 4" fillOpacity={1} fill="url(#nwProjGrad)" connectNulls={true} dot={false} activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }} />
          <Area yAxisId="proj" type="monotone" dataKey="needed" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="5 4" fill="none" fillOpacity={0} connectNulls={true} dot={false} activeDot={{ r: 4, fill: '#94a3b8', stroke: '#fff', strokeWidth: 2 }} />
          <Customized component={({ xAxisMap, yAxisMap }) => {
            const xAxis = xAxisMap && Object.values(xAxisMap)[0];
            const yAxis = yAxisMap && Object.values(yAxisMap).find(a => a.orientation === 'right');
            if (!xAxis?.scale || !yAxis?.scale) return null;
            const retPt = projSlotted.find(d => d.isRetirementAge);
            if (!retPt) return null;
            const xPos = xAxis.scale(retPt._xi);
            if (xPos == null) return null;
            const btnR = isMobile ? 12 : 14;
            const graphY = haveVal != null ? yAxis.scale(haveVal) : 50;
            const btnCy = graphY - btnR - 28;
            const color = '#10b981';
            return (
              <g>
                <line x1={xPos} y1={btnCy + btnR + 2} x2={xPos} y2={graphY} stroke={color} strokeWidth={1.5} strokeLinecap="round" />
                <circle cx={xPos} cy={graphY} r={4} fill={color} stroke="white" strokeWidth={2} />
                <g transform={`translate(${xPos}, ${btnCy})`} onClick={() => setRetirementModalOpen(true)} style={{ cursor: 'pointer' }}>
                  <circle r={btnR} fill="white" stroke={color} strokeWidth={1.5} />
                  <g transform="translate(-8,-8)" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                    <path d="M8.5 13.5A1.75 1.75 0 0 0 7.25 12.25l-5.368-1.384a.44.44 0 0 1 0-.85L7.25 8.637A1.75 1.75 0 0 0 8.5 7.387l1.384-5.368a.44.44 0 0 1 .85 0l1.384 5.368A1.75 1.75 0 0 0 13.368 8.637l5.368 1.384a.44.44 0 0 1 0 .85l-5.368 1.383a1.75 1.75 0 0 0-1.25 1.25l-1.384 5.369a.44.44 0 0 1-.85 0z"/>
                    <path d="M17 2.5v3M18.5 4h-3M3 14.5v1.5M3.75 15.25h-1.5"/>
                  </g>
                </g>
              </g>
            );
          }} />
        </ComposedChart>
      </ResponsiveContainer>
    );
  };

  const renderSimpleChart = () => (
    <ResponsiveContainer width="100%" height={CHART_H}>
      <AreaChart data={chartData} margin={{ top: MT, right: isMobile ? 28 : 10, left: isMobile ? 8 : 8, bottom: 0 }}>
        <defs>
          <linearGradient id="nwSimpleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} axisLine={false} tickLine={false} ticks={chartXTicks.map(t => t.date)} interval="preserveStartEnd" tickFormatter={val => chartXTicks.find(t => t.date === val)?.label ?? val} padding={{ left: 0, right: 0 }} />
        <YAxis stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} width={isMobile ? 28 : 50} ticks={simpleNwTicks ?? chartYTicks} domain={simpleNwTicks ? [simpleNwTicks[0], simpleNwTicks[simpleNwTicks.length - 1]] : ['auto', 'auto']} tickFormatter={v => v >= 1000 || v <= -1000 ? `$${(v/1000).toFixed(v%1000===0?0:1)}k` : `$${v}`} orientation="right" axisLine={false} tickLine={false} />
        <Tooltip position={{ y: 0 }} offset={20} cursor={{ stroke: '#10b981', strokeWidth: 1, strokeDasharray: '3 3' }} wrapperStyle={{ pointerEvents: 'none' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0]?.payload;
          if (!d) return null;
          const nw = d.networth ?? 0;
          return (
            <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
              <div className="text-xs text-slate-500 mb-1">{d.fullDate ? format(d.fullDate, 'MMM d, yyyy') : d.date}</div>
              <div className={`text-lg font-semibold ${nw >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{nw < 0 ? '-' : ''}${Math.abs(nw).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
            </div>
          );
        }} />
        <Area type="monotone" dataKey="networth" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#nwSimpleGrad)" dot={false} activeDot={{ r: 4, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );

  const renderIncomeChart = () => (
    <ResponsiveContainer width="100%" height={CHART_H}>
      <BarChart data={chartData} margin={{ top: MT, right: isMobile ? 28 : 10, left: isMobile ? 8 : 8, bottom: 0 }} barCategoryGap="20%" barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} axisLine={false} tickLine={false} ticks={chartXTicks.map(t => t.date)} interval="preserveStartEnd" tickFormatter={val => chartXTicks.find(t => t.date === val)?.label ?? val} padding={{ left: 0, right: 0 }} />
        <YAxis stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} width={isMobile ? 28 : 50} ticks={chartYTicks} domain={[0, chartYTicks[chartYTicks.length - 1] ?? 'auto']} tickFormatter={v => v >= 1000 ? `$${(v/1000).toFixed(v%1000===0?0:1)}k` : `$${v}`} orientation="right" axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} wrapperStyle={{ pointerEvents: 'none' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0]?.payload;
          if (!d) return null;
          const fmt = v => v >= 1000 ? `$${(v/1000).toFixed(1)}k` : `$${Math.round(v)}`;
          return (
            <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
              <div className="text-xs text-slate-500 mb-1">{d.date}</div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"/>In</span>
                <span className="font-semibold text-emerald-600">{fmt(d.income ?? 0)}</span>
              </div>
              <div className="flex items-center justify-between gap-4 mt-0.5">
                <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block"/>Out</span>
                <span className="font-semibold text-amber-600">{fmt(d.spending ?? 0)}</span>
              </div>
            </div>
          );
        }} />
        <Bar dataKey="income" fill="#10b981" fillOpacity={0.85} radius={[3, 3, 0, 0]} maxBarSize={32} />
        <Bar dataKey="spending" fill="#f59e0b" fillOpacity={0.85} radius={[3, 3, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );

  const renderBalanceChart = () => (
    <ResponsiveContainer width="100%" height={CHART_H}>
      <AreaChart data={chartData} margin={{ top: MT, right: isMobile ? 28 : 10, left: isMobile ? 8 : 8, bottom: 0 }}>
        <defs>
          <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} axisLine={false} tickLine={false} ticks={chartXTicks.map(t => t.date)} interval="preserveStartEnd" tickFormatter={val => chartXTicks.find(t => t.date === val)?.label ?? val} padding={{ left: 0, right: 0 }} />
        <YAxis stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} width={isMobile ? 28 : 50} ticks={chartYTicks} domain={['auto', 'auto']} tickFormatter={v => v >= 1000 || v <= -1000 ? `$${(v/1000).toFixed(v%1000===0?0:1)}k` : `$${v}`} orientation="right" axisLine={false} tickLine={false} />
        <Tooltip position={{ y: 0 }} offset={20} cursor={{ stroke: '#3b82f6', strokeWidth: 1, strokeDasharray: '3 3' }} wrapperStyle={{ pointerEvents: 'none' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0]?.payload;
          if (!d) return null;
          const bal = d.balance ?? 0;
          return (
            <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
              <div className="text-xs text-slate-500 mb-1">{d.fullDate ? format(d.fullDate, 'MMM d, yyyy') : d.date}</div>
              <div className={`text-lg font-semibold ${bal >= 0 ? 'text-blue-600' : 'text-red-500'}`}>{bal < 0 ? '-' : ''}${Math.abs(bal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
          );
        }} />
        <Area type="monotone" dataKey="balance" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#balanceGrad)" dot={false} activeDot={{ r: 4, fill: '#3b82f6', stroke: '#fff', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );

  const renderSimpleSpendingChart = () => (
    <ResponsiveContainer width="100%" height={CHART_H}>
      <AreaChart data={chartData} margin={{ top: MT, right: isMobile ? 28 : 10, left: isMobile ? 8 : 8, bottom: 0 }}>
        <defs>
          <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} axisLine={false} tickLine={false} ticks={chartXTicks.map(t => t.date)} interval="preserveStartEnd" tickFormatter={val => chartXTicks.find(t => t.date === val)?.label ?? val} padding={{ left: 0, right: 0 }} />
        <YAxis stroke="#64748b" tick={{ fontSize: isMobile ? 10 : 11 }} width={isMobile ? 28 : 50} ticks={chartYTicks} domain={[0, chartYTicks[chartYTicks.length - 1] ?? 'auto']} tickFormatter={v => v >= 1000 ? `$${(v/1000).toFixed(v%1000===0?0:1)}k` : `$${v}`} orientation="right" axisLine={false} tickLine={false} />
        <Tooltip position={{ y: 0 }} offset={20} cursor={{ stroke: '#f59e0b', strokeWidth: 1, strokeDasharray: '3 3' }} wrapperStyle={{ pointerEvents: 'none' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const d = payload[0]?.payload;
          if (!d) return null;
          return (
            <div className="bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-lg text-sm">
              <div className="text-xs text-slate-500 mb-1">{d.fullDate ? format(d.fullDate, 'MMM d, yyyy') : d.date}</div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500">Today</span>
                <span className="font-medium text-amber-600">${(d.dailySpending || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex items-center justify-between gap-4 mt-0.5">
                <span className="text-xs text-slate-500">Cumulative</span>
                <span className="font-semibold text-amber-700">${(d.spending || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          );
        }} />
        <Area type="monotone" dataKey="spending" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#spendGrad)" dot={false} activeDot={{ r: 4, fill: '#f59e0b', stroke: '#fff', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );

  return (
    <>
      <div className="pb-1 pt-1 px-0">
        {showViewToggle && (
          isMobile ? (
            <div className="flex flex-col gap-1.5 mb-2">
              <Tabs value={chartView} onValueChange={setChartView}>
                <TabsList className="h-7 w-full">
                  <TabsTrigger value="networth" className="text-[11px] px-1.5 flex-1">Net Worth</TabsTrigger>
                  <TabsTrigger value="spending" className="text-[11px] px-1.5 flex-1">Spending</TabsTrigger>
                  <TabsTrigger value="income" className="text-[11px] px-1.5 flex-1">In/Out</TabsTrigger>
                  <TabsTrigger value="balance" className="text-[11px] px-1.5 flex-1">Balance</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 mb-2">
              <Tabs value={chartView} onValueChange={setChartView}>
                <TabsList className="h-8">
                  <TabsTrigger value="networth" className="text-xs px-3">Net Worth</TabsTrigger>
                  <TabsTrigger value="spending" className="text-xs px-3">Spending</TabsTrigger>
                  <TabsTrigger value="income" className="text-xs px-3">Money In/Out</TabsTrigger>
                  <TabsTrigger value="balance" className="text-xs px-3">Cash Balance</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          )
        )}

        {!showViewToggle ? (
          <div className="flex items-center justify-end mb-2 px-0">
            {chartView === 'networth' && (
              <div className="flex items-center gap-2">
                {netWorthChange.hasData && (
                  <span className={`flex items-center gap-0.5 text-xs ${netWorthChange.change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {netWorthChange.change >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowUp className="w-3 h-3 rotate-180" />}
                    {netWorthChange.change >= 0 ? '+' : ''}{netWorthChange.percentChange.toFixed(1)}%{!isMobile && ' from last month'}
                  </span>
                )}
                <span className="font-bold text-xl text-slate-800">
                  {netWorth < 0 ? '-' : ''}${Math.abs(netWorth).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>
        ) : (
          /* Stat row — showViewToggle mode (Dashboard) */
          <div className={`flex items-center gap-2 text-xs pb-1 px-0 ${isMobile ? 'flex-wrap min-h-5 gap-y-0.5' : 'h-5'}`}>
            {chartView === 'networth' && (
              <>
                <span className="font-bold text-sm text-slate-800">
                  {netWorth < 0 ? '-' : ''}${Math.abs(netWorth).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                {netWorthChange.hasData && (
                  <span className={`flex items-center gap-0.5 ${netWorthChange.change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {netWorthChange.change >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowUp className="w-3 h-3 rotate-180" />}
                    {netWorthChange.change >= 0 ? '+' : ''}{netWorthChange.percentChange.toFixed(1)}%{!isMobile && ' from last month'}
                  </span>
                )}
                {linkToNetWorth && (
                  <Link to={createPageUrl('NetWorth')} className="ml-auto text-sky-500 hover:text-sky-600 transition-colors whitespace-nowrap text-xs">
                    {isMobile ? 'Details →' : 'View details →'}
                  </Link>
                )}
              </>
            )}
            {chartView === 'spending' && (
              <>
                <span className="font-bold text-sm text-amber-700">
                  ${(chartData[chartData.length - 1]?.spending ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-slate-400">spent</span>
                {showViewToggle && (
                  <Link to={createPageUrl('Banking')} className="ml-auto text-sky-500 hover:text-sky-600 transition-colors whitespace-nowrap text-xs">
                    {isMobile ? 'Details →' : 'View details →'}
                  </Link>
                )}
              </>
            )}
            {chartView === 'income' && (
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                  In
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                  Out
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <div key={chartRenderKey} className="px-0">
        {chartView === 'spending'
          ? renderSimpleSpendingChart()
          : chartView === 'income'
          ? renderIncomeChart()
          : chartView === 'balance'
          ? renderBalanceChart()
          : hasProjection ? renderProjectionChart() : renderSimpleChart()
        }
      </div>

      <div className="flex items-center justify-center gap-1 pt-3 pb-1">
        {[
          { value: 'mtd', label: 'MTD' },
          { value: '30d', label: '30D' },
          { value: '3', label: '3M' },
          { value: '6', label: '6M' },
          { value: 'ytd', label: 'YTD' },
          { value: '12', label: '1Y' },
          { value: 'all', label: 'All' },
        ].map(opt => (
          <button
            key={opt.value}
            onClick={() => setTimeRange(opt.value)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              timeRange === opt.value
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <RetirementSettingsModal
        open={retirementModalOpen}
        onOpenChange={setRetirementModalOpen}
      />
    </>
  );
}

import { firstsavvy } from './firstsavvyClient';
import { startOfMonth, endOfMonth, subMonths, format, parseISO, differenceInDays } from 'date-fns';

export const budgetAnalytics = {
  async getHistoricalSpending(categoryAccountId, monthsBack = 12, profileId, childAccountIds = [], options = {}) {
    const isIncome = options.isIncome || false;
    const now = new Date();
    const startDate = startOfMonth(subMonths(now, monthsBack - 1));
    const allAccountIds = [categoryAccountId, ...childAccountIds];

    const { data: transactions, error } = await firstsavvy.supabase
      .from('transactions')
      .select('amount, date, type, original_type')
      .eq('profile_id', profileId)
      .in('category_account_id', allAccountIds)
      .eq('status', 'posted')
      .gte('date', startDate.toISOString());

    if (error) throw error;

    const targetTxType = isIncome ? 'income' : 'expense';
    const filteredTxns = transactions.filter(t => t.type === targetTxType);

    const monthMap = {};
    filteredTxns.forEach(t => {
      const date = new Date(t.date);
      const monthKey = format(date, 'yyyy-MM');
      if (!monthMap[monthKey]) {
        monthMap[monthKey] = { totalSpent: 0, transactionCount: 0 };
      }
      monthMap[monthKey].totalSpent += Math.abs(t.amount || 0);
      monthMap[monthKey].transactionCount += 1;
    });

    const monthlyData = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthKey = format(targetDate, 'yyyy-MM');
      const entry = monthMap[monthKey] || { totalSpent: 0, transactionCount: 0 };
      monthlyData.push({
        month: format(targetDate, 'MMM yyyy'),
        monthKey,
        totalSpent: entry.totalSpent,
        transactionCount: entry.transactionCount,
        avgTransaction: entry.transactionCount > 0 ? entry.totalSpent / entry.transactionCount : 0,
      });
    }

    const allSpending = monthlyData.map(m => m.totalSpent).filter(s => s > 0);
    const average = allSpending.length > 0 ? allSpending.reduce((a, b) => a + b, 0) / allSpending.length : 0;
    const max = allSpending.length > 0 ? Math.max(...allSpending) : 0;
    const min = allSpending.length > 0 ? Math.min(...allSpending) : 0;

    return {
      monthlyData,
      summary: {
        average,
        max,
        min,
        trend: calculateTrend(monthlyData)
      }
    };
  },

  async getVendorBreakdown(categoryAccountId, dateRange, profileId, childAccountIds = []) {
    const now = new Date();
    const monthsBack = 12;
    const monthlyData = [];
    const allAccountIds = [categoryAccountId, ...childAccountIds];

    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthStart = startOfMonth(targetDate);
      const monthEnd = endOfMonth(targetDate);

      const { data: transactions, error } = await firstsavvy.supabase
        .from('transactions')
        .select(`
          id,
          amount,
          date,
          description,
          type,
          contact_id,
          contacts (
            id,
            name,
            type
          )
        `)
        .eq('profile_id', profileId)
        .in('category_account_id', allAccountIds)
        .eq('status', 'posted')
        .eq('type', 'expense')
        .gte('date', monthStart.toISOString())
        .lte('date', monthEnd.toISOString())
        .order('date', { ascending: false });

      if (error) throw error;

      const vendorMap = {};
      transactions.forEach(t => {
        let vendorId, vendorName;

        if (t.contact_id && t.contacts) {
          vendorId = t.contact_id;
          vendorName = t.contacts.name;
        } else {
          vendorId = 'uncategorized';
          vendorName = 'Other';
        }

        if (!vendorMap[vendorId]) {
          vendorMap[vendorId] = {
            id: vendorId,
            name: vendorName,
            totalSpent: 0,
            transactionCount: 0
          };
        }
        vendorMap[vendorId].totalSpent += Math.abs(t.amount);
        vendorMap[vendorId].transactionCount += 1;
      });

      monthlyData.push({
        month: format(targetDate, 'MMM yyyy'),
        monthKey: format(targetDate, 'yyyy-MM'),
        vendors: Object.values(vendorMap),
        totalSpent: transactions.reduce((sum, t) => sum + Math.abs(t.amount), 0)
      });
    }

    const allVendors = new Set();
    monthlyData.forEach(month => {
      month.vendors.forEach(vendor => allVendors.add(vendor.name));
    });

    return {
      monthlyData,
      vendors: Array.from(allVendors)
    };
  },

  async getTransactionPatterns(categoryAccountId, profileId) {
    const { data: transactions, error } = await firstsavvy.supabase
      .from('transactions')
      .select('id, amount, date, description, type')
      .eq('profile_id', profileId)
      .eq('category_account_id', categoryAccountId)
      .eq('status', 'posted')
      .eq('type', 'expense')
      .order('date', { ascending: false })
      .limit(1000);

    if (error) throw error;

    const dayOfWeekMap = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
    const dayOfWeekCounts = {};
    const dayOfMonthCounts = {};

    transactions.forEach(t => {
      const date = parseISO(t.date);
      const dayOfWeek = date.getDay();
      const dayOfMonth = date.getDate();

      dayOfWeekCounts[dayOfWeek] = (dayOfWeekCounts[dayOfWeek] || 0) + 1;
      dayOfMonthCounts[dayOfMonth] = (dayOfMonthCounts[dayOfMonth] || 0) + 1;
    });

    const dayOfWeekPattern = Object.entries(dayOfWeekCounts)
      .map(([day, count]) => ({ day: dayOfWeekMap[day], count }))
      .sort((a, b) => b.count - a.count);

    const topDaysOfMonth = Object.entries(dayOfMonthCounts)
      .map(([day, count]) => ({ day: parseInt(day), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      dayOfWeekPattern,
      topDaysOfMonth,
      averageFrequency: calculateFrequency(transactions)
    };
  },

  async getBudgetPerformanceHistory(categoryAccountId, monthsBack = 12, profileId) {
    const now = new Date();
    const performanceData = [];

    const { data: budget } = await firstsavvy.supabase
      .from('budgets')
      .select('allocated_amount, cadence')
      .eq('profile_id', profileId)
      .eq('chart_account_id', categoryAccountId)
      .maybeSingle();

    const monthlyBudget = budget?.allocated_amount || 0;

    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthStart = startOfMonth(targetDate);
      const monthEnd = endOfMonth(targetDate);

      const { data: transactions } = await firstsavvy.supabase
        .from('transactions')
        .select('amount, type')
        .eq('profile_id', profileId)
        .eq('category_account_id', categoryAccountId)
        .eq('status', 'posted')
        .eq('type', 'expense')
        .gte('date', monthStart.toISOString())
        .lte('date', monthEnd.toISOString());

      const totalSpent = transactions?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
      const variance = monthlyBudget - totalSpent;
      const percentUsed = monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0;

      performanceData.push({
        month: format(targetDate, 'MMM yyyy'),
        budgeted: monthlyBudget,
        actual: totalSpent,
        variance,
        percentUsed,
        underBudget: variance >= 0
      });
    }

    const underBudgetMonths = performanceData.filter(p => p.underBudget).length;
    const adherenceRate = (underBudgetMonths / performanceData.length) * 100;

    return {
      performanceData,
      adherenceRate
    };
  },

  async getSpendingForecast(categoryAccountId, profileId) {
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const daysInMonth = differenceInDays(monthEnd, monthStart) + 1;
    const daysElapsed = differenceInDays(now, monthStart) + 1;

    const { data: transactions } = await firstsavvy.supabase
      .from('transactions')
      .select('amount')
      .eq('profile_id', profileId)
      .eq('category_account_id', categoryAccountId)
      .eq('status', 'posted')
      .eq('type', 'expense')
      .gte('date', monthStart.toISOString())
      .lte('date', now.toISOString());

    const spentSoFar = transactions?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
    const dailyAverage = daysElapsed > 0 ? spentSoFar / daysElapsed : 0;
    const daysRemaining = daysInMonth - daysElapsed;
    const projectedTotal = spentSoFar + (dailyAverage * daysRemaining);

    const historicalData = await this.getHistoricalSpending(categoryAccountId, 3, profileId);
    const recentAverage = historicalData.summary.average;

    return {
      spentSoFar,
      dailyAverage,
      daysElapsed,
      daysRemaining,
      projectedTotal,
      historicalAverage: recentAverage,
      confidence: daysElapsed / daysInMonth
    };
  },

  async getAccountBalanceTrend(accountId, monthsBack = 12, profileId) {
    const now = new Date();
    const startDate = startOfMonth(subMonths(now, monthsBack - 1));

    const { data: lines, error } = await firstsavvy.supabase
      .from('journal_entry_lines')
      .select(`
        debit_amount,
        credit_amount,
        journal_entries!inner(entry_date)
      `)
      .eq('account_id', accountId)
      .eq('profile_id', profileId)
      .gte('journal_entries.entry_date', format(startDate, 'yyyy-MM-dd'))
      .order('entry_date', { foreignTable: 'journal_entries', ascending: true });

    if (error) throw error;

    const accountClass = await firstsavvy.supabase
      .from('user_chart_of_accounts')
      .select('class')
      .eq('id', accountId)
      .maybeSingle();

    const isDebitNormal = (accountClass.data?.class || 'asset') === 'asset' || (accountClass.data?.class || 'asset') === 'expense';

    const monthMap = {};
    let runningBalance = 0;

    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthKey = format(targetDate, 'yyyy-MM');
      monthMap[monthKey] = { inflow: 0, outflow: 0, transactionCount: 0 };
    }

    lines?.forEach(line => {
      const date = new Date(line.journal_entries.entry_date);
      const monthKey = format(date, 'yyyy-MM');
      if (!monthMap[monthKey]) return;

      const debit = parseFloat(line.debit_amount || 0);
      const credit = parseFloat(line.credit_amount || 0);

      if (isDebitNormal) {
        monthMap[monthKey].inflow += debit;
        monthMap[monthKey].outflow += credit;
      } else {
        monthMap[monthKey].inflow += credit;
        monthMap[monthKey].outflow += debit;
      }
      monthMap[monthKey].transactionCount += 1;
    });

    const monthlyData = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthKey = format(targetDate, 'yyyy-MM');
      const entry = monthMap[monthKey] || { inflow: 0, outflow: 0, transactionCount: 0 };
      runningBalance += entry.inflow - entry.outflow;
      monthlyData.push({
        month: format(targetDate, 'MMM yyyy'),
        monthKey,
        balance: runningBalance,
        inflow: entry.inflow,
        outflow: entry.outflow,
        netFlow: entry.inflow - entry.outflow,
        transactionCount: entry.transactionCount,
      });
    }

    const balances = monthlyData.map(m => m.balance);
    const average = balances.length > 0 ? balances.reduce((a, b) => a + b, 0) / balances.length : 0;
    const max = balances.length > 0 ? Math.max(...balances) : 0;
    const min = balances.length > 0 ? Math.min(...balances) : 0;

    return {
      monthlyData,
      summary: {
        average,
        max,
        min,
        current: runningBalance,
        trend: calculateBalanceTrend(monthlyData)
      }
    };
  },

  async getAccountCashFlow(accountId, monthsBack = 12, profileId) {
    const now = new Date();
    const startDate = startOfMonth(subMonths(now, monthsBack - 1));

    const { data: lines, error } = await firstsavvy.supabase
      .from('journal_entry_lines')
      .select(`
        debit_amount,
        credit_amount,
        journal_entry_id,
        journal_entries!inner(entry_date, description),
        account:user_chart_of_accounts!inner(class)
      `)
      .eq('account_id', accountId)
      .eq('profile_id', profileId)
      .gte('journal_entries.entry_date', format(startDate, 'yyyy-MM-dd'))
      .order('entry_date', { foreignTable: 'journal_entries', ascending: false });

    if (error) throw error;

    const accountClass = await firstsavvy.supabase
      .from('user_chart_of_accounts')
      .select('class')
      .eq('id', accountId)
      .maybeSingle();

    const isDebitNormal = (accountClass.data?.class || 'asset') === 'asset' || (accountClass.data?.class || 'asset') === 'expense';

    const monthMap = {};
    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthKey = format(targetDate, 'yyyy-MM');
      monthMap[monthKey] = { inflow: 0, outflow: 0, transactionCount: 0 };
    }

    lines?.forEach(line => {
      const date = new Date(line.journal_entries.entry_date);
      const monthKey = format(date, 'yyyy-MM');
      if (!monthMap[monthKey]) return;

      const debit = parseFloat(line.debit_amount || 0);
      const credit = parseFloat(line.credit_amount || 0);

      if (isDebitNormal) {
        monthMap[monthKey].inflow += debit;
        monthMap[monthKey].outflow += credit;
      } else {
        monthMap[monthKey].inflow += credit;
        monthMap[monthKey].outflow += debit;
      }
      monthMap[monthKey].transactionCount += 1;
    });

    const monthlyData = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const targetDate = subMonths(now, i);
      const monthKey = format(targetDate, 'yyyy-MM');
      const entry = monthMap[monthKey] || { inflow: 0, outflow: 0, transactionCount: 0 };
      monthlyData.push({
        month: format(targetDate, 'MMM yyyy'),
        monthKey,
        inflow: entry.inflow,
        outflow: entry.outflow,
        netFlow: entry.inflow - entry.outflow,
        transactionCount: entry.transactionCount,
      });
    }

    const totalInflow = monthlyData.reduce((sum, m) => sum + m.inflow, 0);
    const totalOutflow = monthlyData.reduce((sum, m) => sum + m.outflow, 0);
    const avgInflow = monthlyData.filter(m => m.inflow > 0).length > 0
      ? totalInflow / monthlyData.filter(m => m.inflow > 0).length
      : 0;
    const avgOutflow = monthlyData.filter(m => m.outflow > 0).length > 0
      ? totalOutflow / monthlyData.filter(m => m.outflow > 0).length
      : 0;

    return {
      monthlyData,
      summary: {
        totalInflow,
        totalOutflow,
        avgInflow,
        avgOutflow,
        netFlow: totalInflow - totalOutflow,
        trend: calculateTrend(monthlyData.map(m => ({ ...m, totalSpent: m.outflow })))
      }
    };
  },

  async getAccountCounterparties(accountId, monthsBack = 12, profileId) {
    const now = new Date();
    const startDate = startOfMonth(subMonths(now, monthsBack - 1));

    const { data: lines, error } = await firstsavvy.supabase
      .from('journal_entry_lines')
      .select(`
        debit_amount,
        credit_amount,
        journal_entry_id,
        journal_entries!inner(entry_date, description)
      `)
      .eq('account_id', accountId)
      .eq('profile_id', profileId)
      .gte('journal_entries.entry_date', format(startDate, 'yyyy-MM-dd'))
      .order('entry_date', { foreignTable: 'journal_entries', ascending: false });

    if (error) throw error;

    const counterpartieMap = {};

    for (const line of lines || []) {
      const { data: siblingLines, error: sibError } = await firstsavvy.supabase
        .from('journal_entry_lines')
        .select(`
          debit_amount,
          credit_amount,
          account_id,
          account:user_chart_of_accounts!inner(id, display_name, class, icon, color)
        `)
        .eq('journal_entry_id', line.journal_entry_id)
        .neq('account_id', accountId)
        .eq('profile_id', profileId);

      if (sibError) continue;

      for (const sib of siblingLines || []) {
        const cpId = sib.account_id;
        if (!counterpartieMap[cpId]) {
          counterpartieMap[cpId] = {
            id: cpId,
            name: sib.account.display_name,
            class: sib.account.class,
            icon: sib.account.icon,
            color: sib.account.color,
            totalAmount: 0,
            transactionCount: 0,
          };
        }
        counterpartieMap[cpId].totalAmount += Math.abs(parseFloat(sib.debit_amount || 0) || parseFloat(sib.credit_amount || 0));
        counterpartieMap[cpId].transactionCount += 1;
      }
    }

    const counterparties = Object.values(counterpartieMap)
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, 8);

    return { counterparties };
  },

  async getComparativeAnalysis(categoryAccountId, profileId) {
    const now = new Date();
    const currentMonthStart = startOfMonth(now);
    const currentMonthEnd = endOfMonth(now);

    const lastYearDate = subMonths(now, 12);
    const lastYearMonthStart = startOfMonth(lastYearDate);
    const lastYearMonthEnd = endOfMonth(lastYearDate);

    const { data: currentMonthTxns } = await firstsavvy.supabase
      .from('transactions')
      .select('amount')
      .eq('profile_id', profileId)
      .eq('category_account_id', categoryAccountId)
      .eq('status', 'posted')
      .eq('type', 'expense')
      .gte('date', currentMonthStart.toISOString())
      .lte('date', currentMonthEnd.toISOString());

    const { data: lastYearTxns } = await firstsavvy.supabase
      .from('transactions')
      .select('amount')
      .eq('profile_id', profileId)
      .eq('category_account_id', categoryAccountId)
      .eq('status', 'posted')
      .eq('type', 'expense')
      .gte('date', lastYearMonthStart.toISOString())
      .lte('date', lastYearMonthEnd.toISOString());

    const currentTotal = currentMonthTxns?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
    const lastYearTotal = lastYearTxns?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
    const yearOverYearChange = lastYearTotal > 0 ? ((currentTotal - lastYearTotal) / lastYearTotal) * 100 : 0;

    const { data: allExpenses } = await firstsavvy.supabase
      .from('transactions')
      .select('amount, category_account_id')
      .eq('profile_id', profileId)
      .eq('status', 'posted')
      .eq('type', 'expense')
      .gte('date', currentMonthStart.toISOString())
      .lte('date', currentMonthEnd.toISOString());

    const totalExpenses = allExpenses?.reduce((sum, t) => sum + (t.amount || 0), 0) || 0;
    const percentOfTotal = totalExpenses > 0 ? (currentTotal / totalExpenses) * 100 : 0;

    return {
      currentMonth: currentTotal,
      lastYearSameMonth: lastYearTotal,
      yearOverYearChange,
      percentOfTotalExpenses: percentOfTotal
    };
  }
};

function calculateTrend(monthlyData) {
  if (monthlyData.length < 2) return 'stable';

  const recentMonths = monthlyData.slice(-3);
  const olderMonths = monthlyData.slice(0, Math.min(3, monthlyData.length - 3));

  const recentAvg = recentMonths.reduce((sum, m) => sum + m.totalSpent, 0) / recentMonths.length;
  const olderAvg = olderMonths.length > 0
    ? olderMonths.reduce((sum, m) => sum + m.totalSpent, 0) / olderMonths.length
    : recentAvg;

  if (recentAvg > olderAvg * 1.1) return 'increasing';
  if (recentAvg < olderAvg * 0.9) return 'decreasing';
  return 'stable';
}

function calculateFrequency(transactions) {
  if (transactions.length < 2) return 'occasional';

  const dates = transactions.map(t => parseISO(t.date)).sort((a, b) => a - b);
  const intervals = [];

  for (let i = 1; i < dates.length; i++) {
    intervals.push(differenceInDays(dates[i], dates[i - 1]));
  }

  const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;

  if (avgInterval <= 7) return 'weekly';
  if (avgInterval <= 14) return 'biweekly';
  if (avgInterval <= 31) return 'monthly';
  return 'occasional';
}

function calculateBalanceTrend(monthlyData) {
  if (monthlyData.length < 2) return 'stable';

  const recentMonths = monthlyData.slice(-3);
  const olderMonths = monthlyData.slice(0, Math.min(3, monthlyData.length - 3));

  const recentAvg = recentMonths.reduce((sum, m) => sum + m.balance, 0) / recentMonths.length;
  const olderAvg = olderMonths.length > 0
    ? olderMonths.reduce((sum, m) => sum + m.balance, 0) / olderMonths.length
    : recentAvg;

  if (recentAvg > olderAvg * 1.1) return 'increasing';
  if (recentAvg < olderAvg * 0.9) return 'decreasing';
  return 'stable';
}

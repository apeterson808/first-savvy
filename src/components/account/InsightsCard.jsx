import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, Landmark, TrendingUp, Wallet } from 'lucide-react';
import { formatCurrency } from '@/components/utils/formatters';
import { SpendingAndVendorCard } from '@/components/budgeting/SpendingAndVendorCard';
import { BudgetPerformanceCard } from '@/components/budgeting/BudgetPerformanceCard';
import { BalanceTrendChart } from '@/components/account/BalanceTrendChart';
import { CashFlowChart } from '@/components/account/CashFlowChart';

function InsightPanel({ title, icon: Icon, children, className = '' }) {
  return (
    <Card className={`overflow-hidden ${className}`}>
      <CardHeader className="flex flex-row items-center gap-2 space-y-0 px-3 py-2 border-b border-slate-100">
        <Icon className="h-3.5 w-3.5 text-slate-500" />
        <CardTitle className="text-xs font-semibold text-slate-700">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">{children}</CardContent>
    </Card>
  );
}

function SpendingSummaryCard({ historicalData, currentMonthSpending }) {
  const months = historicalData?.monthlyData || [];
  const summary = historicalData?.summary;
  const total = months.reduce((sum, month) => sum + (month.totalSpent || 0), 0);

  return (
    <InsightPanel title="Spending Summary" icon={BarChart3}>
      <div className="p-3 space-y-3">
        <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
          <p className="text-xs text-slate-500 mb-0.5">Spent This Month</p>
          <p className="text-xl font-bold text-rose-600 tabular-nums">{formatCurrency(currentMonthSpending || 0)}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-xs text-slate-500">Average Monthly</p>
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(summary?.average || 0)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">12-Month Total</p>
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(total)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Lowest Month</p>
            <p className="text-sm font-semibold text-forest-green tabular-nums">{formatCurrency(summary?.min || 0)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Highest Month</p>
            <p className="text-sm font-semibold text-burgundy tabular-nums">{formatCurrency(summary?.max || 0)}</p>
          </div>
        </div>
        {!months.length && <p className="text-xs text-slate-500">Spending insights will appear after transactions are recorded.</p>}
      </div>
    </InsightPanel>
  );
}

export function InsightsCard({
  account,
  budget,
  historicalData,
  vendorData,
  currentMonthSpending,
  performanceHistory,
  comparativeData,
  childAccounts,
  childBudgets,
  childSpending,
  childAnalytics,
  spendingOnlyMode = false,
  selectedMonth,
  onMonthChange,
  balanceData,
  cashFlowData,
  counterparties,
}) {
  const accountClass = account?.account_class || account?.class || 'asset';
  const isBudgetable = accountClass === 'expense' || accountClass === 'income';
  const isAssetOrLiability = accountClass === 'asset' || accountClass === 'liability';
  const hasBalanceData = Boolean(balanceData?.monthlyData?.length);
  const hasCashFlowData = Boolean(cashFlowData?.monthlyData?.length);
  const hasSpendingData = Boolean(historicalData?.monthlyData?.length);

  if (isBudgetable && !hasSpendingData && !budget) return null;
  if (!isBudgetable && !hasBalanceData && !hasCashFlowData) return null;

  if (isBudgetable) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        <InsightPanel title={spendingOnlyMode ? 'Spending Trend' : 'Budget Performance'} icon={spendingOnlyMode ? TrendingUp : BarChart3}>
          {spendingOnlyMode ? (
            <SpendingAndVendorCard historicalData={historicalData} budget={null} vendorData={vendorData} embedded />
          ) : (
            <BudgetPerformanceCard
              budget={budget}
              currentSpending={currentMonthSpending}
              performanceHistory={performanceHistory}
              comparativeData={comparativeData}
              historicalData={historicalData}
              childAccounts={childAccounts}
              childBudgets={childBudgets}
              childSpending={childSpending}
              childAnalytics={childAnalytics}
              parentName={account?.name || account?.display_name}
              account={account}
              selectedMonth={selectedMonth}
              onMonthChange={onMonthChange}
              embedded
              compact
            />
          )}
        </InsightPanel>
        {spendingOnlyMode ? (
          <SpendingSummaryCard historicalData={historicalData} currentMonthSpending={currentMonthSpending} />
        ) : (
          <InsightPanel title="Spending Trend" icon={TrendingUp}>
            <SpendingAndVendorCard historicalData={historicalData} budget={budget} vendorData={vendorData} embedded />
          </InsightPanel>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
      {hasBalanceData && (
        <InsightPanel title="Balance Trend" icon={TrendingUp}>
          <BalanceTrendChart balanceData={balanceData} accountClass={accountClass} embedded />
        </InsightPanel>
      )}
      {isAssetOrLiability && hasCashFlowData && (
        <InsightPanel title={accountClass === 'liability' ? 'Payments' : 'Cash Flow'} icon={Wallet}>
          <CashFlowChart cashFlowData={cashFlowData} counterparties={counterparties} accountClass={accountClass} embedded />
        </InsightPanel>
      )}
      {!hasBalanceData && hasCashFlowData && !isAssetOrLiability && (
        <InsightPanel title={accountClass === 'liability' ? 'Payments' : 'Cash Flow'} icon={Landmark}>
          <CashFlowChart cashFlowData={cashFlowData} counterparties={counterparties} accountClass={accountClass} embedded />
        </InsightPanel>
      )}
    </div>
  );
}

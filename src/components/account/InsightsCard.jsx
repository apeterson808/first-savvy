import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { BarChart3, Target, TrendingUp, Wallet } from 'lucide-react';
import { SpendingAndVendorCard } from '@/components/budgeting/SpendingAndVendorCard';
import { BudgetPerformanceCard } from '@/components/budgeting/BudgetPerformanceCard';
import { BalanceTrendChart } from '@/components/account/BalanceTrendChart';
import { CashFlowChart } from '@/components/account/CashFlowChart';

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
  const isEquity = accountClass === 'equity';

  const hasBudgetData = isBudgetable && !spendingOnlyMode && budget;
  const showBudgetTab = hasBudgetData;
  const showTrendTab = isBudgetable
    ? historicalData?.monthlyData
    : balanceData?.monthlyData?.length > 0;
  const showCashFlowTab = isAssetOrLiability && cashFlowData?.monthlyData?.length > 0;

  if (!showTrendTab && !showBudgetTab && !showCashFlowTab) return null;

  const tabs = [];
  if (showTrendTab) tabs.push('trend');
  if (showCashFlowTab) tabs.push('cashflow');
  if (showBudgetTab) tabs.push('budget');

  const [activeTab, setActiveTab] = useState(tabs[0] || 'trend');

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="px-3 pt-3 pb-2 border-b">
            <TabsList className="h-auto p-0.5 bg-transparent gap-0.5">
              {showTrendTab && (
                <TabsTrigger value="trend" className="flex items-center gap-1.5 h-7 px-2.5 text-xs">
                  {isBudgetable ? <BarChart3 className="w-3.5 h-3.5" /> : <TrendingUp className="w-3.5 h-3.5" />}
                  {isBudgetable ? 'Trend' : 'Balance'}
                </TabsTrigger>
              )}
              {showCashFlowTab && (
                <TabsTrigger value="cashflow" className="flex items-center gap-1.5 h-7 px-2.5 text-xs">
                  <Wallet className="w-3.5 h-3.5" />
                  {accountClass === 'liability' ? 'Payments' : 'Cash Flow'}
                </TabsTrigger>
              )}
              {showBudgetTab && (
                <TabsTrigger value="budget" className="flex items-center gap-1.5 h-7 px-2.5 text-xs">
                  <Target className="w-3.5 h-3.5" />
                  Budget
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {showTrendTab && (
            <TabsContent value="trend" className="mt-0">
              {isBudgetable ? (
                <SpendingAndVendorCard
                  historicalData={historicalData}
                  budget={budget}
                  vendorData={vendorData}
                />
              ) : (
                <BalanceTrendChart
                  balanceData={balanceData}
                  accountClass={accountClass}
                />
              )}
            </TabsContent>
          )}

          {showCashFlowTab && (
            <TabsContent value="cashflow" className="mt-0">
              <CashFlowChart
                cashFlowData={cashFlowData}
                counterparties={counterparties}
                accountClass={accountClass}
              />
            </TabsContent>
          )}

          {showBudgetTab && (
            <TabsContent value="budget" className="mt-0">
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
              />
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
}

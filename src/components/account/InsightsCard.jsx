import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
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
          <div className="px-4 pt-4 pb-2">
            <div className="inline-flex h-9 items-center border border-border rounded-lg bg-muted/30 p-1">
              <TabsList className="h-auto p-0 bg-transparent gap-0.5">
              {showTrendTab && (
                <TabsTrigger value="trend" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  {isBudgetable ? <BarChart3 className="w-3.5 h-3.5" /> : <TrendingUp className="w-3.5 h-3.5" />}
                  {isBudgetable ? 'Trend' : 'Balance'}
                </TabsTrigger>
              )}
              {showCashFlowTab && (
                <TabsTrigger value="cashflow" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Wallet className="w-3.5 h-3.5" />
                  {accountClass === 'liability' ? 'Payments' : 'Cash Flow'}
                </TabsTrigger>
              )}
              {showBudgetTab && (
                <TabsTrigger value="budget" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Target className="w-3.5 h-3.5" />
                  Budget
                </TabsTrigger>
              )}
              </TabsList>
            </div>
          </div>

          {showTrendTab && (
            <TabsContent value="trend" className="mt-0">
              {isBudgetable ? (
                <SpendingAndVendorCard
                  historicalData={historicalData}
                  budget={budget}
                  vendorData={vendorData}
                  embedded
                />
              ) : (
                <BalanceTrendChart
                  balanceData={balanceData}
                  accountClass={accountClass}
                  embedded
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
                embedded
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
                embedded
              />
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
}

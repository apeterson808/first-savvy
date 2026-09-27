import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { BarChart3, Target } from 'lucide-react';
import { SpendingAndVendorCard } from '@/components/budgeting/SpendingAndVendorCard';
import { BudgetPerformanceCard } from '@/components/budgeting/BudgetPerformanceCard';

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
}) {
  const accountClass = account?.account_class || account?.class || 'asset';
  const isBudgetable = accountClass === 'expense' || accountClass === 'income';
  const hasBudgetData = isBudgetable && !spendingOnlyMode && budget;

  const showBudgetTab = hasBudgetData;
  const showTrendTab = historicalData?.monthlyData;

  if (!showTrendTab && !showBudgetTab) return null;

  const tabs = [];
  if (showTrendTab) tabs.push('trend');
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
                  <BarChart3 className="w-3.5 h-3.5" />
                  Trend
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
              <SpendingAndVendorCard
                historicalData={historicalData}
                budget={budget}
                vendorData={vendorData}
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

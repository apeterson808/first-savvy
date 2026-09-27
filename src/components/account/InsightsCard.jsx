import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { BarChart3, Store, Target } from 'lucide-react';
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
  const showVendorsTab = historicalData?.monthlyData || vendorData?.vendors?.length > 0;
  const showTrendTab = historicalData?.monthlyData;

  if (!showTrendTab && !showBudgetTab) return null;

  const tabs = [];
  if (showTrendTab) tabs.push('trend');
  if (showVendorsTab) tabs.push('vendors');
  if (showBudgetTab) tabs.push('budget');

  const [activeTab, setActiveTab] = useState(tabs[0] || 'trend');

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="px-3 pt-3 pb-1">
            <TabsList className="w-full">
              {showTrendTab && (
                <TabsTrigger value="trend" className="flex-1 flex items-center justify-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span className="text-xs">Trend</span>
                </TabsTrigger>
              )}
              {showVendorsTab && (
                <TabsTrigger value="vendors" className="flex-1 flex items-center justify-center gap-1.5">
                  <Store className="w-3.5 h-3.5" />
                  <span className="text-xs">Vendors</span>
                </TabsTrigger>
              )}
              {showBudgetTab && (
                <TabsTrigger value="budget" className="flex-1 flex items-center justify-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  <span className="text-xs">Budget</span>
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

          {showVendorsTab && (
            <TabsContent value="vendors" className="mt-0">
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

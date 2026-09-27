import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { BarChart3, ChevronLeft, ChevronRight, Target, TrendingUp, Wallet } from 'lucide-react';
import { format, subMonths, addMonths, isSameMonth } from 'date-fns';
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
  const hasMultipleTabs = tabs.length > 1;

  const activeMonth = selectedMonth || new Date();
  const now = new Date();
  const canGoForward = !isSameMonth(activeMonth, now);
  const monthLabel = format(activeMonth, 'MMMM yyyy');
  const handlePreviousMonth = () => onMonthChange?.(subMonths(activeMonth, 1));
  const handleNextMonth = () => { if (canGoForward) onMonthChange?.(addMonths(activeMonth, 1)); };
  const showMonthPicker = activeTab === 'budget' && showBudgetTab;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
            {hasMultipleTabs ? (
            <div className="inline-flex h-9 items-center rounded-lg bg-muted p-1 gap-0.5 border border-slate-200">
              <TabsList className="h-auto p-0 bg-transparent gap-0.5">
              {showTrendTab && (
                <TabsTrigger value="trend" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm text-muted-foreground hover:text-foreground transition-all">
                  {isBudgetable ? <BarChart3 className="w-3.5 h-3.5" /> : <TrendingUp className="w-3.5 h-3.5" />}
                  {isBudgetable ? 'Trend' : 'Balance'}
                </TabsTrigger>
              )}
              {showCashFlowTab && (
                <TabsTrigger value="cashflow" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm text-muted-foreground hover:text-foreground transition-all">
                  <Wallet className="w-3.5 h-3.5" />
                  {accountClass === 'liability' ? 'Payments' : 'Cash Flow'}
                </TabsTrigger>
              )}
              {showBudgetTab && (
                <TabsTrigger value="budget" className="flex items-center gap-1.5 h-8 px-3 text-xs rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm text-muted-foreground hover:text-foreground transition-all">
                  <Target className="w-3.5 h-3.5" />
                  Budget
                </TabsTrigger>
              )}
              </TabsList>
            </div>
            ) : (
              <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                {isBudgetable ? <BarChart3 className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                {isBudgetable ? 'Trend' : 'Balance'}
              </div>
            )}
            {showMonthPicker && (
              <div className="flex h-9 items-center border border-border rounded-lg bg-background px-1">
                <Button variant="ghost" size="sm" onClick={handlePreviousMonth} className="h-7 w-7 p-0">
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="text-xs font-medium text-slate-700 min-w-[120px] text-center">{monthLabel}</span>
                <Button variant="ghost" size="sm" onClick={handleNextMonth} disabled={!canGoForward} className="h-7 w-7 p-0 disabled:opacity-30">
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          {showTrendTab && (
            <TabsContent value="trend" className="mt-0">
              {isBudgetable ? (
                <SpendingAndVendorCard
                  historicalData={historicalData}
                  budget={spendingOnlyMode ? null : budget}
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

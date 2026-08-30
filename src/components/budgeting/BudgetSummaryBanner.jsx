import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { format } from 'date-fns';
import { convertCadence } from '@/utils/cadenceUtils';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCurrencyDetailed(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function BudgetSummaryBanner({
  hoveredCategory,
  totalIncomeActual,
  totalIncomeBudgeted,
  totalExpenseActual,
  totalExpenseBudgeted,
  netActual,
  netBudgeted,
  monthStart,
  monthEnd,
}) {
  return (
    <Card className="shadow-sm border-slate-200 bg-white">
      <CardContent className="p-3 md:p-4">
        {hoveredCategory ? (
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-3 h-3 rounded flex-shrink-0" style={{ backgroundColor: hoveredCategory.color }} />
              <h3 className="text-sm font-semibold text-slate-900 truncate">{hoveredCategory.name}</h3>
              <span className="text-[10px] text-slate-500 whitespace-nowrap">
                {((hoveredCategory.spent / hoveredCategory.budgeted) * 100).toFixed(1)}% used
              </span>
            </div>
            <div className="flex items-center gap-4 md:gap-6 ml-auto">
              <div className="text-right">
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Budgeted</div>
                <div className="text-base font-bold text-slate-900">{formatCurrencyDetailed(hoveredCategory.budgeted)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Actual</div>
                <div className="text-base font-bold text-slate-900">{formatCurrencyDetailed(hoveredCategory.spent)}</div>
              </div>
              <div className="text-right border-l pl-4 md:pl-6">
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Remaining</div>
                <div className={`text-base font-bold ${hoveredCategory.budgeted - hoveredCategory.spent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {hoveredCategory.budgeted - hoveredCategory.spent >= 0 ? '+' : '-'}{formatCurrencyDetailed(Math.abs(hoveredCategory.budgeted - hoveredCategory.spent))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4 flex-wrap">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900">Budget Overview</h3>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {format(monthStart, 'MMM d')} - {format(monthEnd, 'MMM d, yyyy')}
              </p>
            </div>
            <div className="flex items-center gap-4 md:gap-6 ml-auto">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3 text-green-600 flex-shrink-0" />
                <div>
                  <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Income</div>
                  <div className="text-base font-bold text-slate-900">{formatCurrencyDetailed(totalIncomeActual)}</div>
                  <div className="text-[10px] text-slate-500">of {formatCurrencyDetailed(totalIncomeBudgeted)}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <TrendingDown className="w-3 h-3 text-red-600 flex-shrink-0" />
                <div>
                  <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Expenses</div>
                  <div className="text-base font-bold text-slate-900">{formatCurrencyDetailed(totalExpenseActual)}</div>
                  <div className="text-[10px] text-slate-500">of {formatCurrencyDetailed(totalExpenseBudgeted)}</div>
                </div>
              </div>
              <div className="border-l pl-4 md:pl-6">
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">Net</div>
                <div className={`text-base font-bold ${netActual >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {netActual >= 0 ? '+' : '-'}{formatCurrencyDetailed(Math.abs(netActual))}
                </div>
                <div className="text-[10px] text-slate-500">
                  vs {netBudgeted >= 0 ? '+' : '-'}{formatCurrencyDetailed(Math.abs(netBudgeted))}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

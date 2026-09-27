import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, HandCoins } from 'lucide-react';
import { format, isWithinInterval, startOfMonth, endOfMonth } from 'date-fns';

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

const RECEIVABLE_TYPES = ['Accounts Receivable', 'Reimbursable Expenses'];
const PAYABLE_TYPES = ['Accounts Payable'];

export default function ReimbursablesCard({ transactions = [], categories = [], selectedMonth = new Date() }) {
  const { owedToYou, youOwe, totalOwedToYou, totalYouOwe } = useMemo(() => {
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);

    const receivableCategoryIds = new Set(
      categories
        .filter((c) => RECEIVABLE_TYPES.includes(c.account_type) || RECEIVABLE_TYPES.includes(c.account_detail))
        .map((c) => c.id)
    );
    const payableCategoryIds = new Set(
      categories
        .filter((c) => PAYABLE_TYPES.includes(c.account_type) || PAYABLE_TYPES.includes(c.account_detail))
        .map((c) => c.id)
    );

    const inMonth = (t) => {
      if (!t.date) return false;
      const d = new Date(t.date);
      if (isNaN(d.getTime())) return false;
      return isWithinInterval(d, { start: monthStart, end: monthEnd });
    };

    const owedToYou = transactions
      .filter((t) => t.category_account_id && receivableCategoryIds.has(t.category_account_id) && inMonth(t))
      .map((t) => ({
        id: t.id,
        date: t.date,
        description: t.description || t.original_description || 'Untitled',
        amount: Math.abs(parseFloat(t.amount) || 0),
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const youOwe = transactions
      .filter((t) => t.category_account_id && payableCategoryIds.has(t.category_account_id) && inMonth(t))
      .map((t) => ({
        id: t.id,
        date: t.date,
        description: t.description || t.original_description || 'Untitled',
        amount: Math.abs(parseFloat(t.amount) || 0),
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    return {
      owedToYou,
      youOwe,
      totalOwedToYou: owedToYou.reduce((sum, t) => sum + t.amount, 0),
      totalYouOwe: youOwe.reduce((sum, t) => sum + t.amount, 0),
    };
  }, [transactions, categories, selectedMonth]);

  const hasAny = owedToYou.length > 0 || youOwe.length > 0;

  if (!hasAny) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Reimbursables</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col items-center justify-center h-32 text-sm text-slate-400 gap-2">
            <HandCoins className="w-6 h-6 text-slate-300" />
            <span>No reimbursables this month</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Reimbursables</p>
      </CardHeader>
      <CardContent className="pt-3 space-y-3">
        {owedToYou.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ArrowDownLeft className="w-3.5 h-3.5 text-green-600" />
                <span className="text-xs font-semibold text-slate-700">Owed to You</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-green-600">
                {formatCurrency(totalOwedToYou)}
              </span>
            </div>
            <div className="space-y-1">
              {owedToYou.map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between text-xs py-1"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {format(new Date(t.date), 'MMM d')}
                    </span>
                    <span className="text-slate-700 truncate">{t.description}</span>
                  </div>
                  <span className="text-slate-900 font-medium tabular-nums shrink-0 ml-2">
                    {formatCurrencyDetailed(t.amount)}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {youOwe.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-orange-600" />
                <span className="text-xs font-semibold text-slate-700">You Owe</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-orange-600">
                {formatCurrency(totalYouOwe)}
              </span>
            </div>
            <div className="space-y-1">
              {youOwe.map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between text-xs py-1"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {format(new Date(t.date), 'MMM d')}
                    </span>
                    <span className="text-slate-700 truncate">{t.description}</span>
                  </div>
                  <span className="text-slate-900 font-medium tabular-nums shrink-0 ml-2">
                    {formatCurrencyDetailed(t.amount)}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t pt-2.5">
          <span className="text-[10px] text-slate-500">Net</span>
          <span
            className={`text-sm font-bold tabular-nums ${
              totalOwedToYou - totalYouOwe >= 0 ? 'text-green-600' : 'text-orange-600'
            }`}
          >
            {formatCurrency(totalOwedToYou - totalYouOwe)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

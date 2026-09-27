import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, HandCoins } from 'lucide-react';
import * as Icons from 'lucide-react';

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

export default function ReimbursablesCard({ transactions = [], accounts = [] }) {
  const { receivableAccounts, payableAccounts, totalOwedToYou, totalYouOwe } = useMemo(() => {
    const receivableAccountIds = new Set(
      accounts
        .filter((a) => RECEIVABLE_TYPES.includes(a.account_type) || RECEIVABLE_TYPES.includes(a.account_detail))
        .map((a) => a.id)
    );
    const payableAccountIds = new Set(
      accounts
        .filter((a) => PAYABLE_TYPES.includes(a.account_type) || PAYABLE_TYPES.includes(a.account_detail))
        .map((a) => a.id)
    );

    const sumByAccount = (accountIds) => {
      const totals = {};
      transactions
        .filter((t) => t.category_account_id && accountIds.has(t.category_account_id) && t.status === 'posted')
        .forEach((t) => {
          const key = t.category_account_id;
          totals[key] = (totals[key] || 0) + Math.abs(parseFloat(t.amount) || 0);
        });
      return totals;
    };

    const receivableTotals = sumByAccount(receivableAccountIds);
    const payableTotals = sumByAccount(payableAccountIds);

    const buildAccountItems = (accountIds, totals) => {
      return accounts
        .filter((a) => accountIds.has(a.id) && (totals[a.id] || 0) > 0)
        .map((a) => ({
          id: a.id,
          name: a.display_name || a.account_type || 'Unknown',
          icon: a.icon,
          color: a.color,
          amount: totals[a.id] || 0,
        }))
        .sort((a, b) => b.amount - a.amount);
    };

    const receivableAccounts = buildAccountItems(receivableAccountIds, receivableTotals);
    const payableAccounts = buildAccountItems(payableAccountIds, payableTotals);

    return {
      receivableAccounts,
      payableAccounts,
      totalOwedToYou: receivableAccounts.reduce((sum, a) => sum + a.amount, 0),
      totalYouOwe: payableAccounts.reduce((sum, a) => sum + a.amount, 0),
    };
  }, [transactions, accounts]);

  const hasAny = receivableAccounts.length > 0 || payableAccounts.length > 0;

  if (!hasAny) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Reimbursables</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col items-center justify-center h-32 text-sm text-slate-400 gap-2">
            <HandCoins className="w-6 h-6 text-slate-300" />
            <span>No reimbursables outstanding</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const renderAccountRow = (acct, isIncome) => {
    const IconComponent = acct.icon && Icons[acct.icon] ? Icons[acct.icon] : Icons.Circle;
    const iconColor = acct.color || (isIncome ? '#16a34a' : '#ea580c');

    return (
      <motion.div
        key={acct.id}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center justify-between text-xs py-1.5"
      >
        <div className="flex items-center gap-2 min-w-0">
          <IconComponent className="w-3.5 h-3.5 shrink-0" style={{ color: iconColor }} />
          <span className="text-slate-700 truncate">{acct.name}</span>
        </div>
        <span className="text-slate-900 font-medium tabular-nums shrink-0 ml-2">
          {formatCurrencyDetailed(acct.amount)}
        </span>
      </motion.div>
    );
  };

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Reimbursables</p>
      </CardHeader>
      <CardContent className="pt-3 space-y-3">
        {receivableAccounts.length > 0 && (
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
            <div className="space-y-0.5">
              {receivableAccounts.map((a) => renderAccountRow(a, true))}
            </div>
          </div>
        )}

        {payableAccounts.length > 0 && (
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
            <div className="space-y-0.5">
              {payableAccounts.map((a) => renderAccountRow(a, false))}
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

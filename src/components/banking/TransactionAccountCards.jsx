import React, { useMemo } from 'react';
import { CreditCard, Landmark } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatCurrency } from '../utils/formatters';
import { getAccountDisplayName } from '../utils/constants';

function getAccountBalance(account, transactions) {
  const storedBalance = account.balance ?? account.current_balance ?? account.savvy_balance;
  if (storedBalance !== null && storedBalance !== undefined && Number.isFinite(Number(storedBalance))) {
    return Number(storedBalance);
  }

  return transactions
    .filter(transaction => transaction.status === 'posted' && transaction.bank_account_id === account.id)
    .reduce((total, transaction) => total + Number(transaction.amount || 0), 0);
}

export default function TransactionAccountCards({ accounts, pendingTransactions, transactions, selectedAccount, onSelect }) {
  const accountsWithPendingTransactions = useMemo(() => {
    const accountIds = new Set(pendingTransactions.map(transaction => transaction.bank_account_id));
    return accounts.filter(account => accountIds.has(account.id));
  }, [accounts, pendingTransactions]);

  if (accountsWithPendingTransactions.length === 0) return null;

  return (
    <div className="-mx-4 px-4 pb-4 overflow-x-auto">
      <div className="flex gap-3 min-w-max">
        {accountsWithPendingTransactions.map(account => {
          const isSelected = selectedAccount === account.id;
          const accountType = account.account_type || account.account_detail || '';
          const isCreditCard = account.class === 'liability' || accountType.toLowerCase().includes('credit');
          const Icon = isCreditCard ? CreditCard : Landmark;
          const displayName = getAccountDisplayName(account);
          const accountNumber = account.account_number || account.account_number_last4;

          return (
            <button
              key={account.id}
              type="button"
              onClick={() => onSelect(account.id)}
              className="text-left shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
              aria-pressed={isSelected}
            >
              <Card className={`w-[248px] min-h-[116px] transition-all ${
                isSelected
                  ? 'border-emerald-600 ring-1 ring-emerald-600 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              }`}>
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      isCreditCard ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-700">
                        {displayName}{accountNumber ? ` (${accountNumber})` : ''}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">Savvy Balance</p>
                      <p className="text-lg font-semibold leading-6 text-slate-900">
                        {formatCurrency(getAccountBalance(account, transactions))}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </div>
  );
}

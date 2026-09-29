import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, HandCoins } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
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
  }).format(Math.abs(amount));
}

const RECEIVABLE_TYPES = ['Accounts Receivable', 'Reimbursable Expenses'];
const PAYABLE_TYPES = ['Accounts Payable'];

export default function ReimbursablesCard({ transactions = [], accounts = [] }) {
  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => firstsavvy.entities.Contact.list('name', 1000),
  });

  const { personBalances, totalOwedToYou, totalYouOwe } = useMemo(() => {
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
    const allIouAccountIds = new Set([...receivableAccountIds, ...payableAccountIds]);

    const contactMap = new Map(contacts.map((c) => [c.id, c]));

    const balances = {};

    transactions
      .filter((t) => t.category_account_id && allIouAccountIds.has(t.category_account_id) && t.status === 'posted')
      .forEach((t) => {
        const contactId = t.contact_id;
        if (!contactId) return;

        const isReceivable = receivableAccountIds.has(t.category_account_id);
        const amount = Math.abs(parseFloat(t.amount) || 0);

        if (!balances[contactId]) {
          const contact = contactMap.get(contactId);
          balances[contactId] = {
            id: contactId,
            name: contact?.name || 'Unknown',
            avatarUrl: contact?.avatar_url || null,
            owedToYou: 0,
            youOwe: 0,
          };
        }

        if (isReceivable) {
          if (t.type === 'expense') {
            balances[contactId].owedToYou += amount;
          } else {
            balances[contactId].youOwe += amount;
          }
        } else {
          if (t.type === 'expense') {
            balances[contactId].youOwe += amount;
          } else {
            balances[contactId].owedToYou += amount;
          }
        }
      });

    const personBalances = Object.values(balances)
      .map((b) => ({
        ...b,
        net: b.owedToYou - b.youOwe,
      }))
      .filter((b) => b.net !== 0)
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

    const totalOwedToYou = personBalances
      .filter((b) => b.net > 0)
      .reduce((sum, b) => sum + b.net, 0);
    const totalYouOwe = personBalances
      .filter((b) => b.net < 0)
      .reduce((sum, b) => sum + Math.abs(b.net), 0);

    return { personBalances, totalOwedToYou, totalYouOwe };
  }, [transactions, accounts, contacts]);

  const hasAny = personBalances.length > 0;

  if (!hasAny) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">IOUs</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col items-center justify-center h-32 text-sm text-slate-400 gap-2">
            <HandCoins className="w-6 h-6 text-slate-300" />
            <span>No IOUs</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const owedToYou = personBalances.filter((p) => p.net > 0);
  const youOwe = personBalances.filter((p) => p.net < 0);

  const renderPersonRow = (person, isOwedToYou) => {
    return (
      <motion.div
        key={person.id}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center justify-between text-xs py-1.5"
      >
        <div className="flex items-center gap-2 min-w-0">
          {person.avatarUrl ? (
            <img
              src={person.avatarUrl}
              alt=""
              className="w-5 h-5 rounded-full shrink-0 object-cover"
            />
          ) : (
            <div
              className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[10px] font-semibold ${
                isOwedToYou ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
              }`}
            >
              {person.name.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="text-slate-700 truncate">{person.name}</span>
        </div>
        <span
          className={`font-medium tabular-nums shrink-0 ml-2 ${
            isOwedToYou ? 'text-green-600' : 'text-orange-600'
          }`}
        >
          {isOwedToYou ? '+' : '-'}
          {formatCurrencyDetailed(person.net)}
        </span>
      </motion.div>
    );
  };

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-4 px-4">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">IOUs</p>
      </CardHeader>
      <CardContent className="pt-3 space-y-3">
        {owedToYou.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ArrowDownLeft className="w-3.5 h-3.5 text-green-600" />
                <span className="text-xs font-semibold text-slate-700">Owed to you</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-green-600">
                +{formatCurrency(totalOwedToYou)}
              </span>
            </div>
            <div className="space-y-0.5">
              {owedToYou.map((p) => renderPersonRow(p, true))}
            </div>
          </div>
        )}

        {youOwe.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-orange-600" />
                <span className="text-xs font-semibold text-slate-700">You owe</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-orange-600">
                -{formatCurrency(totalYouOwe)}
              </span>
            </div>
            <div className="space-y-0.5">
              {youOwe.map((p) => renderPersonRow(p, false))}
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
            {totalOwedToYou - totalYouOwe >= 0 ? '+' : '-'}
            {formatCurrency(Math.abs(totalOwedToYou - totalYouOwe))}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

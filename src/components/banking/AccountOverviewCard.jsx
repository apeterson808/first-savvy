import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Landmark, Hash, CalendarClock, History, Upload, Edit2, Download,
  Printer, Trash2, MoreHorizontal, RefreshCw, CheckCircle2, AlertCircle,
  Clock, TrendingUp, TrendingDown, Minus,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/components/utils/formatters';

function StatusBadge({ bankBalance, savvyBalance, pendingCount, lastSyncedAt }) {
  const hasBankBalance = bankBalance !== null && bankBalance !== undefined;
  const difference = hasBankBalance ? bankBalance - savvyBalance : 0;
  const isReconciled = hasBankBalance && Math.abs(difference) < 0.01;

  if (!hasBankBalance) {
    return (
      <Badge variant="outline" className="gap-1 text-xs h-6 bg-slate-50 border-slate-200 text-slate-500">
        <Clock className="w-3 h-3" />
        Not synced
      </Badge>
    );
  }

  if (isReconciled) {
    return (
      <Badge variant="outline" className="gap-1 text-xs h-6 bg-emerald-50 border-emerald-200 text-emerald-700">
        <CheckCircle2 className="w-3 h-3" />
        Reconciled
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="gap-1 text-xs h-6 bg-amber-50 border-amber-200 text-amber-700">
      <AlertCircle className="w-3 h-3" />
      Needs review
    </Badge>
  );
}

function MetaItem({ icon: Icon, label, children }) {
  if (!children) return null;
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <Icon className="w-3 h-3 text-slate-400 flex-shrink-0" />
      <span className="text-xs text-slate-400 hidden sm:inline">{label}:</span>
      <span className="text-xs text-slate-600 truncate">{children}</span>
    </div>
  );
}

export function AccountOverviewCard({
  account,
  endingBalance,
  beginningBalance,
  analytics,
  transactionCount,
  pendingCount = 0,
  isBankAccount,
  onEdit,
  onImport,
  onExport,
  onPrint,
  onDelete,
  onRefresh,
  isRefreshing = false,
}) {
  if (!account) return null;

  const accountClass = account.account_class || account.class || 'asset';
  const isAssetOrLiability = accountClass === 'asset' || accountClass === 'liability';
  const isEquity = accountClass === 'equity';
  const isDebitNormal = accountClass === 'asset' || accountClass === 'expense';

  const hasBankBalance = account.bank_balance !== null && account.bank_balance !== undefined;
  const bankBalance = hasBankBalance ? parseFloat(account.bank_balance) : null;
  const savvyBalance = parseFloat(endingBalance || 0);
  const difference = hasBankBalance ? bankBalance - savvyBalance : null;
  const isReconciled = hasBankBalance && Math.abs(difference) < 0.01;

  const balanceColor = isAssetOrLiability
    ? (accountClass === 'asset' ? 'text-emerald-600' : 'text-rose-600')
    : isEquity
      ? 'text-blue-600'
      : 'text-slate-900';

  const diffColor = difference !== null
    ? (difference >= 0 ? 'text-emerald-600' : 'text-rose-600')
    : 'text-slate-400';

  const netChange = beginningBalance !== null ? (endingBalance - beginningBalance) : null;
  const netChangeColor = netChange !== null
    ? (netChange >= 0 ? 'text-emerald-600' : 'text-rose-600')
    : '';

  const displayName = account.display_name || account.name || 'Account';

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-3 sm:p-4">
        {/* Row 1: Identity + Actions */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-semibold leading-tight truncate">
                {displayName}
              </h1>
              {account.account_number && (
                <span className="text-xs text-slate-400 font-mono">
                  #{account.account_number}
                </span>
              )}
              <StatusBadge
                bankBalance={bankBalance}
                savvyBalance={savvyBalance}
                pendingCount={pendingCount}
                lastSyncedAt={account.last_synced_at}
              />
              {pendingCount > 0 && (
                <Badge variant="secondary" className="gap-1 text-xs h-6">
                  <Clock className="w-3 h-3" />
                  {pendingCount} pending
                </Badge>
              )}
            </div>
            {/* Metadata row */}
            <div className="flex items-center gap-3 flex-wrap mt-1.5">
              <MetaItem icon={Landmark} label="Institution">
                {account.institution_name || account.bank_name || account.institution}
              </MetaItem>
              <MetaItem icon={Hash} label="Acct">
                {account.account_number_last4 ? `••••${account.account_number_last4}` : null}
              </MetaItem>
              <MetaItem icon={CalendarClock} label="Statement">
                {account.statement_end_date
                  ? format(parseISO(account.statement_end_date), 'MMM d, yyyy')
                  : null}
              </MetaItem>
              <MetaItem icon={History} label="Synced">
                {account.last_synced_at
                  ? format(new Date(account.last_synced_at), 'MMM d, h:mm a')
                  : null}
              </MetaItem>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {isBankAccount && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onRefresh}
                      disabled={isRefreshing}
                      className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Refresh balance</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <Button variant="outline" size="sm" onClick={onImport} className="h-8 gap-1.5 hidden sm:flex">
              <Upload className="w-3.5 h-3.5" />
              <span className="text-xs">Import</span>
            </Button>
            <Button variant="outline" size="sm" onClick={onEdit} className="h-8 gap-1.5 hidden sm:flex">
              <Edit2 className="w-3.5 h-3.5" />
              <span className="text-xs">Edit</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={onImport} className="gap-2 sm:hidden">
                  <Upload className="w-3.5 h-3.5" />
                  Import
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit} className="gap-2 sm:hidden">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onExport} className="gap-2">
                  <Download className="w-3.5 h-3.5" />
                  Export
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onPrint} className="gap-2">
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="gap-2 text-destructive focus:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Row 2: Balance summary */}
        <div className="flex items-end justify-between gap-4 flex-wrap">
          {/* Primary balance */}
          <div className="flex items-baseline gap-2">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">
                {isEquity ? (account.account_detail === 'opening_balance_equity' ? 'Total Opening Balances' : 'Current Balance') : 'Savvy Balance'}
              </p>
              <p className={`text-2xl font-bold ${balanceColor} leading-none`}>
                {formatCurrency(savvyBalance)}
              </p>
            </div>
          </div>

          {/* Secondary balances */}
          {isAssetOrLiability && (
            <div className="flex items-end gap-4 sm:gap-6">
              {hasBankBalance && (
                <div className="text-right">
                  <p className="text-xs text-slate-500 mb-0.5">Bank Balance</p>
                  <p className="text-sm font-semibold text-slate-700 leading-none">
                    {formatCurrency(bankBalance)}
                  </p>
                </div>
              )}
              {hasBankBalance && (
                <div className="text-right">
                  <p className="text-xs text-slate-500 mb-0.5">Difference</p>
                  <p className={`text-sm font-semibold ${diffColor} leading-none flex items-center justify-end gap-0.5`}>
                    {difference > 0 && <TrendingUp className="w-3 h-3" />}
                    {difference < 0 && <TrendingDown className="w-3 h-3" />}
                    {difference === 0 && <Minus className="w-3 h-3" />}
                    {formatCurrency(Math.abs(difference))}
                  </p>
                </div>
              )}
              {netChange !== null && (
                <div className="text-right">
                  <p className="text-xs text-slate-500 mb-0.5">Net Change</p>
                  <p className={`text-sm font-semibold ${netChangeColor} leading-none`}>
                    {netChange >= 0 ? '+' : ''}{formatCurrency(netChange)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Equity: show beginning + net change */}
          {isEquity && account.account_detail !== 'opening_balance_equity' && beginningBalance !== null && (
            <div className="flex items-end gap-4 sm:gap-6">
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-0.5">Beginning</p>
                <p className="text-sm font-semibold text-slate-700 leading-none">
                  {formatCurrency(beginningBalance)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-0.5">Net Change</p>
                <p className={`text-sm font-semibold ${netChangeColor} leading-none`}>
                  {netChange >= 0 ? '+' : ''}{formatCurrency(netChange)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Reconciliation hint */}
        {isAssetOrLiability && hasBankBalance && !isReconciled && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50/60 rounded-md px-2 py-1">
            <AlertCircle className="w-3 h-3 flex-shrink-0" />
            <span>
              {pendingCount > 0
                ? `${pendingCount} pending transaction${pendingCount > 1 ? 's' : ''} may explain the difference.`
                : 'Bank balance differs from your register. Review recent transactions.'}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

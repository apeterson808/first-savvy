import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
  Landmark, Hash, CalendarClock, History, Edit2, Download,
  Printer, Trash2, MoreHorizontal, RefreshCw, Clock, Link2, Car,
  CreditCard as CreditCardIcon, Circle, Save, X, TrendingUp, TrendingDown, Minus,
} from 'lucide-react';
import * as Icons from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/components/utils/formatters';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { toast } from 'sonner';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import AppearancePicker from '@/components/common/AppearancePicker';
import { updateAccountIconColor } from '@/api/chartOfAccounts';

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

function ChildBudgetRow({ child, childBudget, childAmount, convertAmount }) {
  const [isActive, setIsActive] = useState(childBudget?.is_active ?? true);
  const [rolloverEnabled, setRolloverEnabled] = useState(childBudget?.rollover_enabled ?? false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setIsActive(childBudget?.is_active ?? true);
    setRolloverEnabled(childBudget?.rollover_enabled ?? false);
  }, [childBudget?.is_active, childBudget?.rollover_enabled]);

  const updateMutation = useMutation({
    mutationFn: async (updates) => {
      if (!childBudget?.id) return;
      return await firstsavvy.entities.Budget.update(childBudget.id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['budgets']);
      queryClient.invalidateQueries(['child-budgets']);
      toast.success('Updated');
    },
    onError: (error) => toast.error(`Failed: ${error.message}`)
  });

  const ChildIcon = child.icon && Icons[child.icon] ? Icons[child.icon] : Circle;
  const iconColor = child.color || '#94a3b8';

  if (!childBudget) return null;

  return (
    <TooltipProvider>
      <div className="contents">
        <div className="flex items-center gap-3 pl-8">
          <div className="flex-shrink-0 w-4">
            <ChildIcon className="h-4 w-4" style={{ color: iconColor }} />
          </div>
          <span className="text-base font-medium text-slate-700 whitespace-nowrap">{child.display_name}</span>
        </div>

        <span className="text-base font-semibold text-slate-700 whitespace-nowrap text-right tabular-nums" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {childAmount !== null
            ? <>{formatCurrency(childAmount)}<span className="text-sm font-normal text-slate-400">/mo</span></>
            : <span className="text-sm font-normal text-slate-400">—</span>
          }
        </span>

        <div className="flex items-center justify-end gap-2">
          <Label htmlFor={`is_active_child_${child.id}`} className="text-xs text-muted-foreground whitespace-nowrap">
            {isActive ? 'Active' : 'Inactive'}
          </Label>
          <Switch
            id={`is_active_child_${child.id}`}
            checked={isActive}
            onCheckedChange={(checked) => {
              setIsActive(checked);
              updateMutation.mutate({ is_active: checked });
            }}
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <Label htmlFor={`rollover_child_${child.id}`} className="text-xs text-muted-foreground whitespace-nowrap">
            Rollover
          </Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Switch
                  id={`rollover_child_${child.id}`}
                  checked={rolloverEnabled}
                  onCheckedChange={(checked) => {
                    setRolloverEnabled(checked);
                    updateMutation.mutate({ rollover_enabled: checked });
                  }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
              <p>Unused budget accumulates monthly. Perfect for periodic expenses.</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  );
}

function LinkedAccountRow({ linkedAccount, onNavigate }) {
  return (
    <div
      className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
      onClick={onNavigate}
    >
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
          {linkedAccount.entityType === 'Asset' ? (
            <Car className="w-3.5 h-3.5 text-primary" />
          ) : (
            <CreditCardIcon className="w-3.5 h-3.5 text-primary" />
          )}
        </div>
        <div>
          <p className="font-medium text-sm">{linkedAccount.name}</p>
          <Badge variant="outline" className="text-xs capitalize h-4 mt-0.5">
            {linkedAccount.type}
          </Badge>
        </div>
      </div>
      <div className="text-right">
        <p className={`text-sm font-semibold ${linkedAccount.entityType === 'Liability' ? 'text-rose-600' : 'text-emerald-600'}`}>
          {formatCurrency(linkedAccount.current_balance || 0)}
        </p>
      </div>
    </div>
  );
}

const CLASS_LABELS = {
  asset: 'Asset',
  liability: 'Liability',
  equity: 'Equity',
  income: 'Income',
  expense: 'Expense',
};

function convertAmount(amount, fromCadence, toCadence) {
  if (fromCadence === toCadence) return amount;
  const conversions = {
    daily: { daily: 1, weekly: 7, monthly: 30.44, yearly: 365.25 },
    weekly: { daily: 1/7, weekly: 1, monthly: 4.35, yearly: 52.18 },
    monthly: { daily: 1/30.44, weekly: 1/4.35, monthly: 1, yearly: 12 },
    yearly: { daily: 1/365.25, weekly: 1/52.18, monthly: 1/12, yearly: 1 }
  };
  return amount * conversions[fromCadence][toCadence];
}

export function AccountHeaderCard({
  account,
  endingBalance,
  beginningBalance,
  analytics,
  transactionCount,
  pendingCount = 0,
  isBankAccount,
  onEdit,
  onExport,
  onPrint,
  onDelete,
  onRefresh,
  isRefreshing = false,
  budget,
  childAccounts = [],
  childBudgets = [],
  isBudgetEditMode = false,
  onBudgetEditChange,
  spendingOnlyMode = false,
  currentMonthSpending = 0,
  historicalData,
  linkedAccounts = [],
  onNavigateToLinked,
}) {
  const accountClass = account?.account_class || account?.class || 'asset';
  const isBudgetable = accountClass === 'expense' || accountClass === 'income';
  const isAssetOrLiability = accountClass === 'asset' || accountClass === 'liability';
  const isEquity = accountClass === 'equity';
  const isDebitNormal = accountClass === 'asset' || accountClass === 'expense';
  const classLabel = CLASS_LABELS[accountClass] || accountClass;

  if (isBudgetable) {
    return (
      <BudgetHeaderSection
        account={account}
        budget={budget}
        childAccounts={childAccounts}
        childBudgets={childBudgets}
        isEditing={isBudgetEditMode}
        onEditChange={onBudgetEditChange}
        spendingOnlyMode={spendingOnlyMode}
        currentMonthSpending={currentMonthSpending}
        historicalData={historicalData}
        classLabel={classLabel}
        onEdit={onEdit}
        onExport={onExport}
        onPrint={onPrint}
        onDelete={onDelete}
      />
    );
  }

  return (
    <LedgerHeaderSection
      account={account}
      endingBalance={endingBalance}
      beginningBalance={beginningBalance}
      analytics={analytics}
      transactionCount={transactionCount}
      pendingCount={pendingCount}
      isBankAccount={isBankAccount}
      onEdit={onEdit}
      onExport={onExport}
      onPrint={onPrint}
      onDelete={onDelete}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      classLabel={classLabel}
      linkedAccounts={linkedAccounts}
      onNavigateToLinked={onNavigateToLinked}
    />
  );
}

function BudgetHeaderSection({
  account,
  budget,
  childAccounts,
  childBudgets,
  isEditing,
  onEditChange,
  spendingOnlyMode,
  currentMonthSpending,
  historicalData,
  classLabel,
  onEdit,
  onExport,
  onPrint,
  onDelete,
}) {
  const [editedBudget, setEditedBudget] = useState({
    allocated_amount: budget?.allocated_amount || 0,
    cadence: budget?.cadence || 'monthly',
    custom_name: budget?.custom_name || ''
  });
  const [isActive, setIsActive] = useState(budget?.is_active ?? true);
  const [rolloverEnabled, setRolloverEnabled] = useState(budget?.rollover_enabled ?? false);
  const [isNonTaxable, setIsNonTaxable] = useState(account?.is_non_taxable ?? false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setIsActive(budget?.is_active ?? true);
    setRolloverEnabled(budget?.rollover_enabled ?? false);
    setIsNonTaxable(account?.is_non_taxable ?? false);
  }, [budget?.is_active, budget?.rollover_enabled, account?.is_non_taxable]);

  const isIncomeCategory = account?.class === 'income' || account?.account_class === 'income';

  const handleNonTaxableToggle = async (checked) => {
    setIsNonTaxable(checked);
    try {
      const { error } = await firstsavvy.supabase
        .from('user_chart_of_accounts')
        .update({ is_non_taxable: checked })
        .eq('id', account.id);
      if (error) throw error;
      queryClient.invalidateQueries(['account', account.id]);
      queryClient.invalidateQueries(['chartAccounts']);
      queryClient.invalidateQueries(['chart-accounts']);
      toast.success(checked ? 'Marked as non-taxable' : 'Marked as taxable');
    } catch (err) {
      setIsNonTaxable(!checked);
      toast.error(`Failed to update: ${err.message}`);
    }
  };

  const updateBudgetMutation = useMutation({
    mutationFn: async (updates) => {
      if (budget?.id) {
        return await firstsavvy.entities.Budget.update(budget.id, updates);
      } else {
        return await firstsavvy.entities.Budget.create({
          chart_account_id: account.id,
          ...updates
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['budgets']);
      toast.success('Budget settings updated');
      if (onEditChange) { onEditChange(false); }
    },
    onError: (error) => {
      toast.error(`Failed to update budget: ${error.message}`);
    }
  });

  const handleQuickUpdate = (updates) => {
    updateBudgetMutation.mutate(updates);
  };

  const displayAmount = budget?.allocated_amount || 0;
  const displayCadence = budget?.cadence || 'monthly';
  const spendingSummary = historicalData?.summary;
  const spendingTotal = historicalData?.monthlyData?.reduce((sum, month) => sum + (month.totalSpent || 0), 0) || 0;

  const amounts = {
    daily: convertAmount(displayAmount, displayCadence, 'daily'),
    weekly: convertAmount(displayAmount, displayCadence, 'weekly'),
    monthly: convertAmount(displayAmount, displayCadence, 'monthly'),
    yearly: convertAmount(displayAmount, displayCadence, 'yearly')
  };

  const IconComponent = account?.icon && Icons[account.icon] ? Icons[account.icon] : Circle;
  const iconColor = account?.color || '#64748b';

  const handleIconColorUpdate = async (icon, color) => {
    try {
      await updateAccountIconColor(account.id, icon, color);
      queryClient.invalidateQueries(['budgets']);
      queryClient.invalidateQueries(['chartAccounts']);
      toast.success('Appearance updated');
    } catch (error) {
      toast.error(`Failed to update appearance: ${error.message}`);
    }
  };

  const handleAmountUpdate = (cadence, newAmount) => {
    const convertedAmount = convertAmount(newAmount, cadence, displayCadence);
    updateBudgetMutation.mutate({
      allocated_amount: convertedAmount,
      cadence: displayCadence
    });
  };

  const hasChildren = childAccounts.length > 0;
  const gridColumns = isIncomeCategory
    ? '1fr max-content max-content max-content max-content max-content'
    : '1fr max-content max-content max-content max-content';

  if (spendingOnlyMode) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex-shrink-0 w-5">
                  <IconComponent className="h-5 w-5" style={{ color: iconColor }} />
                </div>
                <h1 className="text-base font-semibold leading-tight truncate">
                  {account?.display_name || account?.name || 'Unnamed Category'}
                </h1>
                <Badge variant="outline" className="text-xs h-5 capitalize">{classLabel}</Badge>
              </div>
              <div className="flex items-center gap-3 flex-wrap mt-1.5">
                <MetaItem icon={Hash} label="Account">{account?.account_number ? `#${account.account_number}` : null}</MetaItem>
                <MetaItem icon={CalendarClock} label="View">Spending overview</MetaItem>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={onEdit} className="gap-2"><Edit2 className="w-3.5 h-3.5" />Edit account</DropdownMenuItem>
                <DropdownMenuItem onClick={onExport} className="gap-2"><Download className="w-3.5 h-3.5" />Export</DropdownMenuItem>
                <DropdownMenuItem onClick={onPrint} className="gap-2"><Printer className="w-3.5 h-3.5" />Print</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="gap-2 text-destructive focus:text-destructive"><Trash2 className="w-3.5 h-3.5" />Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Spent This Month</p>
              <p className="text-2xl font-bold text-rose-600 leading-none">{formatCurrency(currentMonthSpending || 0)}</p>
            </div>
            <div className="flex items-end gap-4 sm:gap-6">
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-0.5">Average</p>
                <p className="text-sm font-semibold text-slate-700 leading-none">{formatCurrency(spendingSummary?.average || 0)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-0.5">12-Month Total</p>
                <p className="text-sm font-semibold text-slate-700 leading-none">{formatCurrency(spendingTotal)}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="pt-5 pb-5">
        <TooltipProvider>
          <div style={{ display: 'grid', gridTemplateColumns: gridColumns, alignItems: 'center', columnGap: '24px', rowGap: '10px' }}>

            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-5">
                {isEditing ? (
                  <AppearancePicker
                    color={iconColor}
                    icon={account?.icon}
                    onColorChange={(color) => handleIconColorUpdate(account?.icon, color)}
                    onIconChange={(icon) => handleIconColorUpdate(icon, iconColor)}
                  />
                ) : (
                  <IconComponent className="h-5 w-5" style={{ color: iconColor }} />
                )}
              </div>
              {isEditing ? (
                <Input
                  value={editedBudget.custom_name}
                  onChange={(e) => setEditedBudget({ ...editedBudget, custom_name: e.target.value })}
                  onBlur={() => handleQuickUpdate({ custom_name: editedBudget.custom_name })}
                  placeholder={account?.display_name || 'Category name'}
                  className="text-xl font-semibold h-auto py-1 px-2 max-w-md"
                />
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-semibold whitespace-nowrap">
                    {budget?.custom_name || account?.display_name || 'Unnamed Category'}
                  </h1>
                  <Badge variant="outline" className="text-xs h-5 capitalize">
                    {classLabel}
                  </Badge>
                </div>
              )}
            </div>

            {isEditing ? (
              <CalculatorAmountInput
                value={amounts.monthly}
                onChange={(value) => handleAmountUpdate('monthly', value)}
                placeholder="0.00"
                className="w-28 h-8 text-lg font-semibold text-center"
              />
            ) : (
              <span className="text-lg font-semibold text-slate-700 whitespace-nowrap text-right tabular-nums" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatCurrency(amounts.monthly)}<span className="text-sm font-normal text-slate-400">/mo</span>
              </span>
            )}

            <div className="flex items-center justify-end gap-2">
              <Label htmlFor="is_active_view" className="text-sm text-muted-foreground whitespace-nowrap">
                {isActive ? 'Active' : 'Inactive'}
              </Label>
              <Switch
                id="is_active_view"
                checked={isActive}
                onCheckedChange={(checked) => {
                  setIsActive(checked);
                  handleQuickUpdate({ is_active: checked });
                }}
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Label htmlFor="rollover_enabled_view" className="text-sm text-muted-foreground whitespace-nowrap">
                Rollover
              </Label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Switch
                      id="rollover_enabled_view"
                      checked={rolloverEnabled}
                      onCheckedChange={(checked) => {
                        setRolloverEnabled(checked);
                        handleQuickUpdate({ rollover_enabled: checked });
                      }}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p>Unused budget accumulates monthly. Perfect for periodic expenses.</p>
                </TooltipContent>
              </Tooltip>
            </div>

            {isIncomeCategory && (
              <div className="flex items-center justify-end gap-2">
                <Label htmlFor="is_non_taxable_view" className="text-sm text-muted-foreground whitespace-nowrap">
                  Non-Taxable
                </Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <Switch
                        id="is_non_taxable_view"
                        checked={isNonTaxable}
                        onCheckedChange={handleNonTaxableToggle}
                      />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p>Mark this income category as non-taxable. It will be excluded from taxable income calculations.</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={onEdit} className="gap-2">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit budget category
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

            {hasChildren && (
              <div className="border-t -mx-1" style={{ gridColumn: '1 / -1' }} />
            )}

            {hasChildren && childAccounts.map((child) => {
              const childBudget = childBudgets.find(b => b.chart_account_id === child.id);
              const childAmount = childBudget ? convertAmount(childBudget.allocated_amount, childBudget.cadence, 'monthly') : null;
              return (
                <ChildBudgetRow
                  key={child.id}
                  child={child}
                  childBudget={childBudget}
                  childAmount={childAmount}
                  convertAmount={convertAmount}
                />
              );
            })}

          </div>
        </TooltipProvider>

      </CardContent>
    </Card>
  );
}

function LedgerHeaderSection({
  account,
  endingBalance,
  beginningBalance,
  analytics,
  transactionCount,
  pendingCount = 0,
  isBankAccount,
  onEdit,
  onExport,
  onPrint,
  onDelete,
  onRefresh,
  isRefreshing = false,
  classLabel,
  linkedAccounts = [],
  onNavigateToLinked,
}) {
  const queryClient = useQueryClient();
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');

  const accountClass = account?.account_class || account?.class || 'asset';
  const isAssetOrLiability = accountClass === 'asset' || accountClass === 'liability';
  const isEquity = accountClass === 'equity';
  const isOpeningBalanceEquity = account.account_detail === 'opening_balance_equity';

  const savvyBalance = parseFloat(endingBalance || 0);
  const hasBankBalance = account.bank_balance !== null && account.bank_balance !== undefined;
  const bankBalance = hasBankBalance ? parseFloat(account.bank_balance) : null;
  const difference = hasBankBalance ? bankBalance - savvyBalance : null;
  const isReconciled = hasBankBalance && Math.abs(difference) < 0.01;
  const diffColor = difference !== null ? (difference >= 0 ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-400';
  const netChange = beginningBalance !== null ? savvyBalance - parseFloat(beginningBalance || 0) : null;
  const netChangeColor = netChange !== null ? (netChange >= 0 ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-400';
  const balanceColor = isAssetOrLiability
    ? (accountClass === 'asset' ? 'text-emerald-600' : 'text-rose-600')
    : isEquity
      ? 'text-blue-600'
      : 'text-slate-900';

  const displayName = account?.display_name || account?.name || 'Account';
  const nameMutation = useMutation({
    mutationFn: async (name) => {
      const trimmedName = name.trim();
      if (!trimmedName) throw new Error('Name is required');
      return firstsavvy.entities.ChartAccount.update(account?.id, { display_name: trimmedName });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setIsEditingName(false);
      toast.success('Account name updated');
    },
    onError: (error) => toast.error(error.message || 'Failed to update account name'),
  });

  const startNameEditing = () => {
    setEditedName(displayName);
    setIsEditingName(true);
  };

  const cancelNameEditing = () => {
    setEditedName(displayName);
    setIsEditingName(false);
  };

  const saveName = () => {
    if (!nameMutation.isPending) nameMutation.mutate(editedName);
  };

  return (
    <Card className="overflow-hidden border-slate-200/80 shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              {isEditingName ? (
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Input
                    value={editedName}
                    onChange={(event) => setEditedName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') saveName();
                      if (event.key === 'Escape') cancelNameEditing();
                    }}
                    autoFocus
                    aria-label="Account name"
                    className="h-10 min-w-0 max-w-xl text-lg font-semibold"
                    disabled={nameMutation.isPending}
                  />
                  <Button type="button" size="sm" onClick={saveName} disabled={nameMutation.isPending || !editedName.trim()} className="h-9 gap-1.5">
                    <Save className="h-3.5 w-3.5" />
                    Save
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={cancelNameEditing} disabled={nameMutation.isPending} className="h-9 gap-1.5 text-slate-500">
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  <h1 className="min-w-0 truncate text-lg font-semibold leading-tight text-slate-900 sm:text-xl">
                    {displayName}
                  </h1>
                  <Button type="button" variant="ghost" size="sm" onClick={startNameEditing} className="h-8 w-8 flex-shrink-0 p-0 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Edit account name">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </>
              )}
              {account.account_number && (
                <span className="text-xs text-slate-400 font-mono">
                  #{account.account_number}
                </span>
              )}
              <Badge variant="outline" className="text-xs h-5 capitalize">
                {classLabel}
              </Badge>
              {pendingCount > 0 && (
                <Badge variant="secondary" className="gap-1 text-xs h-6">
                  <Clock className="w-3 h-3" />
                  {pendingCount} pending
                </Badge>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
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

          <div className="flex flex-shrink-0 items-center gap-1 self-end sm:self-start">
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={startNameEditing} className="gap-2">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit name
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit} className="gap-2">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit account details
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

        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[minmax(180px,1.2fr)_repeat(3,minmax(110px,1fr))]">
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
              {isEquity ? (isOpeningBalanceEquity ? 'Total Opening Balances' : 'Current Balance') : 'Savvy Balance'}
            </p>
            <p className={`text-2xl font-bold ${balanceColor} leading-none`}>
              {formatCurrency(savvyBalance)}
            </p>
          </div>
          {isAssetOrLiability && (
            <>
              {hasBankBalance && <div className="rounded-xl border border-slate-100 px-4 py-3">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Bank Balance</p>
                <p className="text-sm font-semibold text-slate-700">{formatCurrency(bankBalance)}</p>
              </div>}
              {hasBankBalance && <div className="rounded-xl border border-slate-100 px-4 py-3">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Difference</p>
                <p className={`flex items-center gap-0.5 text-sm font-semibold ${diffColor}`}>
                  {difference > 0 && <TrendingUp className="h-3 w-3" />}
                  {difference < 0 && <TrendingDown className="h-3 w-3" />}
                  {difference === 0 && <Minus className="h-3 w-3" />}
                  {formatCurrency(Math.abs(difference))}
                </p>
              </div>}
              {netChange !== null && <div className="rounded-xl border border-slate-100 px-4 py-3">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Net Change</p>
                <p className={`text-sm font-semibold ${netChangeColor}`}>{netChange >= 0 ? '+' : ''}{formatCurrency(netChange)}</p>
              </div>}
            </>
          )}
          {isEquity && account.account_detail !== 'opening_balance_equity' && beginningBalance !== null && (
            <>
              <div className="rounded-xl border border-slate-100 px-4 py-3"><p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Beginning</p><p className="text-sm font-semibold text-slate-700">{formatCurrency(beginningBalance)}</p></div>
              <div className="rounded-xl border border-slate-100 px-4 py-3"><p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Net Change</p><p className={`text-sm font-semibold ${netChangeColor}`}>{netChange >= 0 ? '+' : ''}{formatCurrency(netChange)}</p></div>
            </>
          )}
        </div>

        {isAssetOrLiability && hasBankBalance && !isReconciled && (
          <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <span className="mt-0.5">{pendingCount > 0 ? `${pendingCount} pending transaction${pendingCount > 1 ? 's' : ''} may explain the difference.` : 'Bank balance differs from your register. Review recent transactions.'}</span>
          </div>
        )}

        {linkedAccounts.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Link2 className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-xs font-medium text-slate-500">
                {account.entityType === 'Asset' ? 'Linked Liabilities' : 'Linked Assets'}
              </span>
            </div>
            <div className="space-y-1.5">
              {linkedAccounts.map((linkedAccount) => (
                <LinkedAccountRow
                  key={linkedAccount.id}
                  linkedAccount={linkedAccount}
                  onNavigate={() => onNavigateToLinked?.(linkedAccount.id)}
                />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}



import React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import {
  Table, TableHeader, TableRow, TableHead, TableBody, TableCell,
} from '@/components/ui/table';
import {
  Search, Filter, X, FileText, History, ExternalLink, Undo, Save, Check,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/components/utils/formatters';
import { TRANSACTION_TABLE_CONFIG } from '@/components/common/TransactionTableConfig';
import DatePresetDropdown from '@/components/common/DatePresetDropdown';
import CategoryDropdown from '@/components/common/CategoryDropdown';
import ContactDropdown from '@/components/common/ContactDropdown';

function getHeaderCellClassName(col) {
  return TRANSACTION_TABLE_CONFIG.header.cellClassName
    ? TRANSACTION_TABLE_CONFIG.header.cellClassName(col)
    : col.headerClassName || '';
}

function getBodyCellClassName(col) {
  return TRANSACTION_TABLE_CONFIG.body.cellClassName
    ? TRANSACTION_TABLE_CONFIG.body.cellClassName(col)
    : col.className || '';
}

function getRowClassName(index) {
  return index % 2 === 0
    ? 'bg-white hover:bg-slate-50'
    : 'bg-slate-50/50 hover:bg-slate-100';
}

function Pagination({ currentPage, totalPages, total, pageSize, onPrev, onNext, loading, label = 'transactions' }) {
  if (!total || total === 0) return null;
  return (
    <div className="text-xs text-slate-500 text-center py-1.5 border-t flex items-center justify-between px-3">
      <span>
        Showing {currentPage * pageSize + 1}-{Math.min((currentPage + 1) * pageSize, total)} of {total} {label}
      </span>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onPrev} disabled={!onPrev || loading} className="h-7 text-xs">
          Previous
        </Button>
        <span className="text-xs text-slate-600">Page {currentPage + 1} of {totalPages}</span>
        <Button variant="ghost" size="sm" onClick={onNext} disabled={!onNext || loading} className="h-7 text-xs">
          Next
        </Button>
      </div>
    </div>
  );
}

function FiltersBar({
  showDatePreset,
  datePreset,
  onDatePresetChange,
  filters,
  onFiltersChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  onClearFilters,
}) {
  if (!showFilters) return null;
  return (
    <div className="border-b bg-slate-50 px-4 py-3 -mx-6 -mt-3 mb-3">
      <div className="flex items-end gap-3 flex-wrap">
        {showDatePreset && (
          <div className="flex-1 min-w-[160px]">
            <Label className="text-xs mb-1.5 block">Date Range</Label>
            <DatePresetDropdown
              value={datePreset}
              onValueChange={onDatePresetChange}
              triggerClassName="w-full h-8 text-sm"
            />
          </div>
        )}
        <div className="flex-1 min-w-[180px]">
          <Label className="text-xs mb-1.5 block">Transaction Type</Label>
          <Select
            value={filters.entryType}
            onValueChange={(value) => onFiltersChange({ ...filters, entryType: value })}
          >
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="transaction">Regular Transaction</SelectItem>
              <SelectItem value="transfer">Transfer</SelectItem>
              <SelectItem value="credit_card_payment">Credit Card Payment</SelectItem>
              <SelectItem value="adjustment">Adjustment</SelectItem>
              <SelectItem value="opening_balance">Opening Balance</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-[140px]">
          <Label className="text-xs mb-1.5 block">Min Amount</Label>
          <Input
            type="number"
            placeholder="0.00"
            value={filters.minAmount}
            onChange={(e) => onFiltersChange({ ...filters, minAmount: e.target.value })}
            className="h-8 text-sm"
            step="0.01"
            min="0"
          />
        </div>
        <div className="flex-1 min-w-[140px]">
          <Label className="text-xs mb-1.5 block">Max Amount</Label>
          <Input
            type="number"
            placeholder="0.00"
            value={filters.maxAmount}
            onChange={(e) => onFiltersChange({ ...filters, maxAmount: e.target.value })}
            className="h-8 text-sm"
            step="0.01"
            min="0"
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <Label className="text-xs mb-1.5 block">Contact/Vendor</Label>
          <Input
            placeholder="Filter by contact..."
            value={filters.contact}
            onChange={(e) => onFiltersChange({ ...filters, contact: e.target.value })}
            className="h-8 text-sm"
          />
        </div>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onClearFilters} className="h-8">
            <X className="w-3.5 h-3.5 mr-1" />
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}

function SearchAndFilterBar({
  searchQuery,
  onSearchChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
        <Input
          placeholder="Search transactions..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-8 w-full h-8 text-sm"
        />
      </div>
      <Button
        variant={activeFilterCount > 0 ? 'default' : 'outline'}
        size="sm"
        onClick={onToggleFilters}
        className="h-8 gap-1 px-2 sm:px-3 shrink-0"
      >
        <Filter className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Filters</span>
        {activeFilterCount > 0 && (
          <Badge variant="secondary" className="ml-0.5 h-5 w-5 p-0 flex items-center justify-center text-xs">
            {activeFilterCount}
          </Badge>
        )}
      </Button>
    </div>
  );
}

function OpeningBalanceTable({
  allActivity,
  loading,
  error,
  onViewJournalEntry,
  currentPage,
  totalPages,
  total,
  pageSize,
  onPrev,
  onNext,
}) {
  if (loading) {
    return <p className="text-center text-slate-500 py-3 text-sm">Loading entries...</p>;
  }
  if (error) {
    return (
      <div className="text-center py-6 space-y-2">
        <p className="text-sm text-red-600">Failed to load entries</p>
        <p className="text-xs text-slate-500">{error.message}</p>
      </div>
    );
  }
  if (allActivity.length === 0) {
    return <p className="text-center text-slate-500 py-6 text-sm">No opening balance entries found</p>;
  }
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="h-8 bg-slate-100">
            <TableHead className="py-1.5 text-[11px] font-semibold">Date</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Reference</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Description</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">From/To</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Amount</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Balance</TableHead>
            <TableHead className="w-[40px] py-1.5"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allActivity.map((activity, index) => {
            const amount = (activity.calculatedDebit || 0) - (activity.calculatedCredit || 0);
            return (
              <TableRow key={`${activity.id || index}`} className={`h-7 ${getRowClassName(index)}`}>
                <TableCell className="whitespace-nowrap text-[11px] py-1">
                  {format(parseISO(activity.displayDate), 'MMM d, yyyy')}
                </TableCell>
                <TableCell className="py-1">
                  <span
                    className="font-mono text-[10px] text-slate-600 cursor-pointer hover:text-slate-900 transition-colors"
                    onClick={() => activity.journalEntryId && onViewJournalEntry(activity.journalEntryId)}
                  >
                    {activity.entryNumber}
                  </span>
                </TableCell>
                <TableCell className="py-1 max-w-[300px]">
                  <div className="text-[11px] truncate">{activity.displayDescription}</div>
                </TableCell>
                <TableCell className="text-[11px] text-slate-600 py-1">
                  {activity.offsettingAccounts || '—'}
                </TableCell>
                <TableCell className={`text-right text-[11px] py-1 font-medium ${
                  amount > 0 ? 'text-forest-green' : amount < 0 ? 'text-burgundy' : ''
                }`}>
                  {amount !== 0 ? formatCurrency(amount) : '—'}
                </TableCell>
                <TableCell className="text-right font-semibold text-[11px] py-1">
                  {formatCurrency(activity.runningBalance)}
                </TableCell>
                <TableCell className="py-1">
                  {activity.journalEntryId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onViewJournalEntry(activity.journalEntryId)}
                      className="h-6 w-6 p-0"
                      title="View Journal Entry"
                    >
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        pageSize={pageSize}
        onPrev={onPrev}
        onNext={onNext}
        loading={loading}
        label="entries"
      />
    </div>
  );
}

function RegisterTable({
  allActivity,
  loading,
  error,
  editingTransactionId,
  editDescription,
  onEditDescriptionChange,
  editCategoryId,
  onEditCategoryIdChange,
  editContactId,
  onEditContactIdChange,
  onStartEditing,
  onSaveEdit,
  onCancelEdit,
  onViewJournalEntry,
  onViewAuditHistory,
  onUndoTransaction,
  savePending,
  profileId,
  useTransactionTableConfig,
  childAccounts,
}) {
  if (loading) {
    return <p className="text-center text-slate-500 py-3 text-sm">Loading register...</p>;
  }
  if (error) {
    return (
      <div className="text-center py-6 space-y-2">
        <p className="text-sm text-red-600">Failed to load register data</p>
        <p className="text-xs text-slate-500">{error.message}</p>
      </div>
    );
  }
  if (allActivity.length === 0) {
    return <p className="text-center text-slate-500 py-6 text-sm">No activity found</p>;
  }

  if (useTransactionTableConfig) {
    return (
      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className={TRANSACTION_TABLE_CONFIG.header.rowClass}>
              {TRANSACTION_TABLE_CONFIG.columns.map((col) => (
                <TableHead key={col.id} className={getHeaderCellClassName(col)}>
                  {col.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {allActivity.map((activity, index) => (
              <TableRow key={`${activity.id || index}`} className={getRowClassName(index)}>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[0])}>
                  {format(parseISO(activity.displayDate), 'MM/dd/yy')}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[1])}>
                  {activity.account_name || '—'}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[2])}>
                  {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => onEditDescriptionChange(e.target.value)}
                      className={TRANSACTION_TABLE_CONFIG.editField.inputClass}
                      autoFocus
                    />
                  ) : (
                    <button
                      onClick={() => activity.transactionId && onStartEditing(activity)}
                      className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                      disabled={!activity.transactionId}
                    >
                      {activity.displayDescription}
                    </button>
                  )}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[3])}>
                  {activity.checkNumber || '—'}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[4])}>
                  {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                    <ContactDropdown
                      value={editContactId}
                      onChange={onEditContactIdChange}
                      className={TRANSACTION_TABLE_CONFIG.editField.dropdownClass}
                      profileId={profileId}
                      allowClear
                    />
                  ) : (
                    <button
                      onClick={() => activity.transactionId && onStartEditing(activity)}
                      className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                      disabled={!activity.transactionId}
                    >
                      {activity.contact || '—'}
                    </button>
                  )}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[5])}>
                  {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                    <CategoryDropdown
                      value={editCategoryId}
                      onChange={onEditCategoryIdChange}
                      className={TRANSACTION_TABLE_CONFIG.editField.dropdownClass}
                      profileId={profileId}
                    />
                  ) : (
                    <button
                      onClick={() => activity.transactionId && onStartEditing(activity)}
                      className={TRANSACTION_TABLE_CONFIG.editField.buttonClass}
                      disabled={!activity.transactionId}
                    >
                      {activity.category || '—'}
                    </button>
                  )}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[6])}>
                  {(() => {
                    const amount = (activity.calculatedDebit || 0) - (activity.calculatedCredit || 0);
                    return (
                      <span className={amount < 0 ? 'text-red-600' : amount > 0 ? 'text-green-600' : ''}>
                        {formatCurrency(amount)}
                      </span>
                    );
                  })()}
                </TableCell>
                <TableCell className={getBodyCellClassName(TRANSACTION_TABLE_CONFIG.columns[7])}>
                  {activity.transactionId && activity.journalEntryId && (
                    editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); onCancelEdit(); }}
                          className={TRANSACTION_TABLE_CONFIG.actionButtons.cancelClass}
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onSaveEdit(activity.transactionId); }}
                          disabled={savePending}
                          className={TRANSACTION_TABLE_CONFIG.actionButtons.saveClass}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <Button
                        variant="link"
                        size="sm"
                        onClick={async (e) => {
                          e?.stopPropagation();
                          onUndoTransaction(activity.transactionId);
                        }}
                        className={TRANSACTION_TABLE_CONFIG.actionButtons.undoClass}
                      >
                        Undo
                      </Button>
                    )
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="h-8 bg-slate-100">
            <TableHead className="py-1.5 text-[11px] font-semibold">Date</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Reference</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Description</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Category</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Contact</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Amount</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Balance</TableHead>
            <TableHead className="w-[40px] py-1.5"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allActivity.map((activity, index) => (
            <TableRow key={`${activity.id || index}`} className={`h-7 ${getRowClassName(index)}`}>
              <TableCell className="whitespace-nowrap text-[11px] py-1">
                {format(parseISO(activity.displayDate), 'MMM d, yyyy')}
              </TableCell>
              <TableCell className="whitespace-nowrap py-1">
                <span
                  className="font-mono text-[10px] text-slate-600 cursor-pointer hover:text-slate-900 transition-colors"
                  onClick={() => activity.journalEntryId && onViewJournalEntry(activity.journalEntryId)}
                >
                  {activity.entryNumber}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap py-1 max-w-[300px]">
                {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                  <Input
                    value={editDescription}
                    onChange={(e) => onEditDescriptionChange(e.target.value)}
                    className="h-6 text-[11px] px-1.5 py-0.5"
                  />
                ) : (
                  <div className="text-[11px] truncate">{activity.displayDescription}</div>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-[11px] text-slate-600 py-1">
                {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                  <CategoryDropdown
                    value={editCategoryId}
                    onChange={onEditCategoryIdChange}
                    className="h-6 text-[11px]"
                    profileId={profileId}
                  />
                ) : (
                  <button
                    onClick={() => activity.transactionId && onStartEditing(activity)}
                    className="text-left hover:bg-slate-100 px-1 py-0.5 rounded transition-colors w-full"
                    disabled={!activity.transactionId}
                  >
                    {activity.category || '—'}
                  </button>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-[11px] text-slate-600 py-1">
                {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                  <ContactDropdown
                    value={editContactId}
                    onChange={onEditContactIdChange}
                    className="h-6 text-[11px]"
                    profileId={profileId}
                    allowClear
                  />
                ) : (
                  <button
                    onClick={() => activity.transactionId && onStartEditing(activity)}
                    className="text-left hover:bg-slate-100 px-1 py-0.5 rounded transition-colors w-full"
                    disabled={!activity.transactionId}
                  >
                    {activity.contact || '—'}
                  </button>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right text-[11px] py-1">
                {(() => {
                  const amount = (activity.calculatedDebit || 0) - (activity.calculatedCredit || 0);
                  return (
                    <span className={amount < 0 ? 'text-red-600' : amount > 0 ? 'text-green-600' : ''}>
                      {formatCurrency(amount)}
                    </span>
                  );
                })()}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-semibold text-[11px] py-1">
                {formatCurrency(activity.runningBalance)}
              </TableCell>
              <TableCell className="py-1">
                <div className="flex items-center gap-1">
                  {editingTransactionId !== null && editingTransactionId === activity.transactionId ? (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSaveEdit(activity.transactionId)}
                        className="h-6 w-6 p-0"
                        title="Save"
                        disabled={savePending}
                      >
                        <Save className="w-3 h-3 text-green-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={onCancelEdit}
                        className="h-6 w-6 p-0"
                        title="Cancel"
                        disabled={savePending}
                      >
                        <X className="w-3 h-3 text-slate-400" />
                      </Button>
                    </>
                  ) : (
                    <>
                      {activity.entryType !== 'undo' && activity.journalEntryId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onViewJournalEntry(activity.journalEntryId)}
                          className="h-6 w-6 p-0"
                          title="View Journal Entry"
                        >
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </Button>
                      )}
                      {activity.transactionId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onViewAuditHistory(activity.transactionId)}
                          className="h-6 w-6 p-0"
                          title="View Audit History"
                        >
                          <History className="w-3 h-3 text-slate-400" />
                        </Button>
                      )}
                      {activity.entryType !== 'undo' && activity.transactionId && activity.journalEntryId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async (e) => {
                            e?.stopPropagation();
                            onUndoTransaction(activity.transactionId);
                          }}
                          className="h-6 w-6 p-0"
                          title="Undo Transaction"
                        >
                          <Undo className="w-3 h-3 text-slate-400" />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AuditTable({
  allAuditActivity,
  loading,
  error,
  childAccounts,
  accountClass,
  getAuditEntryTypeLabel,
  onViewJournalEntry,
  onViewAuditHistory,
  onUndoTransaction,
  currentPage,
  totalPages,
  total,
  pageSize,
  onPrev,
  onNext,
}) {
  if (loading) {
    return <p className="text-center text-slate-500 py-3 text-sm">Loading audit history...</p>;
  }
  if (error) {
    return (
      <div className="text-center py-6 space-y-2">
        <p className="text-sm text-red-600">Failed to load audit history</p>
        <p className="text-xs text-slate-500">{error.message}</p>
      </div>
    );
  }
  if (allAuditActivity.length === 0) {
    return <p className="text-center text-slate-500 py-6 text-sm">No audit history found</p>;
  }
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="h-8 bg-slate-100">
            <TableHead className="py-1.5 text-[11px] font-semibold">Action Time</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Date</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Reference</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Type</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">Description</TableHead>
            {childAccounts?.length > 0 && (
              <TableHead className="py-1.5 text-[11px] font-semibold">Account</TableHead>
            )}
            <TableHead className="py-1.5 text-[11px] font-semibold">From/To</TableHead>
            <TableHead className="py-1.5 text-[11px] font-semibold">By</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Amount</TableHead>
            <TableHead className="text-right py-1.5 text-[11px] font-semibold">Balance</TableHead>
            <TableHead className="w-[40px] py-1.5"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allAuditActivity.map((activity, index) => (
            <TableRow key={`${activity.id || index}`} className={`h-7 ${getRowClassName(index)}`}>
              <TableCell className="py-1 text-[11px] text-slate-600 whitespace-nowrap">
                {activity.createdAt ? format(new Date(activity.createdAt), 'MMM d, h:mm a') : '—'}
              </TableCell>
              <TableCell className="whitespace-nowrap text-[11px] py-1">
                {format(parseISO(activity.displayDate), 'MMM d, yyyy')}
              </TableCell>
              <TableCell className="py-1">
                <span
                  className="font-mono text-[10px] text-slate-600 cursor-pointer hover:text-slate-900 transition-colors"
                  onClick={() => activity.journalEntryId && onViewJournalEntry(activity.journalEntryId)}
                >
                  {activity.entryNumber}
                </span>
              </TableCell>
              <TableCell className="py-1">
                <Badge
                  variant="outline"
                  className={`text-[10px] h-5 capitalize ${activity.entryType === 'undo' ? 'border-amber-300 text-amber-700 bg-amber-50' : ''}`}
                >
                  {getAuditEntryTypeLabel(activity.entryType, accountClass, activity.debitAmount, activity.creditAmount)}
                </Badge>
              </TableCell>
              <TableCell className="py-1 max-w-[250px]">
                <div className="text-[11px] truncate">{activity.displayDescription}</div>
              </TableCell>
              {childAccounts?.length > 0 && (
                <TableCell className="text-[11px] text-slate-600 py-1">
                  <div className="truncate max-w-[150px]">{activity.account_name || '—'}</div>
                </TableCell>
              )}
              <TableCell className="text-[11px] text-slate-600 py-1">
                {activity.offsettingAccounts || '—'}
              </TableCell>
              <TableCell className="text-[11px] py-1">
                {activity.actorName ? (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <span className="inline-flex h-4 w-4 rounded-full bg-slate-200 items-center justify-center text-[9px] font-semibold text-slate-600 flex-shrink-0">
                      {activity.actorName.charAt(0).toUpperCase()}
                    </span>
                    {activity.actorName.split(' ')[0]}
                  </span>
                ) : (
                  <span className="text-slate-300">—</span>
                )}
              </TableCell>
              <TableCell className="text-right text-[11px] py-1">
                {(() => {
                  const amount = (activity.calculatedDebit || 0) - (activity.calculatedCredit || 0);
                  return (
                    <span className={amount < 0 ? 'text-red-600' : amount > 0 ? 'text-green-600' : ''}>
                      {formatCurrency(amount)}
                    </span>
                  );
                })()}
              </TableCell>
              <TableCell className="text-right text-[11px] py-1 font-medium text-slate-700">
                {formatCurrency(activity.runningBalance || 0)}
              </TableCell>
              <TableCell className="py-1">
                <div className="flex items-center gap-1">
                  {activity.journalEntryId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onViewJournalEntry(activity.journalEntryId)}
                      className="h-6 w-6 p-0"
                      title="View Journal Entry"
                    >
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </Button>
                  )}
                  {activity.transactionId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onViewAuditHistory(activity.transactionId)}
                      className="h-6 w-6 p-0"
                      title="View Audit History"
                    >
                      <History className="w-3 h-3 text-slate-400" />
                    </Button>
                  )}
                  {activity.transactionId && activity.journalEntryId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async (e) => {
                        e?.stopPropagation();
                        onUndoTransaction(activity.transactionId);
                      }}
                      className="h-6 w-6 p-0"
                      title="Undo Transaction"
                    >
                      <Undo className="w-3 h-3 text-slate-400" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        pageSize={pageSize}
        onPrev={onPrev}
        onNext={onNext}
        loading={loading}
        label="entries"
      />
    </div>
  );
}

export function AccountLedgerCard({
  title,
  isOpeningBalanceEquity = false,
  isBudgetable = false,
  // Data
  allActivity,
  allAuditActivity,
  journalLinesLoading,
  journalLinesError,
  auditHistoryLoading,
  auditHistoryError,
  // Pagination - register
  currentPage,
  totalPages,
  totalJournalLines,
  pageSize,
  onPrevPage,
  onNextPage,
  hasPreviousPage,
  hasNextPage,
  // Pagination - audit
  currentAuditPage,
  totalAuditPages,
  totalAuditLines,
  onPrevAuditPage,
  onNextAuditPage,
  hasPreviousAuditPage,
  hasNextAuditPage,
  // Search & filters
  searchQuery,
  onSearchChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  filters,
  onFiltersChange,
  datePreset,
  onDatePresetChange,
  onClearFilters,
  // Editing
  editingTransactionId,
  editDescription,
  onEditDescriptionChange,
  editCategoryId,
  onEditCategoryIdChange,
  editContactId,
  onEditContactIdChange,
  onStartEditing,
  onSaveEdit,
  onCancelEdit,
  updateTransactionPending,
  // Actions
  onViewJournalEntry,
  onViewAuditHistory,
  onUndoTransaction,
  // Context
  profileId,
  childAccounts,
  accountClass,
  getAuditEntryTypeLabel,
  // Tab state
  activeTab,
  onTabChange,
}) {
  const showDatePreset = !isOpeningBalanceEquity;
  const useTransactionTableConfig = isBudgetable;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-3 pb-2 pt-3">
        <p className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{title}</p>
        {!isOpeningBalanceEquity && (
          <div className="min-w-0 flex-1 sm:max-w-md">
            <SearchAndFilterBar
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              showFilters={showFilters}
              onToggleFilters={onToggleFilters}
              activeFilterCount={activeFilterCount}
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="pt-1">
        {isOpeningBalanceEquity ? (
          <OpeningBalanceTable
            allActivity={allActivity}
            loading={journalLinesLoading}
            error={journalLinesError}
            onViewJournalEntry={onViewJournalEntry}
            currentPage={currentPage}
            totalPages={totalPages}
            total={totalJournalLines}
            pageSize={pageSize}
            onPrev={hasPreviousPage ? onPrevPage : null}
            onNext={hasNextPage ? onNextPage : null}
          />
        ) : (
          <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
            <div className="mb-2 flex items-center gap-2">
              <TabsList className="shrink-0">
                <TabsTrigger value="register" className="flex items-center justify-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Register</span>
                </TabsTrigger>
                <TabsTrigger value="audit" className="flex items-center justify-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Audit History</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <FiltersBar
              showDatePreset={showDatePreset}
              datePreset={datePreset}
              onDatePresetChange={onDatePresetChange}
              filters={filters}
              onFiltersChange={onFiltersChange}
              showFilters={showFilters}
              activeFilterCount={activeFilterCount}
              onClearFilters={onClearFilters}
            />

            <TabsContent value="register" className="mt-0">
              <RegisterTable
                allActivity={allActivity}
                loading={journalLinesLoading}
                error={journalLinesError}
                editingTransactionId={editingTransactionId}
                editDescription={editDescription}
                onEditDescriptionChange={onEditDescriptionChange}
                editCategoryId={editCategoryId}
                onEditCategoryIdChange={onEditCategoryIdChange}
                editContactId={editContactId}
                onEditContactIdChange={onEditContactIdChange}
                onStartEditing={onStartEditing}
                onSaveEdit={onSaveEdit}
                onCancelEdit={onCancelEdit}
                onViewJournalEntry={onViewJournalEntry}
                onViewAuditHistory={onViewAuditHistory}
                onUndoTransaction={onUndoTransaction}
                savePending={updateTransactionPending}
                profileId={profileId}
                useTransactionTableConfig={useTransactionTableConfig}
                childAccounts={childAccounts}
              />
              {!useTransactionTableConfig && totalJournalLines > 0 && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  total={totalJournalLines}
                  pageSize={pageSize}
                  onPrev={hasPreviousPage ? onPrevPage : null}
                  onNext={hasNextPage ? onNextPage : null}
                  loading={journalLinesLoading}
                />
              )}
              {useTransactionTableConfig && totalJournalLines > 0 && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  total={totalJournalLines}
                  pageSize={pageSize}
                  onPrev={hasPreviousPage ? onPrevPage : null}
                  onNext={hasNextPage ? onNextPage : null}
                  loading={journalLinesLoading}
                />
              )}
            </TabsContent>

            <TabsContent value="audit" className="mt-0">
              <AuditTable
                allAuditActivity={allAuditActivity}
                loading={auditHistoryLoading}
                error={auditHistoryError}
                childAccounts={childAccounts}
                accountClass={accountClass}
                getAuditEntryTypeLabel={getAuditEntryTypeLabel}
                onViewJournalEntry={onViewJournalEntry}
                onViewAuditHistory={onViewAuditHistory}
                onUndoTransaction={onUndoTransaction}
                currentPage={currentAuditPage}
                totalPages={totalAuditPages}
                total={totalAuditLines}
                pageSize={pageSize}
                onPrev={hasPreviousAuditPage ? onPrevAuditPage : null}
                onNext={hasNextAuditPage ? onNextAuditPage : null}
              />
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}

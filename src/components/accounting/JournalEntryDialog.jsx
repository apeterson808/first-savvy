import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { formatCurrency } from '@/components/utils/formatters';
import {
  getJournalEntryWithLines,
  updateJournalEntryWithLines,
  updateJournalEntryMetadata,
  updateJournalEntryLine,
  updateJournalEntryLineCategory,
  getJournalEntryAttachments,
  uploadJournalEntryAttachment,
  deleteJournalEntryAttachment,
  getAttachmentUrl,
  getTransactionAuditLog,
  getJournalEntryEditHistory
} from '@/api/journalEntries';
import { FileText, Calendar, AlertCircle, Edit2, X, Save, Upload, Paperclip, Download, Trash2, Lock, History, ChevronDown, ChevronUp, Tag, CheckCircle, RotateCcw, FilePen, Check } from 'lucide-react';
import { getIconComponent } from '@/components/utils/iconMapper';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import ChartAccountDropdown from '@/components/common/ChartAccountDropdown';

export default function JournalEntryDialog({ entryId, open, onClose }) {
  const { currentProfile } = useProfile();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedDescription, setEditedDescription] = useState('');
  const [editedMemo, setEditedMemo] = useState('');
  const [editedLines, setEditedLines] = useState([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [inlineEditingDescription, setInlineEditingDescription] = useState(false);
  const [inlineEditingMemo, setInlineEditingMemo] = useState(false);
  const [inlineDescription, setInlineDescription] = useState('');
  const [inlineMemo, setInlineMemo] = useState('');
  const [inlineEditingLineId, setInlineEditingLineId] = useState(null);
  const [inlineEditingLineAccountId, setInlineEditingLineAccountId] = useState(null);
  const [inlineEditingLineDescriptionId, setInlineEditingLineDescriptionId] = useState(null);
  const [inlineLineDescription, setInlineLineDescription] = useState('');

  const { data: entry, isLoading } = useQuery({
    queryKey: ['journal-entry', entryId],
    queryFn: () => getJournalEntryWithLines(entryId),
    enabled: open && !!entryId
  });

  const { data: attachments = [] } = useQuery({
    queryKey: ['journal-entry-attachments', entryId],
    queryFn: () => getJournalEntryAttachments(entryId),
    enabled: open && !!entryId
  });

  const { data: txAuditLog = [] } = useQuery({
    queryKey: ['transaction-audit-log', entry?.transaction_id],
    queryFn: () => getTransactionAuditLog(entry.transaction_id),
    enabled: open && !!entry?.transaction_id
  });

  const { data: jeEditLog = [] } = useQuery({
    queryKey: ['journal-entry-edit-history', entryId],
    queryFn: () => getJournalEntryEditHistory(entryId),
    enabled: open && !!entryId
  });

  const updateMutation = useMutation({
    mutationFn: updateJournalEntryWithLines,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-entry', entryId] });
      queryClient.invalidateQueries({ queryKey: ['journal-entry-edit-history', entryId] });
      queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });
      toast.success('Journal entry updated successfully');
      setIsEditMode(false);
      setHasUnsavedChanges(false);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update journal entry');
    }
  });

  const metadataMutation = useMutation({
    mutationFn: updateJournalEntryMetadata,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-entry', entryId] });
      queryClient.invalidateQueries({ queryKey: ['journal-entry-edit-history', entryId] });
      queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update');
    }
  });

  const lineDescriptionMutation = useMutation({
    mutationFn: updateJournalEntryLine,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-entry', entryId] });
      queryClient.invalidateQueries({ queryKey: ['journal-entry-edit-history', entryId] });
      queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });
      setInlineEditingLineDescriptionId(null);
      toast.success('Description updated');
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update description');
    }
  });

  const lineCategoryMutation = useMutation({
    mutationFn: updateJournalEntryLineCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal-entry', entryId] });
      queryClient.invalidateQueries({ queryKey: ['journal-entry-edit-history', entryId] });
      queryClient.invalidateQueries({ queryKey: ['account-journal-lines'] });
      queryClient.invalidateQueries({ queryKey: ['fullPostedTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['fullPendingTransactions'] });
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update category');
    }
  });

  useEffect(() => {
    if (entry && !isEditMode) {
      setEditedDescription(entry.description || '');
      setEditedMemo(entry.memo || '');
      setEditedLines(entry.lines || []);
      setHasUnsavedChanges(false);
    }
  }, [entry, isEditMode]);

  const mergedHistory = useMemo(() => {
    const txLogs = (txAuditLog || []).map(log => ({
      id: log.id,
      type: 'transaction',
      action: log.action,
      description: log.description,
      actor: log.actor_display_name,
      timestamp: log.created_at
    }));
    const jeLogs = (jeEditLog || []).map(log => ({
      id: log.id,
      type: 'journal_entry',
      action: log.action,
      description: log.description,
      actor: log.actor_display_name,
      timestamp: log.created_at
    }));
    return [...txLogs, ...jeLogs].sort((a, b) =>
      new Date(b.timestamp) - new Date(a.timestamp)
    );
  }, [txAuditLog, jeEditLog]);

  if (!open) return null;

  if (isLoading) {
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-3xl">
          <div className="p-8 text-center">Loading journal entry...</div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!entry) {
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-3xl">
          <div className="p-8 text-center text-muted-foreground">
            Journal entry not found
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const calculateTotals = (lines) => {
    const totalDebits = lines.reduce((sum, line) => sum + (parseFloat(line.debit_amount) || 0), 0);
    const totalCredits = lines.reduce((sum, line) => sum + (parseFloat(line.credit_amount) || 0), 0);
    return { totalDebits, totalCredits };
  };

  const { totalDebits, totalCredits } = isEditMode
    ? calculateTotals(editedLines)
    : { totalDebits: parseFloat(entry.total_debits) || 0, totalCredits: parseFloat(entry.total_credits) || 0 };

  const isBalanced = Math.abs(totalDebits - totalCredits) < 0.01;
  const isLocked = entry.status === 'locked';
  const isImported = entry.source === 'import' || entry.source === 'system';
  const canEdit = !isLocked && entry.source === 'manual';
  const canInlineEdit = !isLocked;

  const handleEditClick = () => {
    if (isLocked) {
      toast.error('Cannot edit locked journal entry');
      return;
    }
    setEditedDescription(entry.description || '');
    setEditedMemo(entry.memo || '');
    setEditedLines(JSON.parse(JSON.stringify(entry.lines || [])));
    setIsEditMode(true);
    setHasUnsavedChanges(false);
  };

  const handleCancelEdit = () => {
    if (hasUnsavedChanges) {
      if (!window.confirm('You have unsaved changes. Are you sure you want to cancel?')) {
        return;
      }
    }
    setIsEditMode(false);
    setHasUnsavedChanges(false);
  };

  const handleSave = async () => {
    if (!isBalanced) {
      toast.error('Cannot save: journal entry must be balanced');
      return;
    }

    const lines = editedLines.map(line => ({
      id: line.id,
      debit_amount: parseFloat(line.debit_amount) || 0,
      credit_amount: parseFloat(line.credit_amount) || 0,
      description: line.description || null
    }));

    await updateMutation.mutateAsync({
      entryId: entry.id,
      profileId: currentProfile.id,
      description: editedDescription,
      memo: editedMemo,
      lines
    });
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    setUploadingFile(true);
    try {
      await uploadJournalEntryAttachment({
        journalEntryId: entry.id,
        profileId: currentProfile.id,
        file
      });
      queryClient.invalidateQueries({ queryKey: ['journal-entry-attachments', entry.id] });
      toast.success('File uploaded successfully');
    } catch (error) {
      toast.error(error.message || 'Failed to upload file');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteAttachment = async (attachment) => {
    if (!window.confirm(`Delete ${attachment.file_name}?`)) return;

    try {
      await deleteJournalEntryAttachment(attachment.id, attachment.storage_path);
      queryClient.invalidateQueries({ queryKey: ['journal-entry-attachments', entry.id] });
      toast.success('File deleted');
    } catch (error) {
      toast.error(error.message || 'Failed to delete file');
    }
  };

  const handleDownloadAttachment = async (attachment) => {
    try {
      const url = await getAttachmentUrl(attachment.storage_path);
      if (url) {
        window.open(url, '_blank');
      }
    } catch (error) {
      toast.error('Failed to download file');
    }
  };

  const handleLineAmountChange = (lineIndex, field, value) => {
    const newLines = [...editedLines];
    const numValue = value === '' ? 0 : parseFloat(value) || 0;
    newLines[lineIndex] = {
      ...newLines[lineIndex],
      [field]: numValue
    };
    setEditedLines(newLines);
    setHasUnsavedChanges(true);
  };

  const handleLineDescriptionChange = (lineIndex, value) => {
    const newLines = [...editedLines];
    newLines[lineIndex] = {
      ...newLines[lineIndex],
      description: value
    };
    setEditedLines(newLines);
    setHasUnsavedChanges(true);
  };

  const handleDescriptionChange = (value) => {
    setEditedDescription(value);
    setHasUnsavedChanges(true);
  };

  const handleMemoChange = (value) => {
    setEditedMemo(value);
    setHasUnsavedChanges(true);
  };

  const handleInlineDescriptionSave = async () => {
    await metadataMutation.mutateAsync({
      entryId: entry.id,
      description: inlineDescription
    });
    setInlineEditingDescription(false);
    toast.success('Description updated');
  };

  const handleInlineMemoSave = async () => {
    await metadataMutation.mutateAsync({
      entryId: entry.id,
      memo: inlineMemo
    });
    setInlineEditingMemo(false);
    toast.success('Memo updated');
  };

  const handleInlineLineCategorySave = async (lineId, accountId) => {
    if (!accountId) {
      setInlineEditingLineId(null);
      return;
    }
    await lineCategoryMutation.mutateAsync({ lineId, accountId });
    setInlineEditingLineId(null);
    toast.success('Category updated');
  };

  const handleInlineLineDescriptionSave = async (lineId) => {
    await lineDescriptionMutation.mutateAsync({
      lineId,
      description: inlineLineDescription
    });
  };

  const getEntryTypeLabel = (type) => {
    const labels = {
      opening_balance: 'Opening Balance',
      adjustment: 'Adjustment',
      transfer: 'Transfer',
      reclassification: 'Reclassification',
      closing: 'Closing Entry',
      depreciation: 'Depreciation',
      accrual: 'Accrual',
      reversal: 'Reversal'
    };
    return labels[type] || type;
  };

  const displayLines = isEditMode ? editedLines : entry.lines;
  const displayDescription = isEditMode ? editedDescription : entry.description;
  const displayMemo = isEditMode ? editedMemo : entry.memo;

  const getStatusBadge = (status) => {
    if (status === 'locked') {
      return (
        <Badge variant="destructive" className="gap-1">
          <Lock className="h-3 w-3" />
          Locked
        </Badge>
      );
    }
    return (
      <Badge variant="default" className="bg-green-600 hover:bg-green-700">
        Posted
      </Badge>
    );
  };

  const hasHistory = mergedHistory.length > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-start justify-between pr-8">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-muted-foreground" />
              <div>
                <DialogTitle className="text-2xl">
                  Journal Entry {entry.entry_number}
                </DialogTitle>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    {format(new Date(entry.entry_date), 'MMMM d, yyyy')}
                  </div>
                  <span className="text-muted-foreground/40">·</span>
                  <span className="text-sm text-muted-foreground">{getEntryTypeLabel(entry.entry_type)}</span>
                  {getStatusBadge(entry.status)}
                  {isImported && !isEditMode && (
                    <Badge variant="outline" className="gap-1 text-amber-600 border-amber-300">
                      <Lock className="h-3 w-3" />
                      Amounts Locked
                    </Badge>
                  )}
                  {isEditMode && (
                    <Badge variant="secondary">Editing</Badge>
                  )}
                </div>
              </div>
            </div>
            {!isEditMode && canEdit && (
              <Button
                onClick={handleEditClick}
                variant="outline"
                size="sm"
              >
                <Edit2 className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <div className="text-sm font-medium mb-1">Description</div>
            {isEditMode ? (
              <Textarea
                value={displayDescription}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                className="min-h-[60px]"
                placeholder="Enter journal entry description"
              />
            ) : canInlineEdit && isImported ? (
              inlineEditingDescription ? (
                <div className="flex items-start gap-2">
                  <Textarea
                    value={inlineDescription}
                    onChange={(e) => setInlineDescription(e.target.value)}
                    className="min-h-[60px] flex-1"
                    placeholder="Enter description"
                    autoFocus
                  />
                  <div className="flex flex-col gap-1">
                    <Button
                      size="icon"
                      onClick={handleInlineDescriptionSave}
                      disabled={metadataMutation.isPending}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => setInlineEditingDescription(false)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className="text-muted-foreground cursor-pointer hover:text-foreground hover:bg-muted/30 rounded px-1 -mx-1 -ml-1 transition-colors"
                  onClick={() => {
                    setInlineDescription(entry.description || '');
                    setInlineEditingDescription(true);
                  }}
                >
                  {displayDescription}
                </div>
              )
            ) : (
              <div className="text-muted-foreground">{displayDescription}</div>
            )}
          </div>

          <div>
            <div className="text-sm font-medium mb-1">Memo</div>
            {isEditMode ? (
              <Textarea
                value={displayMemo || ''}
                onChange={(e) => handleMemoChange(e.target.value)}
                className="min-h-[50px]"
                placeholder="Optional memo or notes"
              />
            ) : canInlineEdit && isImported ? (
              inlineEditingMemo ? (
                <div className="flex items-start gap-2">
                  <Textarea
                    value={inlineMemo}
                    onChange={(e) => setInlineMemo(e.target.value)}
                    className="min-h-[50px] flex-1"
                    placeholder="Enter memo or notes"
                    autoFocus
                  />
                  <div className="flex flex-col gap-1">
                    <Button
                      size="icon"
                      onClick={handleInlineMemoSave}
                      disabled={metadataMutation.isPending}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => setInlineEditingMemo(false)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className="text-sm text-muted-foreground cursor-pointer hover:text-foreground hover:bg-muted/30 rounded px-1 -mx-1 -ml-1 transition-colors"
                  onClick={() => {
                    setInlineMemo(entry.memo || '');
                    setInlineEditingMemo(true);
                  }}
                >
                  {displayMemo || 'No memo — click to add'}
                </div>
              )
            ) : (
              <div className="text-sm text-muted-foreground">
                {displayMemo || 'No memo'}
              </div>
            )}
          </div>

          {attachments.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2">Attachments</div>
              <div className="space-y-2">
                {attachments.map((attachment) => (
                  <div
                    key={attachment.id}
                    className="flex items-center justify-between p-2 rounded border bg-muted/30"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Paperclip className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-sm truncate">{attachment.file_name}</span>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        ({(attachment.file_size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadAttachment(attachment)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      {!isEditMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteAttachment(attachment)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Separator />

          <div>
            <div className="text-sm font-medium mb-3">Journal Entry Lines</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayLines && displayLines.map((line, index) => {
                  const Icon = line.account_icon ? getIconComponent(line.account_icon) : null;
                  const debitAmount = parseFloat(line.debit_amount) || 0;
                  const creditAmount = parseFloat(line.credit_amount) || 0;

                  return (
                    <TableRow key={line.id}>
                      <TableCell className="text-muted-foreground">
                        {line.line_number}
                      </TableCell>
                      <TableCell>
                        {isEditMode ? (
                          <div className="flex items-center gap-2">
                            {Icon && <Icon className="h-4 w-4" style={{ color: line.account_color }} />}
                            <div>
                              <div className="font-medium">
                                {line.account_number} - {line.account_name}
                              </div>
                            </div>
                          </div>
                        ) : canInlineEdit && isImported && index > 0 ? (
                          inlineEditingLineId === line.id ? (
                            <div className="flex items-center gap-2">
                              <ChartAccountDropdown
                                value={inlineEditingLineAccountId}
                                onValueChange={(accountId) => handleInlineLineCategorySave(line.id, accountId)}
                              />
                              <Button
                                size="icon"
                                variant="outline"
                                onClick={() => setInlineEditingLineId(null)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <div
                              className="flex items-center gap-2 cursor-pointer hover:bg-muted/30 rounded px-1 -mx-1 transition-colors"
                              onClick={() => {
                                setInlineEditingLineId(line.id);
                                setInlineEditingLineAccountId(line.account_id);
                              }}
                            >
                              {Icon && <Icon className="h-4 w-4" style={{ color: line.account_color }} />}
                              <div>
                                <div className="font-medium">
                                  {line.account_number} - {line.account_name}
                                </div>
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="flex items-center gap-2">
                            {Icon && <Icon className="h-4 w-4" style={{ color: line.account_color }} />}
                            <div>
                              <div className="font-medium">
                                {line.account_number} - {line.account_name}
                              </div>
                            </div>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {isEditMode ? (
                          <Input
                            value={line.description || ''}
                            onChange={(e) => handleLineDescriptionChange(index, e.target.value)}
                            placeholder="Line description"
                            className="h-8 text-sm"
                          />
                        ) : canInlineEdit && isImported && index > 0 ? (
                          inlineEditingLineDescriptionId === line.id ? (
                            <div className="flex items-center gap-1">
                              <Input
                                value={inlineLineDescription}
                                onChange={(e) => setInlineLineDescription(e.target.value)}
                                placeholder="Line description"
                                className="h-8 text-sm flex-1"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleInlineLineDescriptionSave(line.id);
                                  if (e.key === 'Escape') setInlineEditingLineDescriptionId(null);
                                }}
                              />
                              <Button
                                size="icon"
                                onClick={() => handleInlineLineDescriptionSave(line.id)}
                                disabled={lineDescriptionMutation.isPending}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="outline"
                                onClick={() => setInlineEditingLineDescriptionId(null)}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <span
                              className="text-muted-foreground cursor-pointer hover:text-foreground hover:bg-muted/30 rounded px-1 -mx-1 transition-colors"
                              onClick={() => {
                                setInlineLineDescription(line.description || '');
                                setInlineEditingLineDescriptionId(line.id);
                              }}
                            >
                              {line.description || '—'}
                            </span>
                          )
                        ) : (
                          <span className="text-muted-foreground">{line.description || '—'}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {isEditMode ? (
                          <CalculatorAmountInput
                            value={debitAmount}
                            onChange={(value) => {
                              handleLineAmountChange(index, 'debit_amount', value.toString());
                              if (value > 0) handleLineAmountChange(index, 'credit_amount', '0');
                            }}
                            className="h-8 text-right font-mono w-28"
                            placeholder="0.00"
                          />
                        ) : (
                          <span className="font-mono">
                            {debitAmount > 0 ? formatCurrency(debitAmount) : ''}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {isEditMode ? (
                          <CalculatorAmountInput
                            value={creditAmount}
                            onChange={(value) => {
                              handleLineAmountChange(index, 'credit_amount', value.toString());
                              if (value > 0) handleLineAmountChange(index, 'debit_amount', '0');
                            }}
                            className="h-8 text-right font-mono w-28"
                            placeholder="0.00"
                          />
                        ) : (
                          <span className="font-mono">
                            {creditAmount > 0 ? formatCurrency(creditAmount) : ''}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="font-bold border-t-2">
                  <TableCell colSpan={3} className="text-right">
                    Total
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatCurrency(totalDebits)}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatCurrency(totalCredits)}
                  </TableCell>
                </TableRow>
                {isEditMode && !isBalanced && (
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={3} className="text-right text-sm">
                      <span className="text-destructive">Out of Balance</span>
                    </TableCell>
                    <TableCell colSpan={2} className="text-right font-mono">
                      <span className="text-destructive">
                        {formatCurrency(Math.abs(totalDebits - totalCredits))}
                      </span>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {isEditMode ? (
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {!isBalanced && (
                  <>
                    <AlertCircle className="h-5 w-5 text-destructive" />
                    <span className="font-medium text-destructive text-sm">
                      Out of balance by {formatCurrency(Math.abs(totalDebits - totalCredits))}
                    </span>
                  </>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleCancelEdit}
                  variant="outline"
                  disabled={updateMutation.isPending}
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={!isBalanced || updateMutation.isPending}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="text-sm text-muted-foreground">
                  Created {format(new Date(entry.created_at), 'MMM d, yyyy h:mm a zzz')}
                  {entry.user_id && user && (
                    <> by {user.email?.split('@')[0] || 'User'}</>
                  )}
                </div>
                {entry.edited_at && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <div className="text-sm text-muted-foreground">
                      Last edited {format(new Date(entry.edited_at), 'MMM d, yyyy h:mm a zzz')}
                      {entry.edit_count > 1 && (
                        <span className="text-xs ml-1">({entry.edit_count} edits)</span>
                      )}
                    </div>
                  </>
                )}
              </div>
              {!isLocked && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileSelect}
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx,.xls,.xlsx"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {uploadingFile ? 'Uploading...' : 'Add Attachment'}
                  </Button>
                </>
              )}
            </div>
          )}

          {hasHistory && (
            <div className="border rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setHistoryExpanded(v => !v)}
                className="w-full flex items-center justify-between px-4 py-3 bg-muted/20 hover:bg-muted/40 transition-colors text-sm font-medium"
              >
                <div className="flex items-center gap-2 text-muted-foreground">
                  <History className="h-4 w-4" />
                  History
                  {hasHistory && (
                    <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-normal">
                      {mergedHistory.length}
                    </span>
                  )}
                </div>
                {historyExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
              </button>

              {historyExpanded && (
                <div className="divide-y">
                  {mergedHistory.map((item) => {
                    const isJournalEdit = item.type === 'journal_entry';
                    const Icon = isJournalEdit ? FilePen
                      : item.action === 'post_transaction' ? CheckCircle
                      : item.action === 'undo_transaction' ? RotateCcw
                      : item.action === 'categorize_transaction' ? Tag
                      : History;
                    const color = isJournalEdit ? 'text-violet-600'
                      : item.action === 'post_transaction' ? 'text-green-600'
                      : item.action === 'undo_transaction' ? 'text-amber-600'
                      : 'text-blue-600';
                    return (
                      <div key={item.id} className="flex items-start gap-3 px-4 py-3">
                        <div className={`mt-0.5 flex-shrink-0 ${color}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm">{item.description}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {item.actor && (
                              <span className="text-xs text-muted-foreground">{item.actor}</span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(item.timestamp), 'MMM d, yyyy h:mm a zzz')}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

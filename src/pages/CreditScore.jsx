import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { getCreditScoreHistory, addCreditScore, updateCreditScore, deleteCreditScore } from '@/api/creditScores';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, TrendingUp, TrendingDown, Minus, CreditCard, Calendar } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { format } from 'date-fns';
import { toast } from 'sonner';

const SCORE_RANGES = [
  { min: 800, label: 'Excellent', color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200' },
  { min: 740, label: 'Very Good', color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200' },
  { min: 670, label: 'Good', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' },
  { min: 580, label: 'Fair', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
  { min: 300, label: 'Poor', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' },
];

function getRating(score) {
  return SCORE_RANGES.find(r => score >= r.min) || SCORE_RANGES[SCORE_RANGES.length - 1];
}

const EMPTY_ENTRY = {
  score: '',
  credit_utilization: '',
  report_date: new Date().toISOString().split('T')[0],
  source: '',
  notes: '',
};

export default function CreditScore() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formData, setFormData] = useState(EMPTY_ENTRY);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: history = [], isLoading } = useQuery({
    queryKey: ['creditScoreHistory', user?.id],
    queryFn: () => getCreditScoreHistory(user.id),
    enabled: !!user?.id,
  });

  const latest = history[0] || null;
  const previous = history[1] || null;
  const scoreChange = latest && previous ? latest.score - previous.score : 0;

  const chartData = [...history].reverse().map(h => ({
    date: format(new Date(h.report_date + 'T00:00:00'), 'MMM d, yy'),
    score: h.score,
    report_date: h.report_date,
  }));

  const handleAdd = () => {
    setEditingEntry(null);
    setFormData(EMPTY_ENTRY);
    setIsDialogOpen(true);
  };

  const handleEdit = (entry) => {
    setEditingEntry(entry);
    setFormData({
      score: String(entry.score),
      credit_utilization: entry.credit_utilization != null ? String(entry.credit_utilization) : '',
      report_date: entry.report_date,
      source: entry.source || '',
      notes: entry.notes || '',
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    const score = parseInt(formData.score, 10);
    if (!score || score < 300 || score > 850) {
      toast.error('Score must be between 300 and 850');
      return;
    }
    if (!formData.report_date) {
      toast.error('Report date is required');
      return;
    }

    const payload = {
      score,
      credit_utilization: formData.credit_utilization ? parseInt(formData.credit_utilization, 10) : null,
      report_date: formData.report_date,
      source: formData.source.trim() || null,
      notes: formData.notes.trim() || null,
    };

    setIsSaving(true);
    try {
      if (editingEntry) {
        await updateCreditScore(editingEntry.id, payload);
        toast.success('Credit score updated');
      } else {
        await addCreditScore(user.id, payload);
        toast.success('Credit score added');
      }
      queryClient.invalidateQueries({ queryKey: ['creditScoreHistory', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['latestCreditScore', user?.id] });
      setIsDialogOpen(false);
    } catch {
      toast.error('Failed to save credit score');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCreditScore(deleteTarget.id);
      queryClient.invalidateQueries({ queryKey: ['creditScoreHistory', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['latestCreditScore', user?.id] });
      toast.success('Entry deleted');
    } catch {
      toast.error('Failed to delete entry');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <div className="text-slate-400">Loading...</div>
      </div>
    );
  }

  const rating = latest ? getRating(latest.score) : null;

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Credit Score</h1>
          <p className="text-sm text-slate-500 mt-1">Track your credit score history over time</p>
        </div>
        <Button onClick={handleAdd} className="gap-2 bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4" />
          Add Score
        </Button>
      </div>

      {/* Current Score Card */}
      {latest ? (
        <Card className={`shadow-sm border-2 ${rating.border}`}>
          <CardContent className="pt-6 pb-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="text-center">
                <div className={`text-5xl font-bold ${rating.color}`}>{latest.score}</div>
                <div className={`text-sm font-medium mt-1 px-3 py-0.5 rounded-full ${rating.bg} ${rating.color} inline-block`}>
                  {rating.label}
                </div>
              </div>
              <div className="flex-1 space-y-2 w-full">
                {scoreChange !== 0 && previous && (
                  <div className="flex items-center gap-2 text-sm">
                    {scoreChange > 0 ? (
                      <span className="flex items-center gap-1 text-green-600 font-medium">
                        <TrendingUp className="w-4 h-4" /> +{scoreChange} points
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-600 font-medium">
                        <TrendingDown className="w-4 h-4" /> {scoreChange} points
                      </span>
                    )}
                    <span className="text-slate-400">since {format(new Date(previous.report_date + 'T00:00:00'), 'MMM d, yyyy')}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    {format(new Date(latest.report_date + 'T00:00:00'), 'MMMM d, yyyy')}
                  </span>
                  {latest.source && (
                    <span className="flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-slate-400" />
                      {latest.source}
                    </span>
                  )}
                  {latest.credit_utilization != null && (
                    <span className="text-slate-600">
                      Utilization: <span className="font-medium">{latest.credit_utilization}%</span>
                    </span>
                  )}
                </div>
                {latest.notes && (
                  <p className="text-sm text-slate-600 italic border-l-2 border-slate-200 pl-3 mt-2">
                    {latest.notes}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
              <CreditCard className="w-8 h-8 text-blue-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">No Credit Score Yet</h2>
            <p className="text-slate-500 mb-6 max-w-md mx-auto">
              Add your first credit score entry to start tracking your progress over time.
            </p>
            <Button onClick={handleAdd} className="gap-2 bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4" />
              Add Your First Score
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Trend Chart */}
      {chartData.length > 1 && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-700">Score Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis domain={[300, 850]} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px' }}
                  formatter={(v) => [v, 'Score']}
                />
                <ReferenceLine y={740} stroke="#22c55e" strokeDasharray="5 5" label={{ value: 'Very Good', fontSize: 10, fill: '#22c55e' }} />
                <ReferenceLine y={670} stroke="#3b82f6" strokeDasharray="5 5" label={{ value: 'Good', fontSize: 10, fill: '#3b82f6' }} />
                <ReferenceLine y={580} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: 'Fair', fontSize: 10, fill: '#f59e0b' }} />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: '#3b82f6', r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* History Table */}
      {history.length > 0 && (
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-700">History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wide">
                    <th className="text-left font-medium px-4 py-3">Date</th>
                    <th className="text-right font-medium px-4 py-3">Score</th>
                    <th className="text-right font-medium px-4 py-3">Utilization</th>
                    <th className="text-left font-medium px-4 py-3">Source</th>
                    <th className="text-right font-medium px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry, idx) => {
                    const r = getRating(entry.score);
                    const prev = history[idx + 1];
                    const change = prev ? entry.score - prev.score : 0;
                    return (
                      <tr key={entry.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 text-slate-700">
                          {format(new Date(entry.report_date + 'T00:00:00'), 'MMM d, yyyy')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`font-semibold ${r.color}`}>{entry.score}</span>
                          {change !== 0 && (
                            <span className={`ml-2 text-xs ${change > 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {change > 0 ? '+' : ''}{change}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          {entry.credit_utilization != null ? `${entry.credit_utilization}%` : '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{entry.source || '—'}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleEdit(entry)} className="h-8 w-8 p-0">
                              <Pencil className="w-3.5 h-3.5 text-slate-500" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(entry)} className="h-8 w-8 p-0 hover:bg-red-50">
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingEntry ? 'Edit Score' : 'Add Credit Score'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="score">Score <span className="text-red-500">*</span></Label>
              <Input
                id="score"
                type="number"
                min={300}
                max={850}
                placeholder="720"
                value={formData.score}
                onChange={(e) => setFormData(prev => ({ ...prev, score: e.target.value }))}
              />
              <p className="text-xs text-slate-500">Range: 300–850</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="report_date">Report Date <span className="text-red-500">*</span></Label>
                <Input
                  id="report_date"
                  type="date"
                  value={formData.report_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, report_date: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="utilization">Utilization (%)</Label>
                <Input
                  id="utilization"
                  type="number"
                  min={0}
                  max={100}
                  placeholder="15"
                  value={formData.credit_utilization}
                  onChange={(e) => setFormData(prev => ({ ...prev, credit_utilization: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Source</Label>
              <Input
                id="source"
                placeholder="Experian, Credit Karma, etc."
                value={formData.source}
                onChange={(e) => setFormData(prev => ({ ...prev, source: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any context about this score..."
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                rows={3}
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={handleSave} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700">
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the credit score entry from {deleteTarget && format(new Date(deleteTarget.report_date + 'T00:00:00'), 'MMM d, yyyy')}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

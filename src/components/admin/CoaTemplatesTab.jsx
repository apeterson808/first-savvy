import React, { useState, useEffect, useCallback } from 'react';
import { Download, Plus, Trash2, Save, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { adminGetCoaTemplates, adminUpdateCoaTemplate, adminDeleteCoaTemplate, adminPushCoaToExistingUsers } from '@/api/admin';
import { toast } from 'sonner';

const CLASS_COLORS = {
  asset: 'bg-green-100 text-green-800 border-green-200',
  liability: 'bg-red-100 text-red-800 border-red-200',
  equity: 'bg-blue-100 text-blue-800 border-blue-200',
  income: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  expense: 'bg-orange-100 text-orange-800 border-orange-200',
};

const ACCOUNT_TYPES = [
  'cash', 'bank_account', 'investments', 'real_estate', 'vehicle',
  'personal_property', 'credit_card', 'loans', 'equity_adjustments',
  'earned_income', 'passive_income', 'uncategorized',
  'fixed_expenses', 'variable_expenses', 'discretionary_expenses',
  'non_taxable_other',
];

const CLASSES = ['asset', 'liability', 'equity', 'income', 'expense'];

export default function CoaTemplatesTab() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [newAccount, setNewAccount] = useState(null);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [pushing, setPushing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminGetCoaTemplates();
      setTemplates(data);
    } catch (err) {
      toast.error('Failed to load templates: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (account) => {
    try {
      await adminUpdateCoaTemplate(account);
      toast.success(`Account ${account.account_number} saved`);
      setEditing(null);
      setNewAccount(null);
      load();
    } catch (err) {
      toast.error('Failed to save: ' + err.message);
    }
  };

  const handleDelete = async (accountNumber) => {
    try {
      await adminDeleteCoaTemplate(accountNumber);
      toast.success(`Account ${accountNumber} deleted`);
      load();
    } catch (err) {
      toast.error('Failed to delete: ' + err.message);
    }
  };

  const handlePush = async () => {
    setPushing(true);
    try {
      const result = await adminPushCoaToExistingUsers();
      toast.success(`Updated ${result} profiles`);
      setPushDialogOpen(false);
    } catch (err) {
      toast.error('Failed to push: ' + err.message);
    } finally {
      setPushing(false);
    }
  };

  const handleDownloadCsv = () => {
    const header = 'Account Number,Account Type,Detail Type,Display Name,Class\n';
    const rows = templates.map(t =>
      `${t.account_number},${t.account_type},${t.account_detail},"${t.display_name}",${t.class}`
    ).join('\n');
    const csv = header + rows;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'first-savvy-default-chart-of-accounts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <p className="text-slate-500 p-4">Loading templates...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Default Chart of Accounts</h2>
          <p className="text-sm text-slate-500">
            These accounts are given to every new user. Changes apply to new users going forward.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadCsv}>
            <Download className="w-4 h-4 mr-2" />
            Download CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPushDialogOpen(true)}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Push to Existing Users
          </Button>
          <Button size="sm" onClick={() => setNewAccount({ account_number: '', account_type: 'cash', account_detail: '', display_name: '', class: 'asset' })}>
            <Plus className="w-4 h-4 mr-2" />
            Add Account
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left font-medium text-slate-600 px-4 py-3 w-24">#</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Display Name</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Type</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Detail</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Class</th>
                  <th className="text-right font-medium text-slate-600 px-4 py-3 w-24">Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <React.Fragment key={t.account_number}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{t.account_number}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{t.display_name}</td>
                      <td className="px-4 py-2.5 text-slate-600 text-xs">{t.account_type}</td>
                      <td className="px-4 py-2.5 text-slate-600 text-xs">{t.account_detail}</td>
                      <td className="px-4 py-2.5">
                        <Badge className={CLASS_COLORS[t.class] || ''} variant="outline">{t.class}</Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setEditing(t)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDelete(t.account_number)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {(editing || newAccount) && (
        <EditRow
          account={editing || newAccount}
          isNew={!editing}
          onSave={handleSave}
          onCancel={() => { setEditing(null); setNewAccount(null); }}
        />
      )}

      <AlertDialog open={pushDialogOpen} onOpenChange={setPushDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Push template updates to existing users?</AlertDialogTitle>
            <AlertDialogDescription>
              This will add any new template accounts to existing users who don't have them yet,
              and update display names, types, and classes for accounts users haven't customized.
              User-customized accounts will never be overwritten. This is safe but cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handlePush} disabled={pushing}>
              {pushing ? 'Pushing...' : 'Push to All Users'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditRow({ account, isNew, onSave, onCancel }) {
  const [form, setForm] = useState(account);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{isNew ? 'New Template Account' : `Edit Account #${account.account_number}`}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Account Number</label>
            <Input
              type="number"
              value={form.account_number}
              disabled={!isNew}
              onChange={(e) => setForm({ ...form, account_number: parseInt(e.target.value) })}
              className="h-9"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Display Name</label>
            <Input
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              className="h-9"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Account Type</label>
            <Select value={form.account_type} onValueChange={(v) => setForm({ ...form, account_type: v })}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACCOUNT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Detail Type</label>
            <Input
              value={form.account_detail}
              onChange={(e) => setForm({ ...form, account_detail: e.target.value })}
              className="h-9"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Class</label>
            <Select value={form.class} onValueChange={(v) => setForm({ ...form, class: v })}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CLASSES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" onClick={() => onSave(form)}>
            <Save className="w-4 h-4 mr-2" />
            Save
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

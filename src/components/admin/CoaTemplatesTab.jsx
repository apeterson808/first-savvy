import React, { useState, useEffect, useCallback } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { adminGetCoaTemplates, adminPushCoaToExistingUsers } from '@/api/admin';
import { toast } from 'sonner';

const CLASS_COLORS = {
  Asset: 'bg-green-100 text-green-800 border-green-200',
  Liability: 'bg-red-100 text-red-800 border-red-200',
  Equity: 'bg-blue-100 text-blue-800 border-blue-200',
  Revenue: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Expense: 'bg-orange-100 text-orange-800 border-orange-200',
  COGS: 'bg-amber-100 text-amber-800 border-amber-200',
};

export default function CoaTemplatesTab() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [pushing, setPushing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminGetCoaTemplates();
      setTemplates(data);
    } catch (err) {
      toast.error('Failed to load chart of accounts: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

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
    const header = 'Account Number,Base Accounting Type,Detail Type,Default Display Name,Visible Personal,Visible Business,Default Personal Budget Tag,Sort Order\n';
    const rows = templates.map(t =>
      `${t.account_number},${t.base_accounting_type},"${t.detail_type || ''}","${t.default_display_name || ''}",${t.is_visible_personal},${t.is_visible_business},"${t.default_personal_budget_tag || ''}",${t.sort_order}`
    ).join('\n');
    const csv = header + rows;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'first-savvy-master-chart-of-accounts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <p className="text-slate-500 p-4">Loading chart of accounts...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Master Chart of Accounts</h2>
          <p className="text-sm text-slate-500">
            The master list of {templates.length} accounts that every new user receives. This table is read-only — changes require a database migration.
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
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left font-medium text-slate-600 px-4 py-3 w-20">#</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Default Display Name</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Base Type</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Detail Type</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Budget Tag</th>
                  <th className="text-center font-medium text-slate-600 px-4 py-3 w-20">Personal</th>
                  <th className="text-center font-medium text-slate-600 px-4 py-3 w-20">Business</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <tr key={t.account_number} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{t.account_number}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{t.default_display_name || '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge className={CLASS_COLORS[t.base_accounting_type] || ''} variant="outline">
                        {t.base_accounting_type}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 text-xs">{t.detail_type || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-600 text-xs">{t.default_personal_budget_tag || '—'}</td>
                    <td className="px-4 py-2.5 text-center">
                      {t.is_visible_personal ? (
                        <span className="text-green-600 font-medium text-xs">Yes</span>
                      ) : (
                        <span className="text-slate-400 text-xs">No</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {t.is_visible_business ? (
                        <span className="text-green-600 font-medium text-xs">Yes</span>
                      ) : (
                        <span className="text-slate-400 text-xs">No</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={pushDialogOpen} onOpenChange={setPushDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Push master accounts to existing users?</AlertDialogTitle>
            <AlertDialogDescription>
              This will re-seed all existing personal and household profiles with the current master chart of accounts.
              User-customized display names and budget tags will be preserved. Budgets referencing old accounts will be deleted.
              This cannot be undone.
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

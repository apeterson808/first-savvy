import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Download, RefreshCw, Search, Pencil } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import IconPicker from '@/components/common/IconPicker';
import ColorPicker from '@/components/common/ColorPicker';
import { getIconComponent } from '@/components/utils/iconMapper';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { adminGetCoaTemplates, adminPushCoaToExistingUsers, adminUpdateCoaTemplate } from '@/api/admin';
import { toast } from 'sonner';

const SECTION_CONFIG = {
  assets: { label: 'Assets', range: '1000–1999', color: '#2F5FBF', stripClass: 'bg-blue-500' },
  liabilities: { label: 'Liabilities', range: '2000–2999', color: '#C0392B', stripClass: 'bg-red-500' },
  equity: { label: 'Equity', range: '3000–3999', color: '#6B40B8', stripClass: 'bg-purple-500' },
  revenue: { label: 'Revenue / Income', range: '4000–4999', color: '#1A7A50', stripClass: 'bg-emerald-500' },
  cogs: { label: 'Cost of Goods Sold', range: '5000–5499', color: '#B07A1A', stripClass: 'bg-amber-600' },
  expenses: { label: 'Expenses', range: '6000–9999', color: '#555F70', stripClass: 'bg-slate-500' },
};

const SECTION_ORDER = ['assets', 'liabilities', 'equity', 'revenue', 'cogs', 'expenses'];

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'personal', label: 'Personal' },
  { key: 'business', label: 'Business' },
  { key: 'bridge', label: 'Bridge' },
];

function matchesFilter(account, filter) {
  if (filter === 'all') return true;
  if (filter === 'personal') return account.visible_personal && !account.visible_business && !account.is_bridge;
  if (filter === 'business') return account.visible_business && !account.visible_personal && !account.is_bridge;
  if (filter === 'bridge') return account.is_bridge;
  return true;
}

function matchesSearch(account, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    String(account.account_number).includes(q) ||
    account.default_display_name.toLowerCase().includes(q) ||
    account.account_type.toLowerCase().includes(q) ||
    account.sub_type.toLowerCase().includes(q) ||
    (account.notes || '').toLowerCase().includes(q)
  );
}

function VisibilityBadges({ account }) {
  if (account.is_bridge) {
    return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-400">Bridge</span>;
  }
  return (
    <div className="flex gap-1">
      {account.visible_personal && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border" style={{ backgroundColor: '#fed7aa', color: '#9a3412', borderColor: '#f97316' }}>P</span>
      )}
      {account.visible_business && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-400">B</span>
      )}
    </div>
  );
}

export default function CoaTemplatesTab() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingAccount, setEditingAccount] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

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

  const openEditDialog = (account) => {
    setEditingAccount(account);
    setEditForm({
      default_display_name: account.default_display_name || '',
      account_type: account.account_type || '',
      sub_type: account.sub_type || '',
      notes: account.notes || '',
      visible_personal: account.visible_personal || false,
      visible_business: account.visible_business || false,
      is_bridge: account.is_bridge || false,
      default_icon: account.default_icon || 'Circle',
      default_color: account.default_color || '#94A3B8',
    });
  };

  const handleSaveEdit = async () => {
    setSavingEdit(true);
    try {
      await adminUpdateCoaTemplate(editingAccount.account_number, editForm);
      toast.success('Account updated');
      setEditingAccount(null);
      await load();
    } catch (err) {
      toast.error('Failed to update: ' + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handlePush = async () => {
    setPushing(true);
    try {
      const result = await adminPushCoaToExistingUsers();
      const profileCount = Array.isArray(result) ? result.length : 0;
      toast.success(`Updated ${profileCount} profiles with new chart of accounts`);
      setPushDialogOpen(false);
    } catch (err) {
      toast.error('Failed to push: ' + err.message);
    } finally {
      setPushing(false);
    }
  };

  const handleDownloadCsv = () => {
    const header = 'Account Number,Section,Account Type,Sub Type,Default Display Name,Visible Personal,Visible Business,Is Bridge,Status,Notes\n';
    const rows = templates.map(t =>
      `${t.account_number},${t.section},"${t.account_type}","${t.sub_type}","${t.default_display_name}",${t.visible_personal},${t.visible_business},${t.is_bridge},${t.status},"${(t.notes || '').replace(/"/g, '""')}"`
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

  const filteredAccounts = useMemo(() =>
    templates.filter(a => matchesFilter(a, filter) && matchesSearch(a, search)),
    [templates, filter, search]
  );

  const stats = useMemo(() => {
    return {
      total: templates.length,
      personal: templates.filter(a => a.visible_personal && !a.is_bridge).length,
      business: templates.filter(a => a.visible_business && !a.is_bridge).length,
      bridge: templates.filter(a => a.is_bridge).length,
    };
  }, [templates]);

  const accountsBySection = useMemo(() => {
    const grouped = {};
    for (const sec of SECTION_ORDER) {
      grouped[sec] = filteredAccounts.filter(a => a.section === sec);
    }
    return grouped;
  }, [filteredAccounts]);

  if (loading) return <p className="text-slate-500 p-4">Loading chart of accounts...</p>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Master Chart of Accounts</h2>
          <p className="text-sm text-slate-500">
            The master reference of {stats.total} accounts that every new user receives.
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

      {/* Stats Strip */}
      <div className="flex items-center gap-0 bg-white border border-slate-200 rounded-lg px-6 py-3.5">
        <div className="flex flex-col items-center gap-0.5 px-5 first:pl-0">
          <span className="text-xl font-serif text-slate-900">{stats.total}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Active Accounts</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.personal}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Personal</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.business}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Business</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.bridge}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Bridge</span>
        </div>
      </div>

      {/* Architecture Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg p-3.5 border bg-orange-50 border-orange-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Layer 1 · Personal</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Lifestyle Ledger</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Net worth, household income, personal spending. Ranges: 1000–1599, 2000–2599, 4000–4299, 6000–7999, 9000.</div>
        </div>
        <div className="rounded-lg p-3.5 border bg-blue-50 border-blue-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Layer 2 · Business</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Corporate Operations</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Company assets, revenue, COGS, operating expenses. Ranges: 1700–1999, 2700–2999, 4700–4899, 5000–5499, 8000–9199.</div>
        </div>
        <div className="rounded-lg p-3.5 border bg-purple-50 border-purple-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Layer 3 · Bridge</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Owner Equity Bridge</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Links personal and business without co-mingling. Contributions flow personal→business; draws flow business→personal. Accounts 3700, 3800.</div>
        </div>
      </div>

      {/* Filter Bar + Search */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-1">Filter</span>
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
              filter === f.key
                ? f.key === 'personal'
                  ? 'bg-orange-500 border-orange-500 text-white'
                  : f.key === 'business'
                  ? 'bg-blue-500 border-blue-500 text-white'
                  : f.key === 'bridge'
                  ? 'bg-purple-500 border-purple-500 text-white'
                  : 'bg-slate-800 border-slate-800 text-white'
                : 'border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-700'
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search accounts..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-full bg-slate-50 outline-none focus:border-slate-400 w-52"
          />
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
        <strong className="text-[10px] uppercase tracking-wide text-slate-700">Legend:</strong>
        <span className="flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border" style={{ backgroundColor: '#fed7aa', color: '#9a3412', borderColor: '#f97316' }}>P</span>
          Personal only
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-400">B</span>
          Business only
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-400">Bridge</span>
          Both layers
        </span>
      </div>

      {/* Account Sections */}
      {SECTION_ORDER.map(sec => {
        const config = SECTION_CONFIG[sec];
        const accounts = accountsBySection[sec] || [];
        if (accounts.length === 0) return null;

        return (
          <div key={sec} className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className={`w-1 h-6 rounded-sm ${config.stripClass}`} />
              <h3 className="text-lg font-serif text-slate-900">{config.label}</h3>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{config.range}</span>
              <span className="text-[11px] text-slate-400 ml-auto">{accounts.length} account{accounts.length !== 1 ? 's' : ''}</span>
            </div>
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm table-fixed">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-14 text-[10px] uppercase tracking-wide">#</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-40 text-[10px] uppercase tracking-wide">Account Type</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-40 text-[10px] uppercase tracking-wide">Detail</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-10 text-[10px] uppercase tracking-wide">Icon</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-56 text-[10px] uppercase tracking-wide">Default Display Name</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-28 text-[10px] uppercase tracking-wide">Visibility</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 text-[10px] uppercase tracking-wide">Notes</th>
                        <th className="w-9" aria-label="Edit" />
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map(a => (
                        <tr key={a.account_number} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors group">
                          <td className="px-3 py-1 font-mono text-xs text-slate-400 whitespace-nowrap">{a.account_number}</td>
                          <td className="px-3 py-1 text-xs text-slate-600 whitespace-nowrap truncate">{a.account_type}</td>
                          <td className="px-3 py-1 text-xs text-slate-600 whitespace-nowrap truncate">{a.sub_type}</td>
                          <td className="px-3 py-1 whitespace-nowrap">
                            {(() => {
                              const Icon = getIconComponent(a.default_icon);
                              return (
                                <div className="flex items-center gap-1.5">
                                  <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: a.default_color || '#94A3B8' }}>
                                    <Icon className="w-3 h-3 text-white" />
                                  </span>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="px-3 py-1 font-medium text-slate-900 truncate">{a.default_display_name}</td>
                          <td className="px-3 py-1 whitespace-nowrap">
                            <VisibilityBadges account={a} />
                          </td>
                          <td className="px-3 py-1 text-[11px] text-slate-500 leading-snug truncate">{a.notes || '—'}</td>
                          <td className="w-9 px-1 py-1">
                            <button
                              onClick={() => openEditDialog(a)}
                              className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      })}

      {filteredAccounts.length === 0 && (
        <div className="text-center py-10 text-slate-400 text-sm">No accounts match this filter.</div>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingAccount} onOpenChange={(open) => !open && setEditingAccount(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Account {editingAccount?.account_number}</DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-xs">Display Name</Label>
                <Input
                  value={editForm.default_display_name}
                  onChange={e => setEditForm({ ...editForm, default_display_name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Account Type</Label>
                  <Input
                    value={editForm.account_type}
                    onChange={e => setEditForm({ ...editForm, account_type: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Detail</Label>
                  <Input
                    value={editForm.sub_type}
                    onChange={e => setEditForm({ ...editForm, sub_type: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Notes</Label>
                <Input
                  value={editForm.notes}
                  onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs">Icon</Label>
                  <IconPicker
                    value={editForm.default_icon}
                    onValueChange={(v) => setEditForm({ ...editForm, default_icon: v })}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs">Color</Label>
                  <ColorPicker
                    value={editForm.default_color}
                    onChange={(v) => setEditForm({ ...editForm, default_color: v })}
                    showLabel={false}
                  />
                </div>
                <div className="flex-1" />
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={editForm.visible_personal}
                    onCheckedChange={v => setEditForm({ ...editForm, visible_personal: !!v })}
                  />
                  <span className="text-sm">Personal</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={editForm.visible_business}
                    onCheckedChange={v => setEditForm({ ...editForm, visible_business: !!v })}
                  />
                  <span className="text-sm">Business</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={editForm.is_bridge}
                    onCheckedChange={v => setEditForm({ ...editForm, is_bridge: !!v })}
                  />
                  <span className="text-sm">Bridge</span>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingAccount(null)}>Cancel</Button>
            <Button onClick={handleSaveEdit} disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Push Confirmation Dialog */}
      <AlertDialog open={pushDialogOpen} onOpenChange={setPushDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Push master accounts to existing users?</AlertDialogTitle>
            <AlertDialogDescription>
              This will wipe and re-seed all existing profiles with the current master chart of accounts.
              All existing transactions, budgets, and rules will be deleted. This cannot be undone.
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

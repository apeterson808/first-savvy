import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Download, RefreshCw, Search, Pencil, ChevronRight, Plus, Trash2 } from 'lucide-react';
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
import {
  adminGetCoaTemplates,
  adminGetAccountTemplates,
  adminCreateAccountTemplate,
  adminUpdateAccountTemplate,
  adminDeleteAccountTemplate,
  adminPushCoaToExistingUsers,
  adminUpdateCoaTemplate,
} from '@/api/admin';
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

const ENTITY_GROUPS = [
  { key: 'personal', label: 'Personal', badge: 'P', badgeStyle: { backgroundColor: '#fed7aa', color: '#9a3412', borderColor: '#f97316' } },
  { key: 'sole_prop', label: 'Sole Prop', badge: 'SP', badgeStyle: { backgroundColor: '#dbeafe', color: '#1e40af', borderColor: '#3b82f6' } },
  { key: 'partnership', label: 'Partnership', badge: 'PA', badgeStyle: { backgroundColor: '#d1fae5', color: '#065f46', borderColor: '#10b981' } },
  { key: 's_corp', label: 'S-Corp', badge: 'S', badgeStyle: { backgroundColor: '#fef3c7', color: '#92400e', borderColor: '#f59e0b' } },
  { key: 'c_corp', label: 'C-Corp', badge: 'C', badgeStyle: { backgroundColor: '#f3e8ff', color: '#6b21a8', borderColor: '#a855f7' } },
];

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'personal', label: 'Personal' },
  { key: 'sole_prop', label: 'Sole Prop' },
  { key: 'partnership', label: 'Partnership' },
  { key: 's_corp', label: 'S-Corp' },
  { key: 'c_corp', label: 'C-Corp' },
  { key: 'bridge', label: 'Bridge' },
];

function matchesFilter(account, filter) {
  if (filter === 'all') return true;
  if (filter === 'bridge') return account.is_bridge;
  const types = account.entity_types || [];
  return types.includes(filter);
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
  const types = account.entity_types || [];
  return (
    <div className="flex gap-1 flex-wrap">
      {ENTITY_GROUPS.map(g => {
        if (!types.includes(g.key)) return null;
        return (
          <span
            key={g.key}
            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border"
            style={g.badgeStyle}
          >
            {g.badge}
          </span>
        );
      })}
      {account.is_bridge && (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-400">
          Bridge
        </span>
      )}
    </div>
  );
}

export default function CoaTemplatesTab() {
  const [templates, setTemplates] = useState([]);
  const [accountTemplates, setAccountTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingAccount, setEditingAccount] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [expandedRoots, setExpandedRoots] = useState(new Set());
  const [showAddTemplate, setShowAddTemplate] = useState(null);
  const [newTemplate, setNewTemplate] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const load = useCallback(async () => {
    try {
      const [coaData, templateData] = await Promise.all([
        adminGetCoaTemplates(),
        adminGetAccountTemplates(),
      ]);
      setTemplates(coaData);
      setAccountTemplates(templateData);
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
      entity_types: account.entity_types || ['personal'],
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
      toast.success(`Updated ${profileCount} profiles with latest chart of accounts`);
      setPushDialogOpen(false);
    } catch (err) {
      toast.error('Failed to push: ' + err.message);
    } finally {
      setPushing(false);
    }
  };

  const handleDownloadCsv = () => {
    const header = 'Account Number,Section,Account Type,Sub Type,Default Display Name,Entity Types,Is Bridge,Status,Notes\n';
    const rows = templates.map(t =>
      `${t.account_number},${t.section},"${t.account_type}","${t.sub_type}","${t.default_display_name}","${(t.entity_types || []).join(';')}",${t.is_bridge},${t.status},"${(t.notes || '').replace(/"/g, '""')}"`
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

  const toggleRoot = (accountNumber) => {
    setExpandedRoots(prev => {
      const next = new Set(prev);
      if (next.has(accountNumber)) {
        next.delete(accountNumber);
      } else {
        next.add(accountNumber);
      }
      return next;
    });
  };

  const expandAll = () => setExpandedRoots(new Set(filteredAccounts.map(account => account.account_number)));
  const collapseAll = () => setExpandedRoots(new Set());

  const handleAddTemplate = (accountNumber) => {
    const existing = accountTemplates.filter(t => t.account_number === accountNumber);
    const nextSubOrder = existing.length > 0 ? Math.max(...existing.map(t => t.sub_order)) + 1 : 1;
    setShowAddTemplate(accountNumber);
    setNewTemplate({
      account_number: accountNumber,
      sub_order: nextSubOrder,
      tier: 'library',
      default_display_name: '',
      entity_types: ['personal'],
      notes: '',
      sort_order: nextSubOrder - 1,
    });
  };

  const handleSaveTemplate = async () => {
    setSavingTemplate(true);
    try {
      await adminCreateAccountTemplate(newTemplate);
      toast.success('Template added');
      setShowAddTemplate(null);
      setNewTemplate(null);
      await load();
    } catch (err) {
      toast.error('Failed to add template: ' + err.message);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id) => {
    try {
      await adminDeleteAccountTemplate(id);
      toast.success('Template removed');
      await load();
    } catch (err) {
      toast.error('Failed to remove template: ' + err.message);
    }
  };

  const filteredAccounts = useMemo(() =>
    templates.filter(a => matchesFilter(a, filter) && matchesSearch(a, search)),
    [templates, filter, search]
  );

  const stats = useMemo(() => {
    return {
      total: templates.length,
      personal: templates.filter(a => (a.entity_types || []).includes('personal') && !a.is_bridge).length,
      soleProp: templates.filter(a => (a.entity_types || []).includes('sole_prop') && !a.is_bridge).length,
      partnership: templates.filter(a => (a.entity_types || []).includes('partnership') && !a.is_bridge).length,
      sCorp: templates.filter(a => (a.entity_types || []).includes('s_corp') && !a.is_bridge).length,
      cCorp: templates.filter(a => (a.entity_types || []).includes('c_corp') && !a.is_bridge).length,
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

  const templatesByRoot = useMemo(() => {
    const grouped = {};
    for (const t of accountTemplates) {
      if (!grouped[t.account_number]) grouped[t.account_number] = [];
      grouped[t.account_number].push(t);
    }
    return grouped;
  }, [accountTemplates]);

  if (loading) return <p className="text-slate-500 p-4">Loading chart of accounts...</p>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Master Chart of Accounts</h2>
          <p className="text-sm text-slate-500">
            Root categories organize the master catalog; templates become the named accounts users start with.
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
      <div className="flex items-center gap-0 bg-white border border-slate-200 rounded-lg px-6 py-3.5 overflow-x-auto">
        <div className="flex flex-col items-center gap-0.5 px-5 first:pl-0">
          <span className="text-xl font-serif text-slate-900">{stats.total}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Root Categories</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.personal}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Personal</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.soleProp}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Sole Prop</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.partnership}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Partnership</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.sCorp}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">S-Corp</span>
        </div>
        <div className="w-px h-7 bg-slate-200" />
        <div className="flex flex-col items-center gap-0.5 px-5">
          <span className="text-xl font-serif text-slate-900">{stats.cCorp}</span>
          <span className="text-[10px] uppercase tracking-wide text-slate-400">C-Corp</span>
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
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Personal Entity</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Lifestyle Ledger</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Net worth, household income, personal spending. Ranges: 1000–1599, 2000–2599, 4000–4299, 6000–7999, 9000.</div>
        </div>
        <div className="rounded-lg p-3.5 border bg-blue-50 border-blue-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Business Entities</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Corporate Operations</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Sole prop, partnership, S-corp, C-corp. Company assets, revenue, COGS, operating expenses. Ranges: 1700–1999, 2700–2999, 4700–4899, 5000–5499, 8000–9199.</div>
        </div>
        <div className="rounded-lg p-3.5 border bg-purple-50 border-purple-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Bridge</div>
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
                ? 'bg-slate-800 border-slate-800 text-white'
                : 'border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-700'
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={expandAll}
            className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            Expand all
          </button>
          <span className="text-slate-300">/</span>
          <button
            type="button"
            onClick={collapseAll}
            className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            Collapse all
          </button>
          <div className="relative">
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
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
        <strong className="text-[10px] uppercase tracking-wide text-slate-700">Legend:</strong>
        {ENTITY_GROUPS.map(g => (
          <span key={g.key} className="flex items-center gap-1.5">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border" style={g.badgeStyle}>
              {g.badge}
            </span>
            {g.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-400">
            Bridge
          </span>
          Cross-entity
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
              <span className="text-[11px] text-slate-400 ml-auto">{accounts.length} root categor{accounts.length !== 1 ? 'ies' : 'y'}</span>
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
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-56 text-[10px] uppercase tracking-wide">Root Display Name</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 w-36 text-[10px] uppercase tracking-wide">Visibility</th>
                        <th className="text-left font-medium text-slate-500 px-3 py-1.5 text-[10px] uppercase tracking-wide">Notes</th>
                        <th className="w-9" aria-label="Expand" />
                        <th className="w-9" aria-label="Edit" />
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map(a => {
                        const isExpanded = expandedRoots.has(a.account_number);
                        const rootTemplates = templatesByRoot[a.account_number] || [];
                        return (
                          <React.Fragment key={a.account_number}>
                            <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors group">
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
                              <td className="px-3 py-1 font-medium text-slate-900">
                                <div className="truncate">{a.default_display_name}</div>
                                <div className="text-[10px] font-normal text-slate-400 truncate">
                                  {rootTemplates.filter(t => t.tier === 'default').length} default
                                  {rootTemplates.filter(t => t.tier === 'library').length > 0 && ` · ${rootTemplates.filter(t => t.tier === 'library').length} library`}
                                </div>
                              </td>
                              <td className="px-3 py-1 whitespace-nowrap">
                                <VisibilityBadges account={a} />
                              </td>
                              <td className="px-3 py-1 text-[11px] text-slate-500 leading-snug truncate">{a.notes || '—'}</td>
                              <td className="w-9 px-1 py-1">
                                <button
                                  onClick={() => toggleRoot(a.account_number)}
                                  className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700"
                                >
                                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                </button>
                              </td>
                              <td className="w-9 px-1 py-1">
                                <button
                                  onClick={() => openEditDialog(a)}
                                  className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-slate-50/50">
                                <td colSpan={9} className="px-6 py-2">
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                        Named Sub-Accounts ({rootTemplates.length})
                                      </span>
                                      <button
                                        onClick={() => handleAddTemplate(a.account_number)}
                                        className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-700 font-medium"
                                      >
                                        <Plus className="w-3 h-3" /> Add Template
                                      </button>
                                    </div>
                                    {rootTemplates.map(t => {
                                      const TemplateIcon = getIconComponent(a.default_icon);
                                      return (
                                      <div key={t.id} className="flex items-center gap-3 px-3 py-1.5 bg-white border border-slate-200 rounded text-xs">
                                        <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: a.default_color || '#94A3B8' }}>
                                          <TemplateIcon className="w-3 h-3 text-white" />
                                        </span>
                                        <span className="font-mono text-slate-400 w-8">{t.sub_order ? `.${String(t.sub_order).padStart(2, '0')}` : '—'}</span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${t.tier === 'default' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                          {t.tier}
                                        </span>
                                        <span className="font-medium text-slate-700 flex-1">{t.default_display_name}</span>
                                        <div className="flex gap-0.5">
                                          {(t.entity_types || []).map(et => {
                                            const g = ENTITY_GROUPS.find(eg => eg.key === et);
                                            if (!g) return null;
                                            return (
                                              <span key={et} className="inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold border" style={g.badgeStyle}>
                                                {g.badge}
                                              </span>
                                            );
                                          })}
                                        </div>
                                        {t.tier !== 'default' && (
                                          <button
                                            onClick={() => handleDeleteTemplate(t.id)}
                                            className="p-0.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-500"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                      );
                                    })}
                                    {rootTemplates.length === 0 && (
                                      <div className="text-[11px] text-slate-400 italic">No templates yet. Click "Add Template" to create one.</div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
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
              <div className="pt-1">
                <Label className="text-xs mb-2">Entity Visibility</Label>
                <div className="flex items-center gap-4 flex-wrap">
                  {ENTITY_GROUPS.map(g => (
                    <label key={g.key} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={(editForm.entity_types || []).includes(g.key)}
                        onCheckedChange={v => {
                          const current = editForm.entity_types || [];
                          const next = v
                            ? [...current, g.key]
                            : current.filter(t => t !== g.key);
                          setEditForm({ ...editForm, entity_types: next });
                        }}
                      />
                      <span className="text-sm">{g.label}</span>
                    </label>
                  ))}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={editForm.is_bridge}
                      onCheckedChange={v => setEditForm({ ...editForm, is_bridge: !!v })}
                    />
                    <span className="text-sm">Bridge</span>
                  </label>
                </div>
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

      {/* Add Template Dialog */}
      <Dialog open={!!showAddTemplate} onOpenChange={(open) => !open && setShowAddTemplate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Sub-Account Template for {showAddTemplate}</DialogTitle>
          </DialogHeader>
          {newTemplate && (
            <div className="space-y-3 py-2">
              <div>
                <Label className="text-xs">Sub-Order (suffix number)</Label>
                <Input
                  type="number"
                  value={newTemplate.sub_order}
                  onChange={e => setNewTemplate({ ...newTemplate, sub_order: parseInt(e.target.value) || 1 })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Default Display Name</Label>
                <Input
                  value={newTemplate.default_display_name}
                  onChange={e => setNewTemplate({ ...newTemplate, default_display_name: e.target.value })}
                  className="mt-1"
                  placeholder="e.g. Joint Checking"
                />
              </div>
              <div>
                <Label className="text-xs">Tier</Label>
                <select
                  value={newTemplate.tier}
                  onChange={e => setNewTemplate({ ...newTemplate, tier: e.target.value })}
                  className="mt-1 w-full border border-slate-200 rounded px-3 py-2 text-sm"
                >
                  <option value="default">Default (seeded for new profiles)</option>
                  <option value="library">Library (available but not seeded)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs mb-2">Entity Visibility</Label>
                <div className="flex items-center gap-4 flex-wrap">
                  {ENTITY_GROUPS.map(g => (
                    <label key={g.key} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={(newTemplate.entity_types || []).includes(g.key)}
                        onCheckedChange={v => {
                          const current = newTemplate.entity_types || [];
                          const next = v
                            ? [...current, g.key]
                            : current.filter(t => t !== g.key);
                          setNewTemplate({ ...newTemplate, entity_types: next });
                        }}
                      />
                      <span className="text-sm">{g.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddTemplate(null)}>Cancel</Button>
            <Button onClick={handleSaveTemplate} disabled={savingTemplate || !newTemplate?.default_display_name}>
              {savingTemplate ? 'Saving...' : 'Add Template'}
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
              This will update all existing profiles with the latest master chart of accounts definitions
              (display names, icons, colors, account types). User-created accounts and transactions will not be affected.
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

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Download, Search, Pencil, ChevronRight, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import IconPicker from '@/components/common/IconPicker';
import ColorPicker from '@/components/common/ColorPicker';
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
  adminCheckTemplateCanDelete,
  adminPreviewTemplateBackfill,
  adminExecuteTemplateBackfill,
  adminUpdateCoaTemplate,
} from '@/api/admin';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';
import { getIconComponent } from '@/components/utils/iconMapper';

const SECTION_CONFIG = {
  asset: { label: 'Asset', range: '1000–1999', color: '#2F5FBF', stripClass: 'bg-blue-500' },
  liability: { label: 'Liability', range: '2000–2999', color: '#C0392B', stripClass: 'bg-red-500' },
  equity: { label: 'Equity', range: '3000–3999', color: '#6B40B8', stripClass: 'bg-purple-500' },
  income: { label: 'Income', range: '4000–4999', color: '#1A7A50', stripClass: 'bg-emerald-500' },
  cogs: { label: 'Cost of Goods Sold', range: '5000–5499', color: '#B07A1A', stripClass: 'bg-amber-600' },
  expense: { label: 'Expense', range: '6000–8999, 9900–9999', color: '#555F70', stripClass: 'bg-slate-500' },
};

const SECTION_ORDER = ['asset', 'liability', 'equity', 'income', 'cogs', 'expense'];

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
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingAccount, setEditingAccount] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [expandedRoots, setExpandedRoots] = useState(new Set());
  const [showAddTemplate, setShowAddTemplate] = useState(null);
  const [newTemplate, setNewTemplate] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [editTemplateForm, setEditTemplateForm] = useState(null);
  const [savingTemplateEdit, setSavingTemplateEdit] = useState(false);
  const [taxLines, setTaxLines] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteCheck, setDeleteCheck] = useState(null);
  const [checkingDelete, setCheckingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [backfillPreview, setBackfillPreview] = useState(null);
  const [backfillLoading, setBackfillLoading] = useState(false);
  const [backfillExecuting, setBackfillExecuting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [coaData, templateData, taxData] = await Promise.all([
        adminGetCoaTemplates(),
        adminGetAccountTemplates(),
        supabase.from('v_account_tax_lines').select('*').then(({ data, error }) => {
          if (error) throw error;
          return data || [];
        }),
      ]);
      setTemplates(coaData);
      setAccountTemplates(templateData);
      setTaxLines(taxData);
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
      is_contra: account.is_contra || false,
      is_custodial_eligible: account.is_custodial_eligible || false,
      is_register_account: account.is_register_account || false,
      tax_line_mapping_sole_prop: account.tax_line_mapping_sole_prop || '',
      tax_line_mapping_s_corp: account.tax_line_mapping_s_corp || '',
      tax_line_mapping_partnership: account.tax_line_mapping_partnership || '',
      tax_line_mapping_c_corp: account.tax_line_mapping_c_corp || '',
      tax_line_mapping_personal: account.tax_line_mapping_personal || '',
      needs_cpa_review: account.needs_cpa_review || false,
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

  const handleDownloadCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const blank = '';
    const header = 'Section,Level,Account Number,Sub Order,Account Type,Account Detail,Display Name,Tier,Icon,Color,Entity Types,Is Bridge,Is Contra,Status,Sole Prop Tax Line,S-Corp Tax Line,Partnership Tax Line,C-Corp Tax Line,Personal Tax Line,Deductible %,Needs CPA Review,Notes\n';

    const rows = [];

    for (const sec of SECTION_ORDER) {
      const config = SECTION_CONFIG[sec];
      const accounts = filteredAccounts.filter(a => a.section === sec);

      if (accounts.length === 0) continue;

      for (const a of accounts) {
        const subs = (accountTemplates.filter(t =>
          t.account_number === a.account_number &&
          (filter === 'all' || (t.entity_types || []).includes(filter))
        ))
          .sort((x, y) => (x.sub_order ?? 999) - (y.sub_order ?? 999));
        const rootDisplayName = subs.length > 0 ? '' : (a.default_display_name || '');

        rows.push([
          esc(config.label),
          esc('Root'),
          a.account_number,
          blank,
          esc(a.account_type),
          esc(a.sub_type),
          esc(rootDisplayName),
          blank,
          blank,
          blank,
          esc((a.entity_types || []).join(';')),
          a.is_bridge,
          a.is_contra || false,
          esc(a.status),
          esc(a.tax_line_mapping_sole_prop),
          esc(a.tax_line_mapping_s_corp),
          esc(a.tax_line_mapping_partnership),
          esc(a.tax_line_mapping_c_corp),
          esc(a.tax_line_mapping_personal),
          blank,
          a.needs_cpa_review || false,
          esc(a.notes),
        ].join(','));

        for (const t of subs) {
          rows.push([
            esc(config.label),
            esc('Sub'),
            a.account_number,
            t.sub_order ?? blank,
            blank,
            blank,
            esc(t.default_display_name),
            esc(t.tier),
            esc(t.default_icon),
            esc(t.default_color),
            esc((t.entity_types || []).join(';')),
            blank,
            blank,
            esc(t.status || 'current'),
            esc(t.tax_line_mapping_sole_prop),
            esc(t.tax_line_mapping_s_corp),
            esc(t.tax_line_mapping_partnership),
            esc(t.tax_line_mapping_c_corp),
            esc(t.tax_line_mapping_personal),
            t.deductible_pct ?? blank,
            t.needs_cpa_review || false,
            esc(t.notes),
          ].join(','));
        }
      }
    }

    const csv = '\uFEFF' + header + rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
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
    const maxSubOrder = existing.filter(t => t.sub_order != null).length > 0
      ? Math.max(...existing.filter(t => t.sub_order != null).map(t => t.sub_order)) + 1
      : 1;
    setShowAddTemplate(accountNumber);
    setNewTemplate({
      account_number: accountNumber,
      sub_order: null,
      tier: 'library',
      default_display_name: '',
      entity_types: ['personal'],
      notes: '',
      sort_order: maxSubOrder - 1,
      default_icon: '',
      default_color: '',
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

  const handleDeleteTemplate = async (template) => {
    setDeleteTarget(template);
    setDeleteCheck(null);
    setCheckingDelete(true);
    try {
      const result = await adminCheckTemplateCanDelete(template.id);
      setDeleteCheck(result);
    } catch (err) {
      toast.error('Failed to check template: ' + err.message);
      setDeleteTarget(null);
    } finally {
      setCheckingDelete(false);
    }
  };

  const confirmDeleteTemplate = async () => {
    if (!deleteTarget || !deleteCheck?.can_delete) return;
    setDeleting(true);
    try {
      await adminDeleteAccountTemplate(deleteTarget.id);
      toast.success('Template deleted');
      setDeleteTarget(null);
      setDeleteCheck(null);
      await load();
    } catch (err) {
      toast.error('Failed to delete template: ' + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenBackfill = async () => {
    setBackfillOpen(true);
    setBackfillPreview(null);
    setBackfillLoading(true);
    try {
      const preview = await adminPreviewTemplateBackfill();
      setBackfillPreview(preview);
    } catch (err) {
      toast.error('Failed to load backfill preview: ' + err.message);
      setBackfillOpen(false);
    } finally {
      setBackfillLoading(false);
    }
  };

  const handleExecuteBackfill = async () => {
    setBackfillExecuting(true);
    try {
      const result = await adminExecuteTemplateBackfill();
      toast.success(`Backfill complete: ${result.updated_count} updated, ${result.skipped_unmatched} unmatched, ${result.skipped_ambiguous} ambiguous`);
      setBackfillOpen(false);
      setBackfillPreview(null);
    } catch (err) {
      toast.error('Backfill failed: ' + err.message);
    } finally {
      setBackfillExecuting(false);
    }
  };

  const openEditTemplateDialog = (template) => {
    setEditingTemplate(template);
    setEditTemplateForm({
      default_display_name: template.default_display_name || '',
      tier: template.tier || 'library',
      entity_types: template.entity_types || ['personal'],
      notes: template.notes || '',
      default_icon: template.default_icon || '',
      default_color: template.default_color || '',
      status: template.status || 'current',
      tax_line_mapping_sole_prop: template.tax_line_mapping_sole_prop || '',
      tax_line_mapping_s_corp: template.tax_line_mapping_s_corp || '',
      tax_line_mapping_partnership: template.tax_line_mapping_partnership || '',
      tax_line_mapping_c_corp: template.tax_line_mapping_c_corp || '',
      tax_line_mapping_personal: template.tax_line_mapping_personal || '',
      deductible_pct: template.deductible_pct ?? '',
      needs_cpa_review: template.needs_cpa_review || false,
    });
  };

  const handleSaveTemplateEdit = async () => {
    setSavingTemplateEdit(true);
    try {
      await adminUpdateAccountTemplate(editingTemplate.id, editTemplateForm);
      toast.success('Template updated');
      setEditingTemplate(null);
      await load();
    } catch (err) {
      toast.error('Failed to update template: ' + err.message);
    } finally {
      setSavingTemplateEdit(false);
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

  const taxLinesMap = useMemo(() => {
    const map = new Map();
    for (const tl of taxLines) {
      map.set(`${tl.account_number}-${tl.sub_order ?? 'root'}`, tl);
    }
    return map;
  }, [taxLines]);

  if (loading) return <p className="text-slate-500 p-4">Loading chart of accounts...</p>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Master Chart of Accounts</h2>
          <p className="text-sm text-slate-500">
            Root categories define the structure. Library templates are the named accounts users activate on demand.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleOpenBackfill}>
            Backfill template_id
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownloadCsv}>
            <Download className="w-4 h-4 mr-2" />
            Download CSV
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
          <div className="text-[11px] text-slate-500 leading-relaxed">Net worth, household income, personal spending. Ranges: 1000–1599, 2000–2599, 3000, 7900–7999, 9900–9999.</div>
        </div>
        <div className="rounded-lg p-3.5 border bg-blue-50 border-blue-300">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Business Entities</div>
          <div className="text-[15px] font-serif mb-1 text-slate-900">Corporate Operations</div>
          <div className="text-[11px] text-slate-500 leading-relaxed">Sole prop, partnership, S-corp, C-corp. Company assets, revenue, COGS, operating expenses. Ranges: 1700–1999, 2700–2999, 4000–4999, 5000–5499, 6000–8999.</div>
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

      {/* Account Sections — Spreadsheet Table */}
      {SECTION_ORDER.map(sec => {
        const config = SECTION_CONFIG[sec];
        const accounts = accountsBySection[sec] || [];
        if (accounts.length === 0) return null;

        let rowIdx = 0;

        return (
          <div key={sec} className="space-y-1">
            <div className="flex items-center gap-2 px-1">
              <div className={`w-1.5 h-5 rounded-sm ${config.stripClass}`} />
              <h3 className="text-sm font-semibold text-slate-700">{config.label}</h3>
              <span className="text-[10px] font-mono text-slate-400">{config.range}</span>
            </div>
            <div className="rounded-lg border border-slate-300 overflow-x-auto shadow-sm">
              <table className="w-full min-w-[1200px] text-xs table-fixed border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left border-b-2 border-slate-300">
                    <th className="w-7 px-1.5 py-1.5"></th>
                    <th className="w-14 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">#</th>
                    <th className="w-24 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Account Type</th>
                    <th className="w-28 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Account Detail</th>
                    <th className="w-32 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Display Name</th>
                    <th className="w-20 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Icon</th>
                    <th className="w-32 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Notes</th>
                    <th className="w-24 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Visibility</th>
                    <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Sole Prop Tax Line</th>
                    <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">S-Corp Tax Line</th>
                    <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Partnership Tax Line</th>
                    <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">C-Corp Tax Line</th>
                    <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Personal Tax Line</th>
                    <th className="w-8 px-1.5 py-1.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => {
                    const isExpanded = expandedRoots.has(a.account_number);
                    const rootTemplates = (templatesByRoot[a.account_number] || []).sort((x, y) => {
                      const xOrder = x.sub_order;
                      const yOrder = y.sub_order;
                      return xOrder - yOrder;
                    });
                    const rootBg = rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-100/60';
                    rowIdx++;
                    return (
                      <React.Fragment key={a.account_number}>
                        {/* Root row */}
                        <tr
                          className={`border-b border-slate-200 cursor-pointer group ${isExpanded ? 'bg-blue-100/50' : rootBg} hover:bg-blue-100/40`}
                          onClick={() => rootTemplates.length > 0 && toggleRoot(a.account_number)}
                        >
                          <td className="px-1.5 py-1">
                            {rootTemplates.length > 0 ? (
                              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                            ) : (
                              <span className="block w-3.5 h-3.5" />
                            )}
                          </td>
                          <td className="px-1.5 py-1 font-mono text-[11px] text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{a.account_number}</td>
                          <td className="px-1.5 py-1 text-slate-700 font-medium whitespace-nowrap overflow-hidden text-ellipsis">{a.account_type}</td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.sub_type}</td>
                          <td className="px-1.5 py-1 text-slate-400 italic whitespace-nowrap overflow-hidden text-ellipsis">
                            {a.is_contra && <AlertTriangle className="inline w-3 h-3 text-amber-500 mr-1" />}
                            {rootTemplates.length > 0 ? <span className="text-slate-300">—</span> : (a.default_display_name || <span className="text-slate-300">—</span>)}
                          </td>
                          <td className="px-1.5 py-1 text-slate-300">—</td>
                          <td className="px-1.5 py-1 text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">{a.notes || '—'}</td>
                          <td className="px-1.5 py-1"><VisibilityBadges account={a} /></td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.tax_line_mapping_sole_prop || '—'}</td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.tax_line_mapping_s_corp || '—'}</td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.tax_line_mapping_partnership || '—'}</td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.tax_line_mapping_c_corp || '—'}</td>
                          <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">{a.tax_line_mapping_personal || '—'}</td>
                          <td className="px-1.5 py-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); openEditDialog(a); }}
                              className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>

                        {/* Sub-item rows */}
                        {isExpanded && rootTemplates.map(t => {
                          const subBg = rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-100/60';
                          rowIdx++;
                          return (
                          <tr key={t.id} className={`border-b border-slate-200 ${subBg} hover:bg-blue-50/50 group`}>
                            <td className="px-1.5 py-0.5"></td>
                            <td className="px-1.5 py-0.5"></td>
                            <td className="px-1.5 py-0.5"></td>
                            <td className="px-1.5 py-0.5"></td>
                            <td className="px-1.5 py-0.5 pl-4 text-slate-700 whitespace-nowrap overflow-hidden text-ellipsis">
                              {t.status === 'retired' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-700 border border-red-300 mr-1">Retired</span>
                              )}
                              {t.needs_cpa_review && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700 border border-amber-300 mr-1" title="Needs CPA review">CPA</span>
                              )}
                              {t.default_display_name}
                            </td>
                            <td className="px-1.5 py-0.5">
                              <div className="flex items-center gap-1">
                                <span
                                  className="inline-flex items-center justify-center w-5 h-5 rounded shrink-0"
                                  style={{ backgroundColor: t.default_color || '#e2e8f0' }}
                                >
                                  {(() => {
                                    const Icon = getIconComponent(t.default_icon);
                                    return <Icon className="w-3 h-3 text-white" />;
                                })()}
                                </span>
                              </div>
                            </td>
                            <td className="px-1.5 py-0.5 text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">{t.notes || '—'}</td>
                            <td className="px-1.5 py-0.5">
                              <div className="flex gap-0.5 flex-wrap">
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
                            </td>
                            <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{(() => { const tl = taxLinesMap.get(`${t.account_number}-${t.sub_order}`); return tl?.tax_line_sole_prop || '—'; })()}</td>
                            <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{(() => { const tl = taxLinesMap.get(`${t.account_number}-${t.sub_order}`); return tl?.tax_line_s_corp || '—'; })()}</td>
                            <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{(() => { const tl = taxLinesMap.get(`${t.account_number}-${t.sub_order}`); return tl?.tax_line_partnership || '—'; })()}</td>
                            <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{(() => { const tl = taxLinesMap.get(`${t.account_number}-${t.sub_order}`); return tl?.tax_line_c_corp || '—'; })()}</td>
                            <td className="px-1.5 py-0.5 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">{(() => { const tl = taxLinesMap.get(`${t.account_number}-${t.sub_order}`); return tl?.tax_line_personal || '—'; })()}</td>
                            <td className="px-1.5 py-0.5">
                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => openEditTemplateDialog(t)}
                                  className="p-0.5 rounded text-slate-300 hover:text-slate-700 hover:bg-slate-200 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => handleDeleteTemplate(t)}
                                  className="p-0.5 rounded text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                          );
                        })}

                        {/* Add template row */}
                        {isExpanded && (
                          <tr className="bg-slate-100/40 border-b border-slate-200">
                            <td colSpan={8} className="px-1.5 py-0.5">
                              <button
                                onClick={() => handleAddTemplate(a.account_number)}
                                className="flex items-center gap-1 pl-4 text-[11px] text-blue-600 hover:text-blue-700 font-medium"
                              >
                                <Plus className="w-3 h-3" /> Add template
                              </button>
                            </td>
                            <td colSpan={6}></td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
            <DialogTitle>Edit Root Account {editingAccount?.account_number}</DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-xs">Root Display Name (admin only — hidden from users when sub-templates exist)</Label>
                <Input
                  value={editForm.default_display_name}
                  onChange={e => setEditForm({ ...editForm, default_display_name: e.target.value })}
                  className="mt-1"
                />
                <p className="text-[10px] text-slate-400 mt-1">Only shown to users if this root has no sub-templates. When sub-templates exist, users only see those names.</p>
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
                  <Label className="text-xs">Account Detail</Label>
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Sole Prop Tax Line</Label>
                  <Input
                    value={editForm.tax_line_mapping_sole_prop}
                    onChange={e => setEditForm({ ...editForm, tax_line_mapping_sole_prop: e.target.value })}
                    className="mt-1"
                    placeholder="e.g. Schedule C: Line 8"
                  />
                </div>
                <div>
                  <Label className="text-xs">S-Corp Tax Line</Label>
                  <Input
                    value={editForm.tax_line_mapping_s_corp}
                    onChange={e => setEditForm({ ...editForm, tax_line_mapping_s_corp: e.target.value })}
                    className="mt-1"
                    placeholder="e.g. Form 1120-S: Line 16"
                  />
                </div>
                <div>
                  <Label className="text-xs">Partnership Tax Line</Label>
                  <Input
                    value={editForm.tax_line_mapping_partnership}
                    onChange={e => setEditForm({ ...editForm, tax_line_mapping_partnership: e.target.value })}
                    className="mt-1"
                    placeholder="e.g. Form 1065: Line 8"
                  />
                </div>
                <div>
                  <Label className="text-xs">C-Corp Tax Line</Label>
                  <Input
                    value={editForm.tax_line_mapping_c_corp}
                    onChange={e => setEditForm({ ...editForm, tax_line_mapping_c_corp: e.target.value })}
                    className="mt-1"
                    placeholder="e.g. Form 1120: Line 13"
                  />
                </div>
                <div>
                  <Label className="text-xs">Personal Tax Line</Label>
                  <Input
                    value={editForm.tax_line_mapping_personal}
                    onChange={e => setEditForm({ ...editForm, tax_line_mapping_personal: e.target.value })}
                    className="mt-1"
                    placeholder="e.g. Schedule A: Line 4"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer mt-4">
                  <Checkbox
                    checked={editForm.needs_cpa_review}
                    onCheckedChange={v => setEditForm({ ...editForm, needs_cpa_review: !!v })}
                  />
                  <span className="text-sm">Needs CPA Review</span>
                </label>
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
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={editForm.is_contra}
                      onCheckedChange={v => setEditForm({ ...editForm, is_contra: !!v })}
                    />
                    <span className="text-sm">Contra Account</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={editForm.is_custodial_eligible}
                      onCheckedChange={v => setEditForm({ ...editForm, is_custodial_eligible: !!v })}
                    />
                    <span className="text-sm">Custodial Eligible</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={editForm.is_register_account}
                      onCheckedChange={v => setEditForm({ ...editForm, is_register_account: !!v })}
                    />
                    <span className="text-sm">Register Account (View Register)</span>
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

      {/* Edit Template Dialog */}
      <Dialog open={!!editingTemplate} onOpenChange={(open) => !open && setEditingTemplate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Template</DialogTitle>
          </DialogHeader>
          {editTemplateForm && (
            <div className="space-y-3 py-2">
              <div>
                <Label className="text-xs">Default Display Name</Label>
                <Input
                  value={editTemplateForm.default_display_name}
                  onChange={e => setEditTemplateForm({ ...editTemplateForm, default_display_name: e.target.value })}
                  className="mt-1"
                  autoFocus
                />
              </div>
              <div>
                <Label className="text-xs">Tier</Label>
                <select
                  value={editTemplateForm.tier}
                  onChange={e => setEditTemplateForm({ ...editTemplateForm, tier: e.target.value })}
                  className="mt-1 w-full border border-slate-200 rounded px-3 py-2 text-sm"
                >
                  <option value="library">Library (available but not seeded)</option>
                  <option value="default">Default (seeded for new profiles)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">Status</Label>
                <select
                  value={editTemplateForm.status || 'current'}
                  onChange={e => setEditTemplateForm({ ...editTemplateForm, status: e.target.value })}
                  className="mt-1 w-full border border-slate-200 rounded px-3 py-2 text-sm"
                >
                  <option value="current">Current (visible in library and seeding)</option>
                  <option value="retired">Retired (hidden from library and seeding; existing user copies keep working)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">Notes</Label>
                <Input
                  value={editTemplateForm.notes || ''}
                  onChange={e => setEditTemplateForm({ ...editTemplateForm, notes: e.target.value })}
                  className="mt-1"
                  placeholder="Optional guidance for this template"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Icon</Label>
                  <div className="mt-1">
                    <IconPicker
                      value={editTemplateForm.default_icon || ''}
                      onChange={(icon) => setEditTemplateForm({ ...editTemplateForm, default_icon: icon })}
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Color</Label>
                  <div className="mt-1">
                    <ColorPicker
                      value={editTemplateForm.default_color || ''}
                      onChange={(color) => setEditTemplateForm({ ...editTemplateForm, default_color: color })}
                    />
                  </div>
                </div>
              </div>
              <div>
                <Label className="text-xs mb-2">Entity Visibility</Label>
                <div className="flex items-center gap-4 flex-wrap">
                  {ENTITY_GROUPS.map(g => (
                    <label key={g.key} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={(editTemplateForm.entity_types || []).includes(g.key)}
                        onCheckedChange={v => {
                          const current = editTemplateForm.entity_types || [];
                          const next = v
                            ? [...current, g.key]
                            : current.filter(t => t !== g.key);
                          setEditTemplateForm({ ...editTemplateForm, entity_types: next });
                        }}
                      />
                      <span className="text-sm">{g.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="border-t pt-3 mt-1">
                <Label className="text-xs font-semibold">Tax Line Mappings (Sub-level overrides — leave blank to inherit from root)</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  <div>
                    <Label className="text-[10px] text-slate-500">Sole Prop</Label>
                    <Input
                      value={editTemplateForm.tax_line_mapping_sole_prop || ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, tax_line_mapping_sole_prop: e.target.value })}
                      className="mt-0.5 text-xs"
                      placeholder="Inherit from root"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-slate-500">S-Corp</Label>
                    <Input
                      value={editTemplateForm.tax_line_mapping_s_corp || ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, tax_line_mapping_s_corp: e.target.value })}
                      className="mt-0.5 text-xs"
                      placeholder="Inherit from root"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-slate-500">Partnership</Label>
                    <Input
                      value={editTemplateForm.tax_line_mapping_partnership || ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, tax_line_mapping_partnership: e.target.value })}
                      className="mt-0.5 text-xs"
                      placeholder="Inherit from root"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-slate-500">C-Corp</Label>
                    <Input
                      value={editTemplateForm.tax_line_mapping_c_corp || ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, tax_line_mapping_c_corp: e.target.value })}
                      className="mt-0.5 text-xs"
                      placeholder="Inherit from root"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-slate-500">Personal</Label>
                    <Input
                      value={editTemplateForm.tax_line_mapping_personal || ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, tax_line_mapping_personal: e.target.value })}
                      className="mt-0.5 text-xs"
                      placeholder="Inherit from root"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-slate-500">Deductible %</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={editTemplateForm.deductible_pct ?? ''}
                      onChange={e => setEditTemplateForm({ ...editTemplateForm, deductible_pct: e.target.value === '' ? null : parseInt(e.target.value) })}
                      className="mt-0.5 text-xs"
                      placeholder="N/A"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer mt-3">
                  <Checkbox
                    checked={editTemplateForm.needs_cpa_review || false}
                    onCheckedChange={v => setEditTemplateForm({ ...editTemplateForm, needs_cpa_review: !!v })}
                  />
                  <span className="text-sm">Needs CPA Review</span>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTemplate(null)}>Cancel</Button>
            <Button onClick={handleSaveTemplateEdit} disabled={savingTemplateEdit || !editTemplateForm?.default_display_name}>
              {savingTemplateEdit ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Template Dialog */}
      <Dialog open={!!showAddTemplate} onOpenChange={(open) => !open && setShowAddTemplate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Library Template for {showAddTemplate}</DialogTitle>
          </DialogHeader>
          {newTemplate && (
            <div className="space-y-3 py-2">
              <div>
                <Label className="text-xs">Default Display Name</Label>
                <Input
                  value={newTemplate.default_display_name}
                  onChange={e => setNewTemplate({ ...newTemplate, default_display_name: e.target.value })}
                  className="mt-1"
                  placeholder="e.g. Joint Checking"
                  autoFocus
                />
              </div>
              <div>
                <Label className="text-xs">Tier</Label>
                <select
                  value={newTemplate.tier}
                  onChange={e => setNewTemplate({ ...newTemplate, tier: e.target.value })}
                  className="mt-1 w-full border border-slate-200 rounded px-3 py-2 text-sm"
                >
                  <option value="library">Library (available but not seeded)</option>
                  <option value="default">Default (seeded for new profiles)</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">Library templates have no sort order (NULL). Default templates get auto-assigned the next available sub_order.</p>
              </div>
              <div>
                <Label className="text-xs">Notes</Label>
                <Input
                  value={newTemplate.notes || ''}
                  onChange={e => setNewTemplate({ ...newTemplate, notes: e.target.value })}
                  className="mt-1"
                  placeholder="Optional guidance for this template"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Icon</Label>
                  <div className="mt-1">
                    <IconPicker
                      value={newTemplate.default_icon || ''}
                      onChange={(icon) => setNewTemplate({ ...newTemplate, default_icon: icon })}
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Color</Label>
                  <div className="mt-1">
                    <ColorPicker
                      value={newTemplate.default_color || ''}
                      onChange={(color) => setNewTemplate({ ...newTemplate, default_color: color })}
                    />
                  </div>
                </div>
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

      {/* Delete Template Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Template</DialogTitle>
          </DialogHeader>
          {checkingDelete && (
            <p className="text-sm text-slate-500 py-4">Checking for user accounts...</p>
          )}
          {deleteCheck && !deleteCheck.can_delete && (
            <div className="space-y-3 py-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-slate-900">Cannot delete — template is in use</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {deleteCheck.reference_count} user account{deleteCheck.reference_count === 1 ? '' : 's'} reference this template.
                    Deleting it would break those accounts. Retire it instead — retired templates are hidden from the library and seeding, but existing user copies keep working.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>To retire: edit this template and set Status to "Retired".</span>
              </div>
            </div>
          )}
          {deleteCheck && deleteCheck.can_delete && (
            <div className="space-y-3 py-2">
              <p className="text-sm text-slate-600">
                Delete <strong>{deleteTarget?.default_display_name}</strong> ({deleteTarget?.account_number}.{deleteTarget?.sub_order})?
              </p>
              <p className="text-xs text-slate-400">No user accounts reference this template. This cannot be undone.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            {deleteCheck && !deleteCheck.can_delete && (
              <Button
                onClick={() => {
                  if (deleteTarget) openEditTemplateDialog(deleteTarget);
                  setDeleteTarget(null);
                  setDeleteCheck(null);
                }}
              >
                Retire Instead
              </Button>
            )}
            {deleteCheck && deleteCheck.can_delete && (
              <Button variant="destructive" onClick={confirmDeleteTemplate} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Backfill template_id Dialog */}
      <Dialog open={backfillOpen} onOpenChange={(open) => !open && setBackfillOpen(false)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Backfill template_id</DialogTitle>
          </DialogHeader>
          {backfillLoading && (
            <p className="text-sm text-slate-500 py-4">Loading preview...</p>
          )}
          {backfillPreview && (
            <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto">
              <p className="text-sm text-slate-600">
                This will set <code className="text-xs bg-slate-100 px-1 rounded">template_id</code> on user accounts that were created from a template but don't have it set yet. Only accounts where <code className="text-xs bg-slate-100 px-1 rounded">is_user_created = false</code> are matched. User-created accounts are skipped.
              </p>
              {(() => {
                const matched = backfillPreview.filter(r => r.status === 'matched');
                const unmatched = backfillPreview.filter(r => r.status === 'unmatched');
                const ambiguous = backfillPreview.filter(r => r.status === 'ambiguous');
                return (
                  <>
                    <div className="flex gap-3 text-sm">
                      <span className="text-emerald-600 font-medium">{matched.length} matched</span>
                      <span className="text-amber-600 font-medium">{unmatched.length} unmatched</span>
                      <span className="text-red-600 font-medium">{ambiguous.length} ambiguous</span>
                    </div>
                    {unmatched.length > 0 && (
                      <div className="rounded border border-amber-200 bg-amber-50 p-2">
                        <p className="text-xs font-semibold text-amber-700 mb-1">Unmatched (no template found for this account_number + sub_order):</p>
                        <div className="space-y-0.5">
                          {unmatched.slice(0, 20).map(r => (
                            <div key={r.user_account_id} className="text-xs text-amber-600">
                              {r.account_number}.{r.sub_account_order} — {r.display_name}
                            </div>
                          ))}
                          {unmatched.length > 20 && <div className="text-xs text-amber-500">...and {unmatched.length - 20} more</div>}
                        </div>
                      </div>
                    )}
                    {ambiguous.length > 0 && (
                      <div className="rounded border border-red-200 bg-red-50 p-2">
                        <p className="text-xs font-semibold text-red-700 mb-1">Ambiguous (multiple templates match — will be skipped):</p>
                        <div className="space-y-0.5">
                          {ambiguous.slice(0, 20).map(r => (
                            <div key={r.user_account_id} className="text-xs text-red-600">
                              {r.account_number}.{r.sub_account_order} — {r.display_name}
                            </div>
                          ))}
                          {ambiguous.length > 20 && <div className="text-xs text-red-500">...and {ambiguous.length - 20} more</div>}
                        </div>
                      </div>
                    )}
                    {matched.length > 0 && (
                      <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
                        <p className="text-xs font-semibold text-emerald-700 mb-1">Matched (will be updated):</p>
                        <div className="space-y-0.5 max-h-40 overflow-y-auto">
                          {matched.slice(0, 50).map(r => (
                            <div key={r.user_account_id} className="text-xs text-emerald-600">
                              {r.account_number}.{r.sub_account_order} — {r.display_name} → {r.matched_template_name}
                            </div>
                          ))}
                          {matched.length > 50 && <div className="text-xs text-emerald-500">...and {matched.length - 50} more</div>}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBackfillOpen(false)}>Cancel</Button>
            <Button
              onClick={handleExecuteBackfill}
              disabled={backfillExecuting || !backfillPreview || backfillPreview.filter(r => r.status === 'matched').length === 0}
            >
              {backfillExecuting ? 'Executing...' : 'Execute Backfill'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

import { useState } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/api/supabaseClient';
import { businessEntitiesAPI } from '@/api/businessEntities';
import { businessOwnershipsAPI } from '@/api/businessOwnerships';
import { businessTaxJurisdictionsAPI } from '@/api/businessTaxJurisdictions';
import { toast } from 'sonner';
import { ChevronRight, ChevronLeft, Plus, Trash2, Building2, Check } from 'lucide-react';
import { useProfile } from '@/contexts/ProfileContext';

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY',
];

const ENTITY_TYPES = [
  { value: 'llc', label: 'LLC', desc: 'Limited Liability Company' },
  { value: 's_corporation', label: 'S-Corp', desc: 'S Corporation' },
  { value: 'c_corporation', label: 'C-Corp', desc: 'C Corporation' },
  { value: 'partnership', label: 'Partnership', desc: 'General or Limited Partnership' },
  { value: 'sole_proprietorship', label: 'Sole Prop', desc: 'Sole Proprietorship' },
  { value: 'nonprofit', label: 'Nonprofit', desc: '501(c) Organization' },
  { value: 'trust', label: 'Trust', desc: 'Business Trust' },
  { value: 'other', label: 'Other', desc: 'Other entity type' },
];

const TAX_CLASSIFICATIONS = [
  { value: 'disregarded_entity', label: 'Disregarded Entity', desc: 'Taxed on personal return (Schedule C) — default for single-member LLC' },
  { value: 'partnership', label: 'Partnership', desc: 'Taxed as partnership (Form 1065, K-1s) — default for multi-member LLC' },
  { value: 's_corp', label: 'S Corporation', desc: 'Pass-through with salary (Form 1120-S, K-1s)' },
  { value: 'c_corp', label: 'C Corporation', desc: 'Taxed at entity level (Form 1120)' },
];

const NAICS_COMMON = [
  { code: '236100', label: 'Construction — Residential' },
  { code: '236200', label: 'Construction — Commercial' },
  { code: '531100', label: 'Real Estate — Lessors of Real Property' },
  { code: '531210', label: 'Real Estate — Brokers & Agents' },
  { code: '551112', label: 'Holding Companies' },
  { code: '523900', label: 'Investment Activities' },
  { code: '541100', label: 'Legal Services' },
  { code: '541200', label: 'Accounting & Tax' },
  { code: '541500', label: 'IT & Technology' },
  { code: '722500', label: 'Restaurants & Food Service' },
  { code: '441100', label: 'Retail — Auto Dealers' },
  { code: '621100', label: 'Healthcare' },
  { code: '000000', label: 'Other' },
];

const STEPS = ['Identity', 'Legal Structure', 'Tax Setup', 'Ownership', 'States'];

function StepIndicator({ current, total }) {
  return (
    <div className="flex items-center gap-1.5 mb-6">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
            i < current ? 'bg-emerald-500 text-white' :
            i === current ? 'bg-slate-900 text-white' :
            'bg-slate-200 text-slate-400'
          }`}>
            {i < current ? <Check className="w-3.5 h-3.5" /> : i + 1}
          </div>
          {i < total - 1 && (
            <div className={`h-px w-6 ${i < current ? 'bg-emerald-400' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
      <span className="ml-2 text-xs text-slate-500 font-medium">{STEPS[current]}</span>
    </div>
  );
}

function OwnerRow({ owner, index, profiles, onUpdate, onRemove }) {
  const remaining = 100 - 0; // parent handles sum
  return (
    <div className="flex gap-2 items-start p-3 bg-slate-50 rounded-lg border border-slate-200">
      <div className="flex-1 space-y-2">
        <Select value={owner.owner_type} onValueChange={v => onUpdate(index, 'owner_type', v)}>
          <SelectTrigger className="h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="profile">Household Member</SelectItem>
            <SelectItem value="business">Another Business</SelectItem>
            <SelectItem value="outside_contact">Outside Party</SelectItem>
          </SelectContent>
        </Select>

        {owner.owner_type === 'profile' && (
          <Select value={owner.household_profile_id || ''} onValueChange={v => onUpdate(index, 'household_profile_id', v)}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="Select person..." />
            </SelectTrigger>
            <SelectContent>
              {profiles.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {owner.owner_type === 'business' && (
          <Select value={owner.owner_business_profile_id || ''} onValueChange={v => onUpdate(index, 'owner_business_profile_id', v)}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="Select business..." />
            </SelectTrigger>
            <SelectContent>
              {profiles.filter(p => p.profile_type === 'business').map(p => (
                <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
              ))}
              {profiles.filter(p => p.profile_type === 'business').length === 0 && (
                <SelectItem value="" disabled>No business profiles yet</SelectItem>
              )}
            </SelectContent>
          </Select>
        )}

        {owner.owner_type === 'outside_contact' && (
          <Input
            value={owner.owner_display_name || ''}
            onChange={e => onUpdate(index, 'owner_display_name', e.target.value)}
            placeholder="Name of outside owner..."
            className="h-8 text-sm"
          />
        )}
      </div>
      <div className="w-20 shrink-0">
        <div className="relative">
          <Input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={owner.ownership_percentage || ''}
            onChange={e => onUpdate(index, 'ownership_percentage', parseFloat(e.target.value) || 0)}
            className="h-8 text-sm pr-6"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0 shrink-0 text-slate-400 hover:text-red-500"
        onClick={() => onRemove(index)}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

export default function BusinessProfileSheet({ open, onOpenChange, onCreated }) {
  const { activeProfile } = useProfile();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [createdProfileId, setCreatedProfileId] = useState(null);

  // Step 0 — Identity
  const [identity, setIdentity] = useState({
    display_name: '',
    dba_name: '',
    business_activity_description: '',
  });

  // Step 1 — Legal structure
  const [legal, setLegal] = useState({
    entity_type: '',
    ein: '',
    formation_state: '',
    formation_date: '',
  });

  // Step 2 — Tax setup
  const [tax, setTax] = useState({
    tax_classification: '',
    fiscal_year_end_month: 12,
    accounting_method: 'cash',
    naics_code: '',
    has_employees: false,
    s_corp_election_date: '',
  });

  // Step 3 — Ownership
  const [owners, setOwners] = useState([
    { owner_type: 'profile', household_profile_id: activeProfile?.id || '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' },
  ]);
  const [allProfiles, setAllProfiles] = useState([]);

  // Step 4 — States
  const [jurisdictions, setJurisdictions] = useState([]);

  const totalPct = owners.reduce((sum, o) => sum + (parseFloat(o.ownership_percentage) || 0), 0);
  const pctColor = Math.abs(totalPct - 100) < 0.01 ? 'text-emerald-600' : 'text-red-500';

  const handleNext = async () => {
    if (step === 0) {
      if (!identity.display_name.trim()) { toast.error('Business name is required'); return; }

      // Create the profile record on step 0 completion
      setSaving(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const profileId = crypto.randomUUID();

        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: profileId,
            user_id: user.id,
            profile_type: 'business',
            display_name: identity.display_name.trim(),
            is_deleted: false,
          });
        if (profileError) throw profileError;

        const { error: membershipError } = await supabase
          .from('profile_memberships')
          .insert({ profile_id: profileId, user_id: user.id, role: 'owner' });
        if (membershipError) throw membershipError;

        setCreatedProfileId(profileId);

        // Load all profiles for ownership step
        const { data: myProfiles } = await supabase
          .from('profiles')
          .select('id, display_name, profile_type')
          .eq('user_id', user.id)
          .eq('is_deleted', false)
          .neq('id', profileId);
        setAllProfiles(myProfiles || []);

        // Pre-fill owner with current profile
        setOwners([{
          owner_type: 'profile',
          household_profile_id: '',
          ownership_percentage: 100,
          owner_display_name: '',
          owner_business_profile_id: '',
        }]);

        setStep(1);
      } catch (err) {
        toast.error(err.message || 'Failed to create business profile');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (step === 3) {
      // Validate ownership totals
      if (owners.length > 0 && Math.abs(totalPct - 100) > 0.01) {
        toast.error(`Ownership must total 100%. Currently ${totalPct.toFixed(2)}%`);
        return;
      }
    }

    if (step < STEPS.length - 1) setStep(s => s + 1);
  };

  const handleBack = () => setStep(s => s - 1);

  const handleSkipAndFinish = async () => {
    await saveAll();
  };

  const saveAll = async () => {
    if (!createdProfileId) return;
    setSaving(true);
    try {
      // Save entity tax data
      await businessEntitiesAPI.upsert(createdProfileId, {
        dba_name: identity.dba_name || null,
        business_activity_description: identity.business_activity_description || null,
        entity_type: legal.entity_type || null,
        ein: legal.ein || null,
        formation_state: legal.formation_state || null,
        formation_date: legal.formation_date || null,
        tax_classification: tax.tax_classification || null,
        fiscal_year_end_month: tax.fiscal_year_end_month,
        accounting_method: tax.accounting_method,
        naics_code: tax.naics_code || null,
        has_employees: tax.has_employees,
        s_corp_election_date: tax.s_corp_election_date || null,
      });

      // Save ownerships
      if (owners.length > 0 && Math.abs(totalPct - 100) < 0.01) {
        const ownerRows = owners.map(o => ({
          owner_type: o.owner_type,
          household_profile_id: o.owner_type === 'profile' ? (o.household_profile_id || null) : null,
          owner_business_profile_id: o.owner_type === 'business' ? (o.owner_business_profile_id || null) : null,
          owner_contact_id: null,
          owner_display_name: o.owner_type === 'outside_contact' ? o.owner_display_name : null,
          ownership_percentage: parseFloat(o.ownership_percentage) || 0,
          receives_k1: ['s_corp', 'partnership'].includes(tax.tax_classification),
        }));
        await businessOwnershipsAPI.replaceAll(createdProfileId, ownerRows);
      }

      // Save jurisdictions
      if (jurisdictions.length > 0) {
        await businessTaxJurisdictionsAPI.replaceAll(createdProfileId, jurisdictions);
      }

      toast.success('Business profile created');
      resetForm();
      onOpenChange(false);
      if (onCreated) onCreated(createdProfileId);
    } catch (err) {
      toast.error(err.message || 'Failed to save business details');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setStep(0);
    setCreatedProfileId(null);
    setIdentity({ display_name: '', dba_name: '', business_activity_description: '' });
    setLegal({ entity_type: '', ein: '', formation_state: '', formation_date: '' });
    setTax({ tax_classification: '', fiscal_year_end_month: 12, accounting_method: 'cash', naics_code: '', has_employees: false, s_corp_election_date: '' });
    setOwners([{ owner_type: 'profile', household_profile_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
    setJurisdictions([]);
  };

  const handleClose = () => {
    if (createdProfileId && step < STEPS.length - 1) {
      // Profile was already created — save partial data and close
      saveAll();
      return;
    }
    resetForm();
    onOpenChange(false);
  };

  const updateOwner = (index, field, value) => {
    setOwners(prev => prev.map((o, i) => i === index ? { ...o, [field]: value } : o));
  };

  const addOwner = () => {
    setOwners(prev => [...prev, { owner_type: 'profile', household_profile_id: '', ownership_percentage: 0, owner_display_name: '', owner_business_profile_id: '' }]);
  };

  const removeOwner = (index) => {
    setOwners(prev => prev.filter((_, i) => i !== index));
  };

  const toggleJurisdiction = (state) => {
    setJurisdictions(prev => {
      const exists = prev.find(j => j.state === state);
      if (exists) return prev.filter(j => j.state !== state);
      return [...prev, {
        state,
        is_formation_state: state === legal.formation_state,
        files_state_return: true,
        has_ptet_election: false,
        franchise_tax_applicable: ['TX', 'CA', 'DE'].includes(state),
        gross_receipts_tax: ['TX', 'OH', 'NV'].includes(state),
        nexus_type: 'physical_presence',
        foreign_qualification: state !== legal.formation_state,
      }];
    });
  };

  const isStateSelected = (state) => jurisdictions.some(j => j.state === state);

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent className="sm:max-w-[560px] overflow-y-auto flex flex-col" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}>
        <SheetHeader className="shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
              <Building2 className="w-4 h-4 text-orange-600" />
            </div>
            <SheetTitle>New Business Profile</SheetTitle>
          </div>
          <SheetDescription className="sr-only">Create a new business profile</SheetDescription>
        </SheetHeader>

        <div className="flex-1 mt-6">
          <StepIndicator current={step} total={STEPS.length} />

          {/* Step 0 — Identity */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="biz-name">Legal Business Name <span className="text-red-500">*</span></Label>
                <Input
                  id="biz-name"
                  value={identity.display_name}
                  onChange={e => setIdentity(p => ({ ...p, display_name: e.target.value }))}
                  placeholder="e.g., Smith Holding Company LLC"
                  autoFocus
                />
              </div>
              <div>
                <Label htmlFor="biz-dba">DBA / Trade Name</Label>
                <Input
                  id="biz-dba"
                  value={identity.dba_name}
                  onChange={e => setIdentity(p => ({ ...p, dba_name: e.target.value }))}
                  placeholder="Doing Business As (if different)"
                />
              </div>
              <div>
                <Label htmlFor="biz-desc">What does this business do?</Label>
                <Textarea
                  id="biz-desc"
                  value={identity.business_activity_description}
                  onChange={e => setIdentity(p => ({ ...p, business_activity_description: e.target.value }))}
                  placeholder="Brief description of business activities..."
                  rows={3}
                />
              </div>
            </div>
          )}

          {/* Step 1 — Legal Structure */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label className="mb-2 block">Entity Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {ENTITY_TYPES.map(et => (
                    <button
                      key={et.value}
                      type="button"
                      onClick={() => setLegal(p => ({ ...p, entity_type: et.value }))}
                      className={`p-3 rounded-lg border-2 text-left transition-all ${
                        legal.entity_type === et.value
                          ? 'border-orange-400 bg-orange-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-semibold text-sm text-slate-900">{et.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{et.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="biz-ein">EIN</Label>
                  <Input
                    id="biz-ein"
                    value={legal.ein}
                    onChange={e => setLegal(p => ({ ...p, ein: e.target.value.replace(/[^\d-]/g, '') }))}
                    placeholder="XX-XXXXXXX"
                    maxLength={10}
                  />
                  <p className="text-xs text-slate-400 mt-1">Employer Identification Number</p>
                </div>
                <div>
                  <Label htmlFor="biz-fdate">Formation Date</Label>
                  <Input
                    id="biz-fdate"
                    type="date"
                    value={legal.formation_date}
                    onChange={e => setLegal(p => ({ ...p, formation_date: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label>Formation State</Label>
                <Select value={legal.formation_state} onValueChange={v => setLegal(p => ({ ...p, formation_state: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select state..." /></SelectTrigger>
                  <SelectContent>
                    {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 2 — Tax Setup */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <Label className="mb-2 block">Tax Classification</Label>
                <div className="space-y-2">
                  {TAX_CLASSIFICATIONS.map(tc => (
                    <button
                      key={tc.value}
                      type="button"
                      onClick={() => setTax(p => ({ ...p, tax_classification: tc.value }))}
                      className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                        tax.tax_classification === tc.value
                          ? 'border-orange-400 bg-orange-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-semibold text-sm text-slate-900">{tc.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{tc.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Accounting Method</Label>
                  <Select value={tax.accounting_method} onValueChange={v => setTax(p => ({ ...p, accounting_method: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="accrual">Accrual</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Fiscal Year Ends</Label>
                  <Select
                    value={String(tax.fiscal_year_end_month)}
                    onValueChange={v => setTax(p => ({ ...p, fiscal_year_end_month: parseInt(v) }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>{m} ({i + 1})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Industry / Business Activity (NAICS)</Label>
                <Select value={tax.naics_code} onValueChange={v => setTax(p => ({ ...p, naics_code: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select industry..." /></SelectTrigger>
                  <SelectContent>
                    {NAICS_COMMON.map(n => (
                      <SelectItem key={n.code} value={n.code}>{n.label} ({n.code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <div className="text-sm font-medium text-slate-900">Has Employees</div>
                  <div className="text-xs text-slate-500">Payroll taxes & W-2s required</div>
                </div>
                <Switch
                  checked={tax.has_employees}
                  onCheckedChange={v => setTax(p => ({ ...p, has_employees: v }))}
                />
              </div>
              {tax.entity_type === 'llc' && (
                <div>
                  <Label htmlFor="scorp-date">S-Corp Election Date</Label>
                  <Input
                    id="scorp-date"
                    type="date"
                    value={tax.s_corp_election_date}
                    onChange={e => setTax(p => ({ ...p, s_corp_election_date: e.target.value }))}
                  />
                  <p className="text-xs text-slate-400 mt-1">Date Form 2553 was filed, if applicable</p>
                </div>
              )}
            </div>
          )}

          {/* Step 3 — Ownership */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Who owns this business and at what percentage? Total must equal 100%.
              </p>
              <div className="space-y-2">
                {owners.map((owner, i) => (
                  <OwnerRow
                    key={i}
                    owner={owner}
                    index={i}
                    profiles={allProfiles}
                    onUpdate={updateOwner}
                    onRemove={removeOwner}
                  />
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addOwner} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                Add Owner
              </Button>
              <div className={`text-sm font-semibold ${pctColor}`}>
                Total: {totalPct.toFixed(2)}%
                {Math.abs(totalPct - 100) < 0.01 && <Check className="w-3.5 h-3.5 inline ml-1 text-emerald-500" />}
              </div>
            </div>
          )}

          {/* Step 4 — States */}
          {step === 4 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Select all states where this business is registered or has a tax filing obligation.
                {legal.formation_state && ` Formation state (${legal.formation_state}) is pre-selected.`}
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {US_STATES.map(s => {
                  const selected = isStateSelected(s);
                  const isFormation = s === legal.formation_state;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleJurisdiction(s)}
                      className={`py-1.5 px-1 rounded text-xs font-medium transition-all border ${
                        selected
                          ? isFormation
                            ? 'bg-orange-500 text-white border-orange-500'
                            : 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              {jurisdictions.length > 0 && (
                <div className="text-xs text-slate-500">
                  {jurisdictions.length} state{jurisdictions.length !== 1 ? 's' : ''} selected
                  {jurisdictions.some(j => j.franchise_tax_applicable) && ' · Franchise tax applies in some states'}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 pt-4 border-t border-slate-200 flex items-center justify-between mt-6">
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={handleBack} disabled={saving}>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={handleSkipAndFinish} disabled={saving} className="text-slate-500">
                Save & Finish
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {step === 0 && (
              <Button variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }} disabled={saving}>
                Cancel
              </Button>
            )}
            <Button
              size="sm"
              onClick={step === STEPS.length - 1 ? saveAll : handleNext}
              disabled={saving || (step === 0 && !identity.display_name.trim())}
              className="bg-slate-900 hover:bg-slate-800"
            >
              {saving ? 'Saving...' : step === STEPS.length - 1 ? 'Finish' : (
                <>Next <ChevronRight className="w-4 h-4 ml-1" /></>
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

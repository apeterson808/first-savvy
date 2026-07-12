import { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/api/supabaseClient';
import { childProfilesAPI } from '@/api/childProfiles';
import { businessEntitiesAPI } from '@/api/businessEntities';
import { businessOwnershipsAPI } from '@/api/businessOwnerships';
import { businessTaxJurisdictionsAPI } from '@/api/businessTaxJurisdictions';
import { contactInvitationsAPI } from '@/api/contactInvitations';
import { useProfile } from '@/contexts/ProfileContext';
import { toast } from 'sonner';
import {
  Users, Baby, UserCheck, Briefcase, ChevronLeft, ChevronRight,
  Check, Loader2, Pencil, X, Plus, Trash2, Building2, Eye, EyeOff,
} from 'lucide-react';
import { differenceInYears } from 'date-fns';

// ── Constants ──────────────────────────────────────────────────────────────

const CUSTOM_COLORS = [
  '#AACC96','#25533F','#F4BEAE','#52A5CE','#FF7BAC','#876029',
  '#6D1F42','#D3B6D3','#EFCE7B','#B8CEE8','#EF6F3C','#AFAB23',
  '#FF9B82','#4DB8A8','#C8B6E2','#D67F5E','#88B69D','#D4A5A5',
];

const RELATIONSHIP_OPTIONS = [
  { value: 'child_of_member', label: 'Child', desc: 'My son or daughter', defaultViewMine: false, defaultViewTheirs: true },
  { value: 'caregiver_managed', label: 'I Manage Their Finances', desc: 'Parent, dependent adult, or anyone whose finances you oversee', defaultViewMine: false, defaultViewTheirs: true },
  { value: 'spouse_partner', label: 'Spouse / Partner', desc: 'Joint finances and full mutual access', defaultViewMine: true, defaultViewTheirs: true },
  { value: 'sibling', label: 'Sibling', desc: 'Brother or sister', defaultViewMine: true, defaultViewTheirs: true },
  { value: 'other', label: 'Other Family', desc: 'Other household or family member', defaultViewMine: false, defaultViewTheirs: false },
];

// Business wizard constants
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
  { value: 'disregarded_entity', label: 'Disregarded Entity', desc: 'Taxed on personal return (Schedule C)' },
  { value: 'partnership', label: 'Partnership', desc: 'Taxed as partnership (Form 1065, K-1s)' },
  { value: 's_corp', label: 'S Corporation', desc: 'Pass-through with salary (Form 1120-S)' },
  { value: 'c_corp', label: 'C Corporation', desc: 'Taxed at entity level (Form 1120)' },
];
const NAICS_COMMON = [
  { code: '236100', label: 'Construction — Residential' },
  { code: '531100', label: 'Real Estate — Lessors' },
  { code: '551112', label: 'Holding Companies' },
  { code: '523900', label: 'Investment Activities' },
  { code: '541100', label: 'Legal Services' },
  { code: '541200', label: 'Accounting & Tax' },
  { code: '541500', label: 'IT & Technology' },
  { code: '722500', label: 'Restaurants & Food Service' },
  { code: '621100', label: 'Healthcare' },
  { code: '000000', label: 'Other' },
];
const BIZ_STEPS = ['Identity', 'Legal Structure', 'Tax Setup', 'Ownership', 'States'];

// ── Type picker cards ──────────────────────────────────────────────────────

const PROFILE_TYPES = [
  {
    key: 'child',
    icon: Baby,
    color: 'blue',
    title: 'Child Profile',
    desc: 'Create a managed profile with login credentials for a child you oversee',
  },
  {
    key: 'adult',
    icon: UserCheck,
    color: 'teal',
    title: 'Adult Family Member',
    desc: 'Spouse, parent, sibling, or anyone you share finances with or help manage',
  },
  {
    key: 'business',
    icon: Briefcase,
    color: 'orange',
    title: 'Business Profile',
    desc: 'LLC, S-Corp, sole proprietorship, or other business entity',
  },
];

// ── Small helpers ──────────────────────────────────────────────────────────

function BizStepIndicator({ current }) {
  return (
    <div className="flex items-center gap-1.5 mb-6">
      {BIZ_STEPS.map((label, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
            i < current ? 'bg-emerald-500 text-white' :
            i === current ? 'bg-slate-900 text-white' :
            'bg-slate-200 text-slate-400'
          }`}>
            {i < current ? <Check className="w-3.5 h-3.5" /> : i + 1}
          </div>
          {i < BIZ_STEPS.length - 1 && (
            <div className={`h-px w-6 ${i < current ? 'bg-emerald-400' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
      <span className="ml-2 text-xs text-slate-500 font-medium">{BIZ_STEPS[current]}</span>
    </div>
  );
}

function OwnerRow({ owner, index, profiles, onUpdate, onRemove }) {
  return (
    <div className="flex gap-2 items-start p-3 bg-slate-50 rounded-lg border border-slate-200">
      <div className="flex-1 space-y-2">
        <Select value={owner.owner_type} onValueChange={v => onUpdate(index, 'owner_type', v)}>
          <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="profile">Household Member</SelectItem>
            <SelectItem value="business">Another Business</SelectItem>
            <SelectItem value="outside_contact">Outside Party</SelectItem>
          </SelectContent>
        </Select>
        {owner.owner_type === 'profile' && (
          <Select value={owner.household_profile_id || ''} onValueChange={v => onUpdate(index, 'household_profile_id', v)}>
            <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select person..." /></SelectTrigger>
            <SelectContent>
              {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {owner.owner_type === 'business' && (
          <Select value={owner.owner_business_profile_id || ''} onValueChange={v => onUpdate(index, 'owner_business_profile_id', v)}>
            <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select business..." /></SelectTrigger>
            <SelectContent>
              {profiles.filter(p => p.profile_type === 'business').map(p =>
                <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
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
            type="number" min="0" max="100" step="0.01"
            value={owner.ownership_percentage || ''}
            onChange={e => onUpdate(index, 'ownership_percentage', parseFloat(e.target.value) || 0)}
            className="h-8 text-sm pr-6"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
        </div>
      </div>
      <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0 shrink-0 text-slate-400 hover:text-red-500" onClick={() => onRemove(index)}>
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function AddProfileSheet({ open, onOpenChange, onCreated }) {
  const { activeProfile } = useProfile();
  const [profileType, setProfileType] = useState(null); // null | 'child' | 'adult' | 'business'
  const [saving, setSaving] = useState(false);

  // ── Child state ──────────────────────────────────────────────────────────
  const [childForm, setChildForm] = useState({
    first_name: '', last_name: '', display_name: '', date_of_birth: '',
    sex: '', notes: '', username: '', email: '', pin: '',
    avatar: { color: '#52A5CE' },
  });
  const [childAge, setChildAge] = useState(null);
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [avatarPopoverOpen, setAvatarPopoverOpen] = useState(false);
  const [avatarTab, setAvatarTab] = useState('color');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (childForm.date_of_birth) {
      setChildAge(differenceInYears(new Date(), new Date(childForm.date_of_birth)));
    } else {
      setChildAge(null);
    }
  }, [childForm.date_of_birth]);

  useEffect(() => {
    if (!childForm.username || childForm.username.length < 3) {
      setUsernameAvailable(null);
      return;
    }
    const t = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const result = await childProfilesAPI.checkUsernameAvailability(childForm.username);
        setUsernameAvailable(result.available);
      } catch {
        setUsernameAvailable(null);
      } finally {
        setCheckingUsername(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [childForm.username]);

  const childInitials = () => {
    const f = childForm.first_name?.trim()[0] || '';
    const l = childForm.last_name?.trim()[0] || '';
    return (f + l).toUpperCase();
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be less than 5MB'); return; }
    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const filePath = `avatars/${activeProfile?.id}-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
      setChildForm(p => ({ ...p, avatar: { ...p.avatar, imageUrl: publicUrl } }));
      toast.success('Image uploaded');
      setAvatarPopoverOpen(false);
    } catch {
      toast.error('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitChild = async (e) => {
    e.preventDefault();
    if (!childForm.first_name.trim()) { toast.error('First name is required'); return; }
    if (!childForm.last_name.trim()) { toast.error('Last name is required'); return; }
    if (!childForm.username || childForm.username.length < 3) { toast.error('Username must be at least 3 characters'); return; }
    if (!usernameAvailable) { toast.error('Username is not available'); return; }
    if (childForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(childForm.email)) { toast.error('Invalid email address'); return; }
    if (!childForm.pin || !/^\d{4}$/.test(childForm.pin)) { toast.error('PIN must be exactly 4 digits'); return; }
    try {
      setSaving(true);
      const created = await childProfilesAPI.createChildProfile(activeProfile?.id, {
        first_name: childForm.first_name,
        last_name: childForm.last_name,
        child_name: `${childForm.first_name} ${childForm.last_name}`,
        display_name: childForm.display_name || null,
        date_of_birth: childForm.date_of_birth || null,
        sex: childForm.sex || null,
        avatar: childForm.avatar,
        notes: childForm.notes || null,
        username: childForm.username,
        email: childForm.email || null,
        login_enabled: true,
        family_role: 'child',
      });
      await childProfilesAPI.setChildPin(created.id, childForm.pin);
      toast.success('Child profile created');
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to create child profile');
    } finally {
      setSaving(false);
    }
  };

  // ── Adult state ──────────────────────────────────────────────────────────
  const [adultStep, setAdultStep] = useState('relationship'); // 'relationship' | 'lookup' | 'permissions' | 'confirm'
  const [relationship, setRelationship] = useState(null); // one of RELATIONSHIP_OPTIONS
  const [iCanViewTheirData, setICanViewTheirData] = useState(true);
  const [theyCanViewMyData, setTheyCanViewMyData] = useState(false);
  const [adultEmail, setAdultEmail] = useState('');
  const [adultSearchResult, setAdultSearchResult] = useState(null); // null | 'not_found' | { user_id, email, display_name }
  const [adultSearching, setAdultSearching] = useState(false);
  const [adultName, setAdultName] = useState('');

  const handleSelectRelationship = (rel) => {
    setRelationship(rel);
    setICanViewTheirData(rel.defaultViewTheirs);
    setTheyCanViewMyData(rel.defaultViewMine);
    setAdultStep('lookup');
  };

  const handleSearchAdult = async (e) => {
    e.preventDefault();
    if (!adultEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adultEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }
    setAdultSearching(true);
    setAdultSearchResult(null);
    try {
      const { data, error } = await supabase.rpc('find_user_by_email', { p_email: adultEmail.trim().toLowerCase() });
      if (error) throw error;
      if (!data || data.length === 0) {
        setAdultSearchResult('not_found');
      } else {
        setAdultSearchResult(data[0]);
        setAdultName(data[0].display_name || data[0].email || '');
      }
    } catch (err) {
      toast.error('Search failed: ' + (err.message || 'Unknown error'));
    } finally {
      setAdultSearching(false);
    }
  };

  const handleSendHouseholdRequest = async () => {
    if (!adultSearchResult || adultSearchResult === 'not_found') return;
    try {
      setSaving(true);
      const { data, error } = await supabase.rpc('request_join_household', {
        p_owner_user_id: adultSearchResult.user_id,
        p_requester_display_name: activeProfile?.display_name || 'A family member',
      });
      if (error) throw error;
      toast.success(`Request sent to ${adultSearchResult.display_name || adultSearchResult.email}`);
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to send request');
    } finally {
      setSaving(false);
    }
  };

  const handleSendAdultInvite = async () => {
    if (!adultEmail.trim()) return;
    try {
      setSaving(true);
      // Create a contact record first, then send the invitation
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const profileId = activeProfile?.id;
      const displayName = adultName.trim() || adultEmail.trim();

      const { data: contact, error: contactError } = await supabase
        .from('contacts')
        .insert({
          profile_id: profileId,
          name: displayName,
          email: adultEmail.trim().toLowerCase(),
          type: 'person',
          family_role: relationship?.value || 'other',
          merge_status: 'invite_sent',
        })
        .select()
        .single();
      if (contactError) throw contactError;

      await supabase
        .from('contact_invitations')
        .insert({
          contact_id: contact.id,
          invited_by_user_id: user.id,
          invited_email: adultEmail.trim().toLowerCase(),
          status: 'pending',
          intended_relationship_type: relationship?.value || 'other',
          intended_can_view_my_data: theyCanViewMyData,
          intended_i_can_view_their_data: iCanViewTheirData,
        });

      toast.success(`Invitation sent to ${adultEmail}`);
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to send invitation');
    } finally {
      setSaving(false);
    }
  };

  const handleLinkExistingAdult = async () => {
    if (!adultSearchResult || adultSearchResult === 'not_found') return;
    try {
      setSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Create a contact linked to their user account
      await supabase
        .from('contacts')
        .insert({
          profile_id: activeProfile?.id,
          name: adultSearchResult.display_name || adultSearchResult.email,
          email: adultSearchResult.email,
          type: 'person',
          family_role: relationship?.value || 'other',
          linked_user_id: adultSearchResult.user_id,
          connection_status: 'connected',
          merge_status: 'linked',
        });

      toast.success(`${adultSearchResult.display_name || adultSearchResult.email} added to your profiles`);
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to link account');
    } finally {
      setSaving(false);
    }
  };

  // ── Business state ───────────────────────────────────────────────────────
  const [bizStep, setBizStep] = useState(0);
  const [bizProfileId, setBizProfileId] = useState(null);
  const [identity, setIdentity] = useState({ display_name: '', dba_name: '', business_activity_description: '' });
  const [legal, setLegal] = useState({ entity_type: '', ein: '', formation_state: '', formation_date: '' });
  const [tax, setTax] = useState({ tax_classification: '', fiscal_year_end_month: 12, accounting_method: 'cash', naics_code: '', has_employees: false });
  const [owners, setOwners] = useState([{ owner_type: 'profile', household_profile_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
  const [allProfiles, setAllProfiles] = useState([]);
  const [jurisdictions, setJurisdictions] = useState([]);

  const totalPct = owners.reduce((sum, o) => sum + (parseFloat(o.ownership_percentage) || 0), 0);

  const handleBizNext = async () => {
    if (bizStep === 0) {
      if (!identity.display_name.trim()) { toast.error('Business name is required'); return; }
      setSaving(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');
        const { data: profile, error } = await supabase
          .from('profiles')
          .insert({ user_id: user.id, profile_type: 'business', display_name: identity.display_name.trim(), is_deleted: false })
          .select().single();
        if (error) throw error;
        setBizProfileId(profile.id);

        await supabase.from('profile_memberships').insert({ profile_id: profile.id, user_id: user.id, role: 'owner' });

        const { data: myProfiles } = await supabase
          .from('profiles').select('id, display_name, profile_type')
          .eq('user_id', user.id).eq('is_deleted', false).neq('id', profile.id);
        setAllProfiles(myProfiles || []);
        setOwners([{ owner_type: 'profile', household_profile_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
        setBizStep(1);
      } catch (err) {
        toast.error(err.message || 'Failed to create business profile');
      } finally {
        setSaving(false);
      }
      return;
    }
    if (bizStep === 3 && owners.length > 0 && Math.abs(totalPct - 100) > 0.01) {
      toast.error(`Ownership must total 100%. Currently ${totalPct.toFixed(2)}%`);
      return;
    }
    if (bizStep < BIZ_STEPS.length - 1) setBizStep(s => s + 1);
  };

  const saveBiz = async () => {
    if (!bizProfileId) return;
    setSaving(true);
    try {
      await businessEntitiesAPI.upsert(bizProfileId, {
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
      });
      if (owners.length > 0 && Math.abs(totalPct - 100) < 0.01) {
        await businessOwnershipsAPI.replaceAll(bizProfileId, owners.map(o => ({
          owner_type: o.owner_type,
          household_profile_id: o.owner_type === 'profile' ? (o.household_profile_id || null) : null,
          owner_business_profile_id: o.owner_type === 'business' ? (o.owner_business_profile_id || null) : null,
          owner_contact_id: null,
          owner_display_name: o.owner_type === 'outside_contact' ? o.owner_display_name : null,
          ownership_percentage: parseFloat(o.ownership_percentage) || 0,
          receives_k1: ['s_corp', 'partnership'].includes(tax.tax_classification),
        })));
      }
      if (jurisdictions.length > 0) {
        await businessTaxJurisdictionsAPI.replaceAll(bizProfileId, jurisdictions);
      }
      toast.success('Business profile created');
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to save business details');
    } finally {
      setSaving(false);
    }
  };

  // ── Reset & close ────────────────────────────────────────────────────────

  const resetAll = () => {
    setProfileType(null);
    // child
    setChildForm({ first_name: '', last_name: '', display_name: '', date_of_birth: '', sex: '', notes: '', username: '', email: '', pin: '', avatar: { color: '#52A5CE' } });
    setChildAge(null);
    setUsernameAvailable(null);
    setAvatarPopoverOpen(false);
    // adult
    setAdultStep('relationship');
    setRelationship(null);
    setAdultEmail('');
    setAdultSearchResult(null);
    setAdultName('');
    // business
    setBizStep(0);
    setBizProfileId(null);
    setIdentity({ display_name: '', dba_name: '', business_activity_description: '' });
    setLegal({ entity_type: '', ein: '', formation_state: '', formation_date: '' });
    setTax({ tax_classification: '', fiscal_year_end_month: 12, accounting_method: 'cash', naics_code: '', has_employees: false });
    setOwners([{ owner_type: 'profile', household_profile_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
    setJurisdictions([]);
  };

  const handleClose = (didCreate = false) => {
    resetAll();
    onOpenChange(false);
    if (didCreate && onCreated) onCreated();
  };

  const handleOpenChange = (newOpen) => {
    if (!newOpen) {
      if (bizProfileId && bizStep < BIZ_STEPS.length - 1) {
        saveBiz();
        return;
      }
      handleClose(false);
    } else {
      onOpenChange(true);
    }
  };

  // ── Derived title ────────────────────────────────────────────────────────
  const sheetTitle = !profileType ? 'Add Profile'
    : profileType === 'child' ? 'Add Child Profile'
    : profileType === 'adult' ? (
        adultStep === 'relationship' ? 'Add Family Member'
        : relationship?.label ? `Add ${relationship.label}` : 'Add Family Member'
      )
    : 'New Business Profile';

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        className="sm:max-w-[560px] overflow-y-auto flex flex-col"
        onOpenAutoFocus={e => e.preventDefault()}
        onCloseAutoFocus={e => e.preventDefault()}
      >
        <SheetHeader className="shrink-0">
          <SheetTitle>{sheetTitle}</SheetTitle>
          <SheetDescription className="sr-only">Add a new profile</SheetDescription>
        </SheetHeader>

        {/* ── Step 0: type picker ─────────────────────────────────────────── */}
        {!profileType && (
          <div className="mt-6 space-y-3">
            <p className="text-sm text-slate-500">What kind of profile are you adding?</p>
            <div className="space-y-2">
              {PROFILE_TYPES.map(({ key, icon: Icon, color, title, desc }) => (
                <button
                  key={key}
                  onClick={() => setProfileType(key)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-${color}-400 hover:bg-${color}-50/50 transition-all text-left group`}
                >
                  <div className={`w-11 h-11 rounded-full bg-${color}-100 flex items-center justify-center shrink-0 group-hover:bg-${color}-200 transition-colors`}>
                    <Icon className={`w-5 h-5 text-${color}-600`} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 ml-auto shrink-0" />
                </button>
              ))}
            </div>
            <div className="pt-2">
              <Button variant="outline" className="w-full" onClick={() => handleClose(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {/* ── Child profile form ──────────────────────────────────────────── */}
        {profileType === 'child' && (
          <form onSubmit={handleSubmitChild} className="mt-6 space-y-5 flex-1">
            {/* Avatar */}
            <div className="flex justify-center">
              <div className="relative">
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center text-white text-xl font-semibold"
                  style={{ backgroundColor: childForm.avatar?.color || '#52A5CE' }}
                >
                  {childForm.avatar?.imageUrl
                    ? <img src={childForm.avatar.imageUrl} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                    : childInitials()
                  }
                </div>
                <Popover open={avatarPopoverOpen} onOpenChange={setAvatarPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button type="button" className="absolute bottom-0 right-0 w-7 h-7 bg-slate-800 hover:bg-slate-700 text-white rounded-full flex items-center justify-center shadow-md transition-colors">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-4" align="start">
                    <Tabs value={avatarTab} onValueChange={setAvatarTab}>
                      <TabsList className="w-full grid grid-cols-2">
                        <TabsTrigger value="color">Color</TabsTrigger>
                        <TabsTrigger value="image">Image</TabsTrigger>
                      </TabsList>
                      <TabsContent value="color" className="mt-4">
                        <div className="grid grid-cols-6 gap-2">
                          {CUSTOM_COLORS.map(c => (
                            <button key={c} type="button"
                              onClick={() => setChildForm(p => ({ ...p, avatar: { ...p.avatar, color: c } }))}
                              className={`w-10 h-10 rounded-full border-2 transition-all ${childForm.avatar?.color === c ? 'border-slate-800 scale-110' : 'border-slate-300 hover:scale-105'}`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </TabsContent>
                      <TabsContent value="image" className="mt-4 space-y-3">
                        {childForm.avatar?.imageUrl && (
                          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                            <img src={childForm.avatar.imageUrl} alt="" className="w-12 h-12 rounded-full object-cover" />
                            <Button type="button" variant="outline" size="sm" onClick={() => setChildForm(p => ({ ...p, avatar: { ...p.avatar, imageUrl: null } }))}>Remove</Button>
                          </div>
                        )}
                        <label htmlFor="child-avatar-upload">
                          <input id="child-avatar-upload" type="file" accept="image/*" onChange={handleImageUpload} className="hidden" disabled={uploading} />
                          <Button type="button" variant="outline" className="w-full" onClick={() => document.getElementById('child-avatar-upload')?.click()} disabled={uploading}>
                            {uploading ? 'Uploading...' : 'Upload Image'}
                          </Button>
                        </label>
                      </TabsContent>
                    </Tabs>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="child-first">First Name <span className="text-red-500">*</span></Label>
                <Input id="child-first" value={childForm.first_name} onChange={e => setChildForm(p => ({ ...p, first_name: e.target.value }))} placeholder="First name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="child-last">Last Name <span className="text-red-500">*</span></Label>
                <Input id="child-last" value={childForm.last_name} onChange={e => setChildForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Last name" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="child-display">Display Name</Label>
              <Input id="child-display" value={childForm.display_name} onChange={e => setChildForm(p => ({ ...p, display_name: e.target.value }))} placeholder={`${childForm.first_name} ${childForm.last_name}`.trim() || 'Optional display name'} />
              <p className="text-xs text-slate-500">Leave blank to use first and last name</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="child-dob">Date of Birth</Label>
                <Input id="child-dob" type="date" value={childForm.date_of_birth} onChange={e => setChildForm(p => ({ ...p, date_of_birth: e.target.value }))} />
                {childAge !== null && <p className="text-xs text-slate-500">Age: {childAge}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Sex</Label>
                <Select value={childForm.sex} onValueChange={v => setChildForm(p => ({ ...p, sex: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />
            <div>
              <h3 className="text-sm font-semibold text-slate-700">Login Credentials</h3>
              <p className="text-xs text-slate-500 mt-1">Set a username and PIN for direct login</p>
            </div>

            <div className="space-y-4 p-4 bg-slate-50 rounded-lg">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="child-username">Username <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Input
                      id="child-username"
                      value={childForm.username}
                      onChange={e => setChildForm(p => ({ ...p, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                      placeholder="username" className="font-mono" maxLength={20}
                    />
                    {childForm.username.length >= 3 && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {checkingUsername ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                          : usernameAvailable ? <Check className="w-4 h-4 text-green-600" />
                          : <X className="w-4 h-4 text-red-600" />}
                      </div>
                    )}
                  </div>
                  {childForm.username.length >= 3 && usernameAvailable === false && <p className="text-xs text-red-600">Username taken</p>}
                  {childForm.username.length >= 3 && usernameAvailable === true && <p className="text-xs text-green-600">Available</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="child-pin">PIN (4 digits) <span className="text-red-500">*</span></Label>
                  <Input
                    id="child-pin" type="text" inputMode="numeric"
                    value={childForm.pin}
                    onChange={e => setChildForm(p => ({ ...p, pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    placeholder="1234" maxLength={4} className="text-center text-lg tracking-widest font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="child-email">Email (Optional)</Label>
                <Input id="child-email" type="email" value={childForm.email} onChange={e => setChildForm(p => ({ ...p, email: e.target.value }))} placeholder="child@example.com" />
                <p className="text-xs text-slate-500">Can be used as an alternative login</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="child-notes">Notes</Label>
              <Textarea id="child-notes" value={childForm.notes} onChange={e => setChildForm(p => ({ ...p, notes: e.target.value }))} rows={2} placeholder="Optional notes..." />
            </div>

            <div className="pt-2 flex gap-3 border-t border-slate-200">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setProfileType(null)} disabled={saving}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800" disabled={saving}>
                {saving ? 'Creating...' : 'Create Profile'}
              </Button>
            </div>
          </form>
        )}

        {/* ── Adult family member flow ────────────────────────────────────── */}
        {profileType === 'adult' && (
          <div className="mt-6 flex-1 space-y-5">

            {/* Step: choose relationship */}
            {adultStep === 'relationship' && (
              <div className="space-y-3">
                <p className="text-sm text-slate-500">What is your relationship to this person?</p>
                <div className="space-y-2">
                  {RELATIONSHIP_OPTIONS.map(rel => (
                    <button key={rel.value} onClick={() => handleSelectRelationship(rel)}
                      className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 transition-all text-left"
                    >
                      <div className="flex-1">
                        <p className="font-semibold text-sm text-slate-900">{rel.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{rel.desc}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
                <Button variant="outline" className="w-full" onClick={() => setProfileType(null)}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </Button>
              </div>
            )}

            {/* Step: look up / enter email */}
            {adultStep === 'lookup' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 p-3 bg-teal-50 rounded-lg border border-teal-200">
                  <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                  <p className="text-sm text-teal-800 font-medium">{relationship?.label}</p>
                </div>

                <p className="text-sm text-slate-600">
                  Enter their email address. If they already have an account we'll connect you. If not, we'll send them an invitation.
                </p>

                <form onSubmit={handleSearchAdult} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="adult-name">Their Name (Optional)</Label>
                    <Input id="adult-name" value={adultName} onChange={e => setAdultName(e.target.value)} placeholder="Full name" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="adult-email">Email Address <span className="text-red-500">*</span></Label>
                    <div className="flex gap-2">
                      <Input
                        id="adult-email" type="email"
                        value={adultEmail}
                        onChange={e => { setAdultEmail(e.target.value); setAdultSearchResult(null); }}
                        placeholder="their@email.com"
                        disabled={adultSearching || saving}
                      />
                      <Button type="submit" variant="outline" disabled={adultSearching || !adultEmail.trim() || saving}>
                        {adultSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                      </Button>
                    </div>
                  </div>
                </form>

                {adultSearchResult === 'not_found' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    No account found. We'll send them an invitation.
                  </div>
                )}

                {adultSearchResult && adultSearchResult !== 'not_found' && (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-500 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                      {(adultSearchResult.display_name || adultSearchResult.email).slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-slate-900">{adultSearchResult.display_name || adultSearchResult.email}</p>
                      <p className="text-xs text-slate-500">{adultSearchResult.email}</p>
                    </div>
                    <Check className="w-5 h-5 text-green-600 shrink-0" />
                  </div>
                )}

                <Separator />

                {/* Permissions section */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700">Access Permissions</h3>
                  <div className="space-y-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Eye className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">I can see their finances</p>
                          <p className="text-xs text-slate-500">You can view their transactions, budgets, and accounts</p>
                        </div>
                      </div>
                      <Switch checked={iCanViewTheirData} onCheckedChange={setICanViewTheirData} />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <EyeOff className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">They can see my finances</p>
                          <p className="text-xs text-slate-500">They can view your transactions, budgets, and accounts</p>
                        </div>
                      </div>
                      <Switch checked={theyCanViewMyData} onCheckedChange={setTheyCanViewMyData} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-400">These permissions can be changed any time from Household Settings.</p>
                </div>

                <div className="flex gap-3 pt-2 border-t border-slate-200">
                  <Button variant="outline" onClick={() => setAdultStep('relationship')} disabled={saving}>
                    <ChevronLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                  {adultSearchResult && adultSearchResult !== 'not_found' ? (
                    <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={handleLinkExistingAdult} disabled={saving}>
                      {saving ? 'Adding...' : `Add ${adultSearchResult.display_name || 'Member'}`}
                    </Button>
                  ) : adultSearchResult === 'not_found' ? (
                    <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={handleSendAdultInvite} disabled={saving || !adultEmail.trim()}>
                      {saving ? 'Sending...' : 'Send Invitation'}
                    </Button>
                  ) : (
                    <Button className="flex-1" disabled>Search first</Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Business wizard ─────────────────────────────────────────────── */}
        {profileType === 'business' && (
          <div className="mt-6 flex-1 flex flex-col">
            <BizStepIndicator current={bizStep} />

            {bizStep === 0 && (
              <div className="space-y-4 flex-1">
                <div>
                  <Label htmlFor="biz-name">Legal Business Name <span className="text-red-500">*</span></Label>
                  <Input id="biz-name" value={identity.display_name} onChange={e => setIdentity(p => ({ ...p, display_name: e.target.value }))} placeholder="e.g., Smith Holding Company LLC" autoFocus />
                </div>
                <div>
                  <Label htmlFor="biz-dba">DBA / Trade Name</Label>
                  <Input id="biz-dba" value={identity.dba_name} onChange={e => setIdentity(p => ({ ...p, dba_name: e.target.value }))} placeholder="Doing Business As (if different)" />
                </div>
                <div>
                  <Label htmlFor="biz-desc">What does this business do?</Label>
                  <Textarea id="biz-desc" value={identity.business_activity_description} onChange={e => setIdentity(p => ({ ...p, business_activity_description: e.target.value }))} rows={3} placeholder="Brief description..." />
                </div>
              </div>
            )}

            {bizStep === 1 && (
              <div className="space-y-4 flex-1">
                <div>
                  <Label className="mb-2 block">Entity Type</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {ENTITY_TYPES.map(et => (
                      <button key={et.value} type="button" onClick={() => setLegal(p => ({ ...p, entity_type: et.value }))}
                        className={`p-3 rounded-lg border-2 text-left transition-all ${legal.entity_type === et.value ? 'border-orange-400 bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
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
                    <Input id="biz-ein" value={legal.ein} onChange={e => setLegal(p => ({ ...p, ein: e.target.value.replace(/[^\d-]/g, '') }))} placeholder="XX-XXXXXXX" maxLength={10} />
                  </div>
                  <div>
                    <Label htmlFor="biz-fdate">Formation Date</Label>
                    <Input id="biz-fdate" type="date" value={legal.formation_date} onChange={e => setLegal(p => ({ ...p, formation_date: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <Label>Formation State</Label>
                  <Select value={legal.formation_state} onValueChange={v => setLegal(p => ({ ...p, formation_state: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select state..." /></SelectTrigger>
                    <SelectContent>{US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {bizStep === 2 && (
              <div className="space-y-4 flex-1">
                <div>
                  <Label className="mb-2 block">Tax Classification</Label>
                  <div className="space-y-2">
                    {TAX_CLASSIFICATIONS.map(tc => (
                      <button key={tc.value} type="button" onClick={() => setTax(p => ({ ...p, tax_classification: tc.value }))}
                        className={`w-full p-3 rounded-lg border-2 text-left transition-all ${tax.tax_classification === tc.value ? 'border-orange-400 bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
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
                    <Select value={String(tax.fiscal_year_end_month)} onValueChange={v => setTax(p => ({ ...p, fiscal_year_end_month: parseInt(v) }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                          <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Industry / NAICS</Label>
                  <Select value={tax.naics_code} onValueChange={v => setTax(p => ({ ...p, naics_code: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select industry..." /></SelectTrigger>
                    <SelectContent>{NAICS_COMMON.map(n => <SelectItem key={n.code} value={n.code}>{n.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-slate-900">Has Employees</div>
                    <div className="text-xs text-slate-500">Payroll taxes & W-2s required</div>
                  </div>
                  <Switch checked={tax.has_employees} onCheckedChange={v => setTax(p => ({ ...p, has_employees: v }))} />
                </div>
              </div>
            )}

            {bizStep === 3 && (
              <div className="space-y-4 flex-1">
                <p className="text-sm text-slate-600">Who owns this business? Total must equal 100%.</p>
                <div className="space-y-2">
                  {owners.map((o, i) => (
                    <OwnerRow key={i} owner={o} index={i} profiles={allProfiles}
                      onUpdate={(idx, field, val) => setOwners(prev => prev.map((x, j) => j === idx ? { ...x, [field]: val } : x))}
                      onRemove={idx => setOwners(prev => prev.filter((_, j) => j !== idx))}
                    />
                  ))}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setOwners(p => [...p, { owner_type: 'profile', household_profile_id: '', ownership_percentage: 0, owner_display_name: '', owner_business_profile_id: '' }])} className="gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add Owner
                </Button>
                <div className={`text-sm font-semibold ${Math.abs(totalPct - 100) < 0.01 ? 'text-emerald-600' : 'text-red-500'}`}>
                  Total: {totalPct.toFixed(2)}%
                  {Math.abs(totalPct - 100) < 0.01 && <Check className="w-3.5 h-3.5 inline ml-1" />}
                </div>
              </div>
            )}

            {bizStep === 4 && (
              <div className="space-y-4 flex-1">
                <p className="text-sm text-slate-600">
                  Select all states where this business is registered or has a filing obligation.
                  {legal.formation_state && ` Formation state (${legal.formation_state}) is pre-selected.`}
                </p>
                <div className="grid grid-cols-6 gap-1.5">
                  {US_STATES.map(s => {
                    const selected = jurisdictions.some(j => j.state === s);
                    const isFormation = s === legal.formation_state;
                    return (
                      <button key={s} type="button"
                        onClick={() => setJurisdictions(prev => {
                          const exists = prev.find(j => j.state === s);
                          if (exists) return prev.filter(j => j.state !== s);
                          return [...prev, { state: s, is_formation_state: isFormation, files_state_return: true, has_ptet_election: false, franchise_tax_applicable: ['TX','CA','DE'].includes(s), gross_receipts_tax: ['TX','OH','NV'].includes(s), nexus_type: 'physical_presence', foreign_qualification: s !== legal.formation_state }];
                        })}
                        className={`py-1.5 px-1 rounded text-xs font-medium border transition-all ${selected ? isFormation ? 'bg-orange-500 text-white border-orange-500' : 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="shrink-0 pt-4 border-t border-slate-200 flex items-center justify-between mt-6">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => bizStep === 0 ? setProfileType(null) : setBizStep(s => s - 1)} disabled={saving}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                {bizStep > 0 && (
                  <Button variant="ghost" size="sm" onClick={saveBiz} disabled={saving} className="text-slate-500">
                    Save & Finish
                  </Button>
                )}
              </div>
              <Button size="sm" onClick={bizStep === BIZ_STEPS.length - 1 ? saveBiz : handleBizNext}
                disabled={saving || (bizStep === 0 && !identity.display_name.trim())}
                className="bg-slate-900 hover:bg-slate-800"
              >
                {saving ? 'Saving...' : bizStep === BIZ_STEPS.length - 1 ? 'Finish' : (<>Next <ChevronRight className="w-4 h-4 ml-1" /></>)}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

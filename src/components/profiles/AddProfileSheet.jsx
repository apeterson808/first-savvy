import { useState, useEffect, useRef, useCallback } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
import { useProfile } from '@/contexts/ProfileContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { toast } from 'sonner';
import {
  Users, Baby, UserCheck, Briefcase, ChevronLeft, ChevronRight,
  Check, Loader2, Pencil, X, Plus, Trash2, Eye, EyeOff, Send, User, Wallet, Shield, Building2,
  Info, Lock, ChevronsUpDown,
} from 'lucide-react';
import { differenceInYears } from 'date-fns';
import { US_STATES, isCommunityPropertyState } from '@/utils/communityPropertyRules';

// ── Constants ──────────────────────────────────────────────────────────────

function formatPhoneNumber(value) {
  if (!value) return '';
  const digits = value.replace(/[^\d]/g, '');
  if (digits.length < 4) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
}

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
  { value: 'disregarded_entity', label: 'Disregarded Entity (Schedule C)', desc: 'Single-member LLC taxed on your personal return. No separate entity-level tax.' },
  { value: 'partnership', label: 'Partnership (Form 1065)', desc: 'Multi-member LLC — profits/losses flow through to each member via K-1.' },
  { value: 's_corp', label: 'S Corporation Election (Form 1120-S)', desc: 'Pass-through with required owner salary. Can reduce self-employment tax.' },
  { value: 'c_corp', label: 'C Corporation (Form 1120)', desc: 'Entity-level tax with potential double taxation on dividends.' },
];

function getTaxOptionsForEntity(entityType) {
  switch (entityType) {
    case 'llc':
      return {
        options: TAX_CLASSIFICATIONS,
        note: 'LLCs are flexible — the IRS lets you choose how to be taxed. Single-member defaults to Disregarded Entity; multi-member defaults to Partnership. You can elect S-Corp status by filing Form 2553.',
        locked: false,
      };
    case 's_corporation':
      return {
        options: [{ value: 's_corp', label: 'S Corporation (Form 1120-S)', desc: 'Pass-through taxation with required owner salary. Profits above salary avoid self-employment tax.' }],
        note: 'S Corporations have a fixed tax classification — there is no election to make.',
        locked: true,
        default: 's_corp',
      };
    case 'c_corporation':
      return {
        options: [{ value: 'c_corp', label: 'C Corporation (Form 1120)', desc: 'Taxed at the corporate rate. Dividends paid to shareholders are taxed again on personal returns.' }],
        note: 'C Corporations are taxed at the entity level by default.',
        locked: true,
        default: 'c_corp',
      };
    case 'partnership':
      return {
        options: [
          { value: 'partnership', label: 'Partnership (Form 1065)', desc: 'Profits and losses pass through to partners via K-1. Partners pay self-employment tax on their share.' },
          { value: 's_corp', label: 'S Corporation Election', desc: 'Rare — only certain partnerships that restructure qualify. Requires IRS approval.' },
        ],
        note: 'Most partnerships are taxed as partnerships. An S-Corp election is uncommon and requires restructuring.',
        locked: false,
        default: 'partnership',
      };
    case 'sole_proprietorship':
      return {
        options: [{ value: 'disregarded_entity', label: 'Disregarded Entity (Schedule C)', desc: 'All business income and expenses reported on your personal tax return. You pay self-employment tax on net profit.' }],
        note: 'Sole proprietorships are always taxed as disregarded entities.',
        locked: true,
        default: 'disregarded_entity',
      };
    case 'nonprofit':
      return {
        options: [{ value: 'exempt', label: 'Tax-Exempt (501(c))', desc: 'Exempt from federal income tax. Must file Form 990 annually. Unrelated business income may still be taxed.' }],
        note: 'Nonprofits with 501(c) status are exempt from federal income tax but must maintain their exempt purpose.',
        locked: true,
        default: 'exempt',
      };
    case 'trust':
      return {
        options: [
          { value: 'grantor_trust', label: 'Grantor Trust', desc: 'Income taxed to the grantor personally. Common for revocable living trusts.' },
          { value: 'non_grantor_trust', label: 'Non-Grantor Trust (Form 1041)', desc: 'Trust files its own return and pays tax at compressed trust tax rates.' },
        ],
        note: 'Revocable trusts are typically grantor trusts. Irrevocable trusts may be grantor or non-grantor depending on retained powers.',
        locked: false,
      };
    default:
      return { options: TAX_CLASSIFICATIONS, note: null, locked: false };
  }
}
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
const BIZ_STEPS = ['Identity', 'Entity Type', 'Tax Filing', 'Ownership'];

const FILING_STATUSES = [
  { value: 'married_filing_jointly', label: 'Married Filing Jointly', desc: 'You and your spouse file one return together' },
  { value: 'married_filing_separately', label: 'Married Filing Separately', desc: 'You and your spouse each file your own return' },
  { value: 'head_of_household', label: 'Head of Household', desc: 'You pay more than half the cost of keeping up a home' },
  { value: 'qualifying_surviving_spouse', label: 'Qualifying Surviving Spouse', desc: 'Your spouse passed away and you have a dependent child' },
];

const PROFILE_TYPES = [
  {
    key: 'personal',
    icon: User,
    bgColor: 'bg-slate-100',
    iconColor: 'text-slate-700',
    borderHover: 'hover:border-slate-400 hover:bg-slate-50/40',
    title: 'Personal Profile',
    desc: 'Your own financial profile with accounts, budgets, and transactions',
  },
  {
    key: 'child',
    icon: Baby,
    bgColor: 'bg-blue-100',
    iconColor: 'text-blue-600',
    borderHover: 'hover:border-blue-300 hover:bg-blue-50/40',
    title: 'Child Profile',
    desc: 'Create a managed profile with login credentials for a child you oversee',
  },
  {
    key: 'adult',
    icon: UserCheck,
    bgColor: 'bg-teal-100',
    iconColor: 'text-teal-600',
    borderHover: 'hover:border-teal-300 hover:bg-teal-50/40',
    title: 'Adult Family Member',
    desc: 'Spouse, parent, sibling, or anyone you share finances with or help manage',
  },
];

// ── Step indicator ─────────────────────────────────────────────────────────

function BizStepIndicator({ current }) {
  return (
    <div className="flex items-center gap-1 mb-5 overflow-x-auto pb-0.5">
      {BIZ_STEPS.map((label, i) => (
        <div key={i} className="flex items-center gap-1 shrink-0">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
            i < current ? 'bg-emerald-500 text-white' :
            i === current ? 'bg-slate-900 text-white' :
            'bg-slate-200 text-slate-400'
          }`}>
            {i < current ? <Check className="w-3 h-3" /> : i + 1}
          </div>
          {i < BIZ_STEPS.length - 1 && (
            <div className={`h-px w-4 shrink-0 ${i < current ? 'bg-emerald-400' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
      <span className="ml-2 text-xs text-slate-500 font-medium shrink-0">{BIZ_STEPS[current]}</span>
    </div>
  );
}

// ── Owner row ──────────────────────────────────────────────────────────────

function OwnerRow({ owner, index, profiles, onUpdate, onRemove }) {
  return (
    <div className="flex gap-2 items-start p-3 bg-slate-50 rounded-lg border border-slate-200">
      <div className="flex-1 space-y-2">
        <Select value={owner.owner_type} onValueChange={v => onUpdate(index, 'owner_type', v)}>
          <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="profile">Household Member</SelectItem>
            <SelectItem value="business">Another Business</SelectItem>
            <SelectItem value="outside_contact">Outside Party</SelectItem>
          </SelectContent>
        </Select>
        {owner.owner_type === 'profile' && (
          <Select
            value={owner.owner_user_id ? `user:${owner.owner_user_id}` : ''}
            onValueChange={v => {
              const person = profiles.find(p => p.id === v);
              if (person) {
                onUpdate(index, 'household_profile_id', person.household_profile_id || '');
                onUpdate(index, 'owner_user_id', person.user_id || '');
              }
            }}
          >
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select person..." /></SelectTrigger>
            <SelectContent>
              {profiles.filter(p => p.profile_type === 'person').map(p =>
                <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
              )}
            </SelectContent>
          </Select>
        )}
        {owner.owner_type === 'business' && (
          <Select value={owner.owner_business_profile_id || ''} onValueChange={v => onUpdate(index, 'owner_business_profile_id', v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select business..." /></SelectTrigger>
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
            className="h-9 text-sm"
          />
        )}
      </div>
      <div className="w-20 shrink-0">
        <div className="relative">
          <Input
            type="number" min="0" max="100" step="0.01"
            value={owner.ownership_percentage || ''}
            onChange={e => onUpdate(index, 'ownership_percentage', parseFloat(e.target.value) || 0)}
            className="h-9 text-sm pr-6"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
        </div>
      </div>
      <Button type="button" variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0 text-slate-400 hover:text-red-500" onClick={() => onRemove(index)}>
        <Trash2 className="w-4 h-4" />
      </Button>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function AddProfileSheet({ open, onOpenChange, onCreated, editBizProfileId = null, editBizName = '', initialRelationship = null }) {
  const { activeProfile } = useProfile();
  const isMobile = useIsMobile();
  const [profileType, setProfileType] = useState(null);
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

  // When opened with initialRelationship, jump straight into the adult flow
  useEffect(() => {
    if (open && initialRelationship) {
      const rel = RELATIONSHIP_OPTIONS.find(r => r.value === initialRelationship);
      if (rel) {
        setProfileType('adult');
        setRelationship(rel);
        if (rel.value === 'spouse_partner') {
          setSharedFinances(true);
        } else {
          setICanViewTheirData(rel.defaultViewTheirs);
          setTheyCanViewMyData(rel.defaultViewMine);
        }
        setAdultStep('lookup');
      }
    }
  }, [open, initialRelationship]);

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
  const [adultStep, setAdultStep] = useState('relationship');
  const [relationship, setRelationship] = useState(null);
  const [sharedFinances, setSharedFinances] = useState(true);
  const [iCanViewTheirData, setICanViewTheirData] = useState(true);
  const [theyCanViewMyData, setTheyCanViewMyData] = useState(false);
  const [adultFirstName, setAdultFirstName] = useState('');
  const [adultLastName, setAdultLastName] = useState('');
  const [adultDisplayName, setAdultDisplayName] = useState('');
  const [adultDisplayNameTouched, setAdultDisplayNameTouched] = useState(false);
  const [adultEmail, setAdultEmail] = useState('');
  const [adultPhone, setAdultPhone] = useState('');
  const [adultSearchResult, setAdultSearchResult] = useState(null);
  const [adultSearching, setAdultSearching] = useState(false);
  const searchTimerRef = useRef(null);
  const lastSearchedRef = useRef('');
  const [marriageDate, setMarriageDate] = useState('');
  const [filingStatus, setFilingStatus] = useState('');
  const [spouseStateOfResidence, setSpouseStateOfResidence] = useState('');
  const [childPermissions, setChildPermissions] = useState({}); // childId -> bool (default true)
  const [businessPermissions, setBusinessPermissions] = useState({}); // bizId -> { visible, can_manage }
  const [spousePermLoaded, setSpousePermLoaded] = useState(false);
  const [spousePermChildren, setSpousePermChildren] = useState([]);
  const [spousePermBusinesses, setSpousePermBusinesses] = useState([]);

  const childLookup = Object.fromEntries(spousePermChildren.map(c => [c.id, c]));
  const businessLookup = Object.fromEntries(spousePermBusinesses.map(b => [b.id, b]));

  const isSpouseFlow = relationship?.value === 'spouse_partner';

  // Load inviter's children + businesses for the spouse permission toggles.
  useEffect(() => {
    if (!isSpouseFlow || spousePermLoaded || !activeProfile?.id) return;
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const [childrenRes, businessesRes] = await Promise.all([
          supabase.from('child_profiles')
            .select('id, display_name, child_name, first_name, last_name')
            .eq('parent_profile_id', activeProfile.id)
            .eq('is_active', true)
            .order('created_at'),
          supabase.from('profile_memberships')
            .select('profile_id, profile:profiles(id, display_name)')
            .eq('user_id', user.id)
            .eq('profile.profile_type', 'business')
            .eq('profile.is_deleted', false)
            .order('display_name'),
        ]);
        const childMap = {};
        (childrenRes.data || []).forEach(c => { childMap[c.id] = true; });
        setChildPermissions(childMap);
        setSpousePermChildren(childrenRes.data || []);
        const bizMap = {};
        const bizProfiles = (businessesRes.data || []).map(m => m.profile).filter(Boolean);
        bizProfiles.forEach(b => { bizMap[b.id] = { visible: true, can_manage: false }; });
        setBusinessPermissions(bizMap);
        setSpousePermBusinesses(bizProfiles);
        setSpousePermLoaded(true);
      } catch {
        setSpousePermLoaded(true);
      }
    })();
  }, [isSpouseFlow, spousePermLoaded, activeProfile?.id]);
  const isCloseFamily = relationship?.value !== 'other';
  const taxStepValid = isSpouseFlow ? (!!marriageDate && !!filingStatus) : true;
  const phoneRequired = isCloseFamily;
  const phoneValid = !adultPhone.trim() || (adultPhone.trim().length >= 10);
  const emailValid = !adultEmail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adultEmail.trim());

  const computedDisplayName = `${adultFirstName.trim()} ${adultLastName.trim()}`.trim();
  const effectiveDisplayName = adultDisplayNameTouched ? adultDisplayName.trim() : computedDisplayName;

  const hasLinkedMatch = adultSearchResult && adultSearchResult !== 'not_found' && !Array.isArray(adultSearchResult);

  const runAdultSearch = useCallback(async (email, phone) => {
    const emailQuery = email.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? email.trim().toLowerCase() : null;
    const phoneQuery = phone.trim() && phone.trim().length >= 10 ? phone.trim() : null;
    if (!emailQuery && !phoneQuery) {
      setAdultSearchResult(null);
      return;
    }
    setAdultSearching(true);
    setAdultSearchResult(null);
    try {
      const queries = [];
      if (emailQuery) queries.push(supabase.rpc('find_user_by_email', { p_email: emailQuery }));
      if (phoneQuery) queries.push(supabase.rpc('find_user_by_phone', { p_phone: phoneQuery }));
      const results = await Promise.all(queries);
      const all = [];
      for (const { data, error } of results) {
        if (error) throw error;
        if (data && data.length > 0) all.push(...data);
      }
      const unique = all.filter((u, i, arr) => arr.findIndex(x => x.user_id === u.user_id) === i);
      if (unique.length === 0) {
        setAdultSearchResult('not_found');
      } else {
        setAdultSearchResult(unique);
      }
    } catch (err) {
      toast.error('Search failed: ' + (err.message || 'Unknown error'));
    } finally {
      setAdultSearching(false);
    }
  }, []);

  useEffect(() => {
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, []);

  useEffect(() => {
    if (hasLinkedMatch) return;
    const emailQ = adultEmail.trim();
    const phoneQ = adultPhone.trim();
    if (!emailQ && !phoneQ) {
      setAdultSearchResult(null);
      lastSearchedRef.current = '';
      return;
    }
    if (!emailValid || !phoneValid) return;
    const searchKey = `${emailQ}|${phoneQ}`;
    if (searchKey === lastSearchedRef.current) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      lastSearchedRef.current = searchKey;
      runAdultSearch(emailQ, phoneQ);
    }, 500);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [adultEmail, adultPhone, emailValid, phoneValid, hasLinkedMatch, runAdultSearch]);

  const handleSelectMatch = (match) => {
    setAdultSearchResult(match);
    const nameSource = match.full_name || match.display_name || '';
    const parts = nameSource.split(' ').filter(Boolean);
    setAdultFirstName(parts[0] || '');
    setAdultLastName(parts.slice(1).join(' ') || '');
    setAdultDisplayName(match.display_name || nameSource || '');
    setAdultDisplayNameTouched(true);
    if (match.email) setAdultEmail(match.email);
    if (match.phone) setAdultPhone(formatPhoneNumber(match.phone));
  };

  const handleSelectRelationship = (rel) => {
    setRelationship(rel);
    if (rel.value === 'spouse_partner') {
      setSharedFinances(true);
    } else {
      setICanViewTheirData(rel.defaultViewTheirs);
      setTheyCanViewMyData(rel.defaultViewMine);
    }
    setAdultStep('lookup');
  };

  const handleAdultNextFromLookup = async () => {
    if (isSpouseFlow) {
      // Pre-populate tax fields from existing settings (only fills blank fields)
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const [mySettingsRes, spouseSettingsRes] = await Promise.all([
          supabase.from('user_settings').select('marriage_date,filing_status,state_of_residence').eq('id', user.id).maybeSingle(),
          hasLinkedMatch
            ? supabase.rpc('get_prospective_spouse_tax_details', { p_user_id: adultSearchResult.user_id })
            : Promise.resolve({ data: null }),
        ]);

        const my = mySettingsRes.data || {};
        const spouse = spouseSettingsRes.data?.[0] || {};

        const resolvedDate = my.marriage_date || spouse.marriage_date || '';
        const resolvedStatus = my.filing_status || spouse.filing_status || '';
        const spouseState = spouse.state_of_residence || '';
        // If spouse's state matches mine (or is blank), leave blank so dropdown shows "Same as mine"
        const resolvedState = (spouseState && spouseState !== my.state_of_residence) ? spouseState : '';

        if (!marriageDate && resolvedDate) setMarriageDate(resolvedDate);
        if (!filingStatus && resolvedStatus) setFilingStatus(resolvedStatus);
        if (!spouseStateOfResidence && resolvedState) setSpouseStateOfResidence(resolvedState);
      } catch {
        // Non-fatal — form just stays blank for manual entry
      }
      setAdultStep('tax');
    } else {
      setAdultStep('permissions');
    }
  };



  const handleSendAdultInvite = async () => {
    if (!adultEmail.trim() && !adultPhone.trim()) return;
    if (!adultFirstName.trim()) {
      toast.error('Please enter a first name');
      return;
    }
    try {
      setSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const contactName = effectiveDisplayName || adultEmail.trim() || adultPhone.trim();
      const { data: contact, error: contactError } = await supabase
        .from('contacts')
        .insert({
          profile_id: activeProfile?.id,
          name: contactName,
          email: adultEmail.trim().toLowerCase() || null,
          phone: adultPhone.trim() || null,
          type: 'person',
          family_role: relationship?.value || 'other',
          merge_status: 'invite_sent',
        })
        .select().single();
      if (contactError) throw contactError;

      await supabase.from('contact_invitations').insert({
        contact_id: contact.id,
        invited_by_user_id: user.id,
        invited_email: adultEmail.trim().toLowerCase() || null,
        invited_phone: adultPhone.trim() || null,
        status: 'pending',
        intended_relationship_type: relationship?.value || 'other',
        intended_can_view_my_data: isSpouseFlow ? sharedFinances : theyCanViewMyData,
        intended_i_can_view_their_data: isSpouseFlow ? sharedFinances : iCanViewTheirData,
        marriage_date: isSpouseFlow ? (marriageDate || null) : null,
        filing_status: isSpouseFlow ? (filingStatus || null) : null,
        spouse_state_of_residence: isSpouseFlow ? (spouseStateOfResidence || null) : null,
      });

      if (isSpouseFlow && marriageDate) {
        await supabase.from('user_settings')
          .update({ marriage_date: marriageDate })
          .eq('id', user.id)
          .is('marriage_date', null);
      }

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

      const { data: contact, error: contactError } = await supabase.from('contacts').insert({
        profile_id: activeProfile?.id,
        name: effectiveDisplayName || adultSearchResult.display_name || adultSearchResult.email,
        email: adultSearchResult.email || null,
        phone: adultPhone.trim() || adultSearchResult.phone || null,
        type: 'person',
        family_role: relationship?.value || 'other',
        connection_status: 'invited',
        merge_status: 'manual',
      }).select().single();
      if (contactError) throw contactError;

      const canViewHousehold = isSpouseFlow ? sharedFinances : theyCanViewMyData;
      const inviterCanViewInvitee = isSpouseFlow ? sharedFinances : iCanViewTheirData;

      const permissionsPayload = isSpouseFlow ? {
        children: childPermissions,
        businesses: businessPermissions,
      } : null;

      const { error: inviteError } = await supabase.from('household_invitations').insert({
        inviter_profile_id: activeProfile?.id,
        inviter_user_id: user.id,
        invitee_user_id: adultSearchResult.user_id,
        contact_id: contact?.id || null,
        relationship_type: relationship?.value || 'other',
        can_view_household_data: canViewHousehold,
        inviter_can_view_invitee_data: inviterCanViewInvitee,
        permissions_payload: permissionsPayload,
        status: 'pending',
        marriage_date: isSpouseFlow ? (marriageDate || null) : null,
        filing_status: isSpouseFlow ? (filingStatus || null) : null,
        spouse_state_of_residence: isSpouseFlow ? (spouseStateOfResidence || null) : null,
      });
      if (inviteError && !inviteError.message.includes('duplicate')) throw inviteError;

      if (isSpouseFlow && marriageDate) {
        await supabase.from('user_settings')
          .update({ marriage_date: marriageDate })
          .eq('id', user.id)
          .is('marriage_date', null);
      }

      toast.success(`Invitation sent to ${adultSearchResult.display_name || adultSearchResult.email}. They will appear in your household once they accept.`);
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to link account');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWithoutInvite = async () => {
    if (!adultFirstName.trim()) {
      toast.error('Please enter a first name');
      return;
    }
    if (!adultEmail.trim() && !adultPhone.trim()) {
      toast.error('Please enter an email or phone number');
      return;
    }
    try {
      setSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const contactName = effectiveDisplayName || adultEmail.trim() || adultPhone.trim();
      const { data: contact, error: contactError } = await supabase
        .from('contacts')
        .insert({
          profile_id: activeProfile?.id,
          name: contactName,
          email: adultEmail.trim().toLowerCase() || null,
          phone: adultPhone.trim() || null,
          type: 'person',
          family_role: relationship?.value || 'other',
          merge_status: 'manual',
        })
        .select().single();
      if (contactError) throw contactError;

      if (isSpouseFlow) {
        await supabase.from('contact_invitations').insert({
          contact_id: contact.id,
          invited_by_user_id: user.id,
          invited_email: adultEmail.trim().toLowerCase() || null,
          invited_phone: adultPhone.trim() || null,
          status: 'pending',
          intended_relationship_type: 'spouse_partner',
          intended_can_view_my_data: sharedFinances,
          intended_i_can_view_their_data: sharedFinances,
          marriage_date: marriageDate || null,
          filing_status: filingStatus || null,
          spouse_state_of_residence: spouseStateOfResidence || null,
        });
      }

      if (isSpouseFlow && marriageDate) {
        await supabase.from('user_settings')
          .update({ marriage_date: marriageDate })
          .eq('id', user.id)
          .is('marriage_date', null);
      }

      toast.success(`${contactName} saved to your contacts`);
      handleClose(true);
    } catch (err) {
      toast.error(err.message || 'Failed to save contact');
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
  const [owners, setOwners] = useState([{ owner_type: 'profile', household_profile_id: '', owner_user_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
  const coOwnerProfileMapRef = useRef({});
  const [allProfiles, setAllProfiles] = useState([]);
  const [jurisdictions, setJurisdictions] = useState([]);

  // Resume editing an existing incomplete business profile
  useEffect(() => {
    if (open && editBizProfileId) {
      setProfileType('business');
      setBizProfileId(editBizProfileId);
      setIdentity(p => ({ ...p, display_name: editBizName || p.display_name }));
      setBizStep(1);
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (!user) return;
        (async () => {
          // Load profiles via profile_memberships so co-owners see household profiles
          const { data } = await supabase.from('profile_memberships')
            .select('profile_id, profile:profiles(id, display_name, profile_type, is_deleted)')
            .eq('user_id', user.id);
          const myProfileList = (data || []).map(m => m.profile).filter(Boolean).filter(p => !p.is_deleted);

          const householdProfile = myProfileList.find(p => p.profile_type === 'household' || p.profile_type === 'personal');
          const businessProfiles = myProfileList.filter(p => p.profile_type === 'business');

          let personEntries = [];
          if (householdProfile) {
            const { data: allMembersData } = await supabase
              .from('profile_memberships')
              .select('user_id, role, relationship_type')
              .eq('profile_id', householdProfile.id)
              .in('role', ['owner', 'co_owner', 'member']);
            const allUserIds = (allMembersData || []).map(m => m.user_id);
            const { data: allSettingsData } = await supabase
              .from('user_settings')
              .select('id, display_name, first_name, last_name')
              .in('id', allUserIds);
            personEntries = (allSettingsData || []).map(s => ({
              id: `user:${s.id}`,
              user_id: s.id,
              household_profile_id: householdProfile.id,
              display_name: s.display_name || `${s.first_name || ''} ${s.last_name || ''}`.trim() || 'Household Member',
              profile_type: 'person',
            }));
          }

          const profiles = [...businessProfiles, ...personEntries];
          setAllProfiles(profiles.filter(p => p.id !== editBizProfileId));
        })();
      });
    }
  }, [open, editBizProfileId, editBizName]);

  const totalPct = owners.reduce((sum, o) => sum + (parseFloat(o.ownership_percentage) || 0), 0);

  const handleBizNext = async () => {
    if (bizStep === 0) {
      if (!identity.display_name.trim()) { toast.error('Business name is required'); return; }
      setSaving(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        // Load the current user's profiles (businesses + personal/household)
        const { data: myProfiles, error: myProfilesError } = await supabase
          .from('profile_memberships').select('profile_id, profile:profiles(id, display_name, profile_type, is_deleted)')
          .eq('user_id', user.id);
        if (myProfilesError) throw myProfilesError;
        const myProfileList = (myProfiles || []).map(m => m.profile).filter(Boolean).filter(p => !p.is_deleted);

        // Separate business/personal profiles from the household profile.
        const householdProfile = myProfileList.find(p => p.profile_type === 'household' || p.profile_type === 'personal');
        const businessProfiles = myProfileList.filter(p => p.profile_type === 'business');

        // Build the dropdown list. For household members, each person gets a
        // unique entry keyed by their user_id so spouses are distinguishable.
        let personEntries = [];
        let coOwnerMemberships = null;
        let coOwnerSettings = null;
        if (householdProfile) {
          // Load ALL members of the household profile (including the current user).
          const { data: allMembersData } = await supabase
            .from('profile_memberships')
            .select('user_id, role, relationship_type')
            .eq('profile_id', householdProfile.id)
            .in('role', ['owner', 'co_owner', 'member']);
          coOwnerMemberships = (allMembersData || []).filter(m => m.user_id !== user.id);

          // Load user_settings for ALL household members (including current user).
          const allUserIds = (allMembersData || []).map(m => m.user_id);
          const { data: allSettingsData } = await supabase
            .from('user_settings')
            .select('id, display_name, first_name, last_name')
            .in('id', allUserIds);
          coOwnerSettings = (allSettingsData || []).filter(s => s.id !== user.id);

          // Create a person entry for each household member, keyed by user_id.
          personEntries = (allSettingsData || []).map(s => ({
            id: `user:${s.id}`,
            user_id: s.id,
            household_profile_id: householdProfile.id,
            display_name: s.display_name || `${s.first_name || ''} ${s.last_name || ''}`.trim() || 'Household Member',
            profile_type: 'person',
          }));

          // Build the profile map for the auto-split logic.
          const coOwnerProfileMap = {};
          (allSettingsData || []).forEach(s => {
            coOwnerProfileMap[s.id] = { id: householdProfile.id, display_name: s.display_name };
          });
          coOwnerProfileMapRef.current = coOwnerProfileMap;
        }

        // Combine: business profiles + person entries (no duplicate household profile).
        let profiles = [...businessProfiles, ...personEntries];

        setAllProfiles(profiles);

        // Check if user is in a community property state with a spouse.
        // If so, auto-populate 50/50 ownership split.
        const { data: mySettings } = await supabase
          .from('user_settings')
          .select('state_of_residence, marriage_date, filing_status')
          .eq('id', user.id)
          .maybeSingle();

        const myState = mySettings?.state_of_residence || '';
        const isCP = isCommunityPropertyState(myState);
        const hasMarriage = !!mySettings?.marriage_date;

        if (isCP && hasMarriage && householdProfile) {
          // Find the spouse co-owner
          const spouseMembership = (coOwnerMemberships || []).find(m => m.relationship_type === 'spouse_partner');
          if (spouseMembership) {
            const spouseSettingsEntry = (coOwnerSettings || []).find(s => s.id === spouseMembership.user_id);
            if (spouseSettingsEntry) {
              setOwners([
                { owner_type: 'profile', household_profile_id: householdProfile.id, owner_user_id: user.id, ownership_percentage: 50, owner_display_name: '', owner_business_profile_id: '' },
                { owner_type: 'profile', household_profile_id: householdProfile.id, owner_user_id: spouseMembership.user_id, ownership_percentage: 50, owner_display_name: '', owner_business_profile_id: '' },
              ]);
              setBizStep(1);
              return;
            }
          }
        }

        setOwners([{ owner_type: 'profile', household_profile_id: '', owner_user_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
        setBizStep(1);
      } catch (err) {
        toast.error(err.message || 'Failed to load profiles');
      } finally {
        setSaving(false);
      }
      return;
    }
    if (bizStep === 3 && owners.length > 0 && Math.abs(totalPct - 100) > 0.01) {
      toast.error(`Ownership must total 100%. Currently ${totalPct.toFixed(2)}%`);
      return;
    }
    if (bizStep < BIZ_STEPS.length - 1) {
      setBizStep(s => s + 1);
    }
  };

  const saveBiz = async () => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const newBizProfileId = crypto.randomUUID();
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({ id: newBizProfileId, user_id: user.id, profile_type: 'business', display_name: identity.display_name.trim(), is_deleted: false });
      if (profileError) throw profileError;
      const { error: membershipError } = await supabase.from('profile_memberships').insert({ profile_id: newBizProfileId, user_id: user.id, role: 'owner' });
      if (membershipError) throw membershipError;
      setBizProfileId(newBizProfileId);
      await businessEntitiesAPI.upsert(newBizProfileId, {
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
        await businessOwnershipsAPI.replaceAll(newBizProfileId, owners.map(o => ({
          owner_type: o.owner_type,
          household_profile_id: o.owner_type === 'profile' ? (o.household_profile_id || null) : null,
          owner_user_id: o.owner_type === 'profile' ? (o.owner_user_id || null) : null,
          owner_business_profile_id: o.owner_type === 'business' ? (o.owner_business_profile_id || null) : null,
          owner_contact_id: null,
          owner_display_name: o.owner_type === 'outside_contact' ? o.owner_display_name : null,
          ownership_percentage: parseFloat(o.ownership_percentage) || 0,
          receives_k1: ['s_corp', 'partnership'].includes(tax.tax_classification),
        })));
      }
      if (jurisdictions.length > 0) {
        await businessTaxJurisdictionsAPI.replaceAll(newBizProfileId, jurisdictions);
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
    setChildForm({ first_name: '', last_name: '', display_name: '', date_of_birth: '', sex: '', notes: '', username: '', email: '', pin: '', avatar: { color: '#52A5CE' } });
    setChildAge(null);
    setUsernameAvailable(null);
    setAvatarPopoverOpen(false);
    setAdultStep('relationship');
    setRelationship(null);
    setAdultFirstName('');
    setAdultLastName('');
    setAdultDisplayName('');
    setAdultDisplayNameTouched(false);
    setAdultEmail('');
    setAdultPhone('');
    setAdultSearchResult(null);
    lastSearchedRef.current = '';
    setBizStep(0);
    setBizProfileId(null);
    setIdentity({ display_name: '', dba_name: '', business_activity_description: '' });
    setLegal({ entity_type: '', ein: '', formation_state: '', formation_date: '' });
    setTax({ tax_classification: '', fiscal_year_end_month: 12, accounting_method: 'cash', naics_code: '', has_employees: false });
    setOwners([{ owner_type: 'profile', household_profile_id: '', owner_user_id: '', ownership_percentage: 100, owner_display_name: '', owner_business_profile_id: '' }]);
    setJurisdictions([]);
  };

  const handleClose = (didCreate = false) => {
    resetAll();
    onOpenChange(false);
    if (didCreate && onCreated) onCreated();
  };

  // Cancel: delete the partial business profile completely so nothing is left behind.
  const cancelBiz = async () => {
    handleClose(false);
  };

  const handleOpenChange = (newOpen) => {
    if (!newOpen) {
      // Closing mid-flow cancels and deletes the partial business profile.
      if (profileType === 'business' && bizStep < BIZ_STEPS.length - 1) {
        cancelBiz();
        return;
      }
      handleClose(false);
    } else {
      onOpenChange(true);
    }
  };

  // ── Entity type selection — auto-selects default tax classification ──────
  const handleEntityTypeSelect = (entityType) => {
    setLegal(p => ({ ...p, entity_type: entityType }));
    const taxConfig = getTaxOptionsForEntity(entityType);
    if (taxConfig.locked && taxConfig.default) {
      setTax(p => ({ ...p, tax_classification: taxConfig.default }));
    } else {
      setTax(p => ({ ...p, tax_classification: null }));
    }
  };

  // ── Back navigation helper ───────────────────────────────────────────────
  const handleBack = () => {
    if (profileType === 'adult' && adultStep === 'lookup') {
      setAdultStep('relationship');
    } else if (profileType === 'adult' && adultStep === 'tax') {
      setAdultStep('lookup');
    } else if (profileType === 'adult' && adultStep === 'permissions') {
      setAdultStep(isSpouseFlow ? 'tax' : 'lookup');
    } else if (profileType === 'business' && bizStep > 0) {
      setBizStep(s => s - 1);
    } else {
      setProfileType(null);
    }
  };

  // ── Personal profile state ───────────────────────────────────────────────
  const [personalName, setPersonalName] = useState('');

  const handleCreatePersonal = async () => {
    if (!personalName.trim()) {
      toast.error('Please enter a profile name');
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .insert({
          user_id: user.id,
          profile_type: 'personal',
          display_name: personalName.trim(),
          is_deleted: false,
        })
        .select()
        .single();
      if (profileError) throw profileError;

      const { error: membershipError } = await supabase
        .from('profile_memberships')
        .insert({ user_id: user.id, profile_id: profile.id, role: 'owner' });
      if (membershipError) throw membershipError;

      const { data: settings } = await supabase
        .from('user_settings')
        .select('display_name')
        .eq('id', user.id)
        .maybeSingle();
      const tabName = settings?.display_name || personalName.trim();

      await supabase
        .from('profile_tabs')
        .insert({
          owner_user_id: user.id,
          profile_id: profile.id,
          display_name: tabName,
          is_active: true,
        });

      const { error: coaError } = await supabase.rpc('seed_chart_of_accounts', { p_profile_id: profile.id });
      if (coaError) console.warn('Chart of accounts seed failed:', coaError);

      toast.success('Personal profile created');
      setPersonalName('');
      setProfileType(null);
      onCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create profile');
    } finally {
      setSaving(false);
    }
  };

  // ── Title ────────────────────────────────────────────────────────────────
  const sheetTitle = !profileType ? 'Add Profile'
    : profileType === 'personal' ? 'Personal Profile'
    : profileType === 'child' ? 'Child Profile'
    : profileType === 'adult' ? (
        adultStep === 'relationship' ? 'Add Family Member'
        : adultStep === 'tax' ? 'Marriage & Tax'
        : adultStep === 'permissions' ? (isSpouseFlow ? 'Financial Access' : 'Access Permissions')
        : relationship?.label ? relationship.label : 'Add Family Member'
      )
    : `Business — ${BIZ_STEPS[bizStep]}`;

  const showBack = !!profileType;

  // ── Layout: bottom sheet on mobile, right side on desktop ───────────────
  const sheetSide = isMobile ? 'bottom' : 'right';
  const contentClass = isMobile
    ? 'rounded-t-2xl max-h-[92dvh] flex flex-col p-0'
    : 'sm:max-w-[560px] flex flex-col p-0';

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side={sheetSide}
        className={contentClass}
        onOpenAutoFocus={e => e.preventDefault()}
        onCloseAutoFocus={e => e.preventDefault()}
      >
        {/* Drag handle — mobile only */}
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-300" />
          </div>
        )}

        {/* Sticky header */}
        <SheetHeader className="shrink-0 px-5 pt-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {showBack && (
              <button
                onClick={handleBack}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors shrink-0 -ml-1"
              >
                <ChevronLeft className="w-5 h-5 text-slate-600" />
              </button>
            )}
            <SheetTitle className="text-base font-semibold text-slate-900 leading-tight">
              {sheetTitle}
            </SheetTitle>
          </div>
          <SheetDescription className="sr-only">Add a new profile</SheetDescription>
        </SheetHeader>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">

          {/* ── Type picker ─────────────────────────────────────────────── */}
          {!profileType && (
            <div className="space-y-2">
              <p className="text-sm text-slate-500 mb-4">What kind of profile are you adding?</p>
              {PROFILE_TYPES.map(({ key, icon: Icon, bgColor, iconColor, borderHover, title, desc }) => (
                <button
                  key={key}
                  onClick={() => setProfileType(key)}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 ${borderHover} active:scale-[0.98] transition-all text-left`}
                >
                  <div className={`w-12 h-12 rounded-full ${bgColor} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-6 h-6 ${iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-900">{title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
                </button>
              ))}
              <div
                className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 bg-slate-50/60 cursor-not-allowed opacity-70 text-left"
              >
                <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                  <Briefcase className="w-6 h-6 text-orange-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-slate-500">Business Profile</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">LLC, S-Corp, sole proprietorship, or other business entity</p>
                </div>
                <span className="px-2 py-0.5 text-[10px] rounded-full bg-orange-100 text-orange-600 font-medium shrink-0">Coming Soon</span>
              </div>
            </div>
          )}

          {/* ── Personal profile form ──────────────────────────────────── */}
          {profileType === 'personal' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="personal-name">Profile Name</Label>
                <Input
                  id="personal-name"
                  value={personalName}
                  onChange={(e) => setPersonalName(e.target.value)}
                  placeholder="e.g. My Finances"
                  onKeyDown={(e) => { if (e.key === 'Enter' && !saving) handleCreatePersonal(); }}
                />
                <p className="text-xs text-slate-500">
                  This is your private financial profile. You can convert it to a household profile later by inviting a spouse or partner.
                </p>
              </div>
            </div>
          )}

          {/* ── Child profile form ──────────────────────────────────────── */}
          {profileType === 'child' && (
            <form id="child-form" onSubmit={handleSubmitChild} className="space-y-5">
              {/* Avatar */}
              <div className="flex justify-center pt-2">
                <div className="relative">
                  <div
                    className="w-24 h-24 rounded-full flex items-center justify-center text-white text-2xl font-semibold shadow-sm"
                    style={{ backgroundColor: childForm.avatar?.color || '#52A5CE' }}
                  >
                    {childForm.avatar?.imageUrl
                      ? <img src={childForm.avatar.imageUrl} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                      : childInitials()
                    }
                  </div>
                  <Popover open={avatarPopoverOpen} onOpenChange={setAvatarPopoverOpen}>
                    <PopoverTrigger asChild>
                      <button type="button" className="absolute bottom-0 right-0 w-8 h-8 bg-slate-800 hover:bg-slate-700 text-white rounded-full flex items-center justify-center shadow-md transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-4" align="center" side="bottom">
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="child-first">First Name <span className="text-red-500">*</span></Label>
                  <Input id="child-first" value={childForm.first_name} onChange={e => setChildForm(p => ({ ...p, first_name: e.target.value }))} placeholder="First name" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="child-last">Last Name <span className="text-red-500">*</span></Label>
                  <Input id="child-last" value={childForm.last_name} onChange={e => setChildForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Last name" className="h-11" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="child-display">Display Name</Label>
                <Input id="child-display" value={childForm.display_name} onChange={e => setChildForm(p => ({ ...p, display_name: e.target.value }))} placeholder={`${childForm.first_name} ${childForm.last_name}`.trim() || 'Optional display name'} className="h-11" />
                <p className="text-xs text-slate-400">Leave blank to use first and last name</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="child-dob">Date of Birth</Label>
                  <Input id="child-dob" type="date" value={childForm.date_of_birth} onChange={e => setChildForm(p => ({ ...p, date_of_birth: e.target.value }))} className="h-11" />
                  {childAge !== null && <p className="text-xs text-slate-400">Age: {childAge}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Sex</Label>
                  <Select value={childForm.sex} onValueChange={v => setChildForm(p => ({ ...p, sex: v }))}>
                    <SelectTrigger className="h-11"><SelectValue placeholder="Select..." /></SelectTrigger>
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

              <div className="space-y-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="child-username">Username <span className="text-red-500">*</span></Label>
                    <div className="relative">
                      <Input
                        id="child-username"
                        value={childForm.username}
                        onChange={e => setChildForm(p => ({ ...p, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                        placeholder="username" className="font-mono h-11" maxLength={20}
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
                      placeholder="••••" maxLength={4} className="text-center text-xl tracking-widest font-mono h-11"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="child-email">Email (Optional)</Label>
                  <Input id="child-email" type="email" value={childForm.email} onChange={e => setChildForm(p => ({ ...p, email: e.target.value }))} placeholder="child@example.com" className="h-11" />
                  <p className="text-xs text-slate-400">Can be used as an alternative login</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="child-notes">Notes</Label>
                <Textarea id="child-notes" value={childForm.notes} onChange={e => setChildForm(p => ({ ...p, notes: e.target.value }))} rows={2} placeholder="Optional notes..." />
              </div>
            </form>
          )}

          {/* ── Adult family member ─────────────────────────────────────── */}
          {profileType === 'adult' && (

            <div className="space-y-4">

              {adultStep === 'relationship' && (
                <>
                  <p className="text-sm text-slate-500">What is your relationship to this person?</p>
                  <div className="space-y-2">
                    {RELATIONSHIP_OPTIONS.map(rel => (
                      <button key={rel.value} onClick={() => handleSelectRelationship(rel)}
                        className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 hover:border-teal-300 hover:bg-teal-50/40 active:scale-[0.98] transition-all text-left"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-slate-900">{rel.label}</p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{rel.desc}</p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </>
              )}

              {adultStep === 'lookup' && (
                <div className="space-y-4">
                  {/* Relationship badge */}
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-teal-50 rounded-xl border border-teal-200">
                    <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                    <p className="text-sm text-teal-800 font-medium">{relationship?.label}</p>
                  </div>

                  <p className="text-sm text-slate-600">
                    Enter their name and contact info. If they already have an account we'll connect you — otherwise we'll send an invitation.
                  </p>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="adult-first-name">First Name {isCloseFamily ? <span className="text-red-500">*</span> : null}</Label>
                        <Input
                          id="adult-first-name"
                          value={adultFirstName}
                          onChange={e => { setAdultFirstName(e.target.value); setAdultSearchResult(null); lastSearchedRef.current = ''; }}
                          placeholder="First name"
                          disabled={saving}
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="adult-last-name">Last Name {isCloseFamily ? <span className="text-red-500">*</span> : null}</Label>
                        <Input
                          id="adult-last-name"
                          value={adultLastName}
                          onChange={e => { setAdultLastName(e.target.value); setAdultSearchResult(null); lastSearchedRef.current = ''; }}
                          placeholder="Last name"
                          disabled={saving}
                          className="h-11"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="adult-display-name">Display Name <span className="text-slate-400 text-xs font-normal">(defaults to first & last)</span></Label>
                      <Input
                        id="adult-display-name"
                        value={effectiveDisplayName}
                        onChange={e => { setAdultDisplayName(e.target.value); setAdultDisplayNameTouched(true); }}
                        placeholder={computedDisplayName || 'First Last'}
                        disabled={saving}
                        className="h-11"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="adult-email">Email Address</Label>
                        <Input
                          id="adult-email" type="email"
                          value={adultEmail}
                          onChange={e => { setAdultEmail(e.target.value); setAdultSearchResult(null); lastSearchedRef.current = ''; }}
                          placeholder="their@email.com"
                          disabled={saving}
                          className="h-11"
                        />
                        {adultEmail.trim() && !emailValid && (
                          <p className="text-xs text-red-600">Enter a valid email address</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="adult-phone">Phone Number</Label>
                        <Input
                          id="adult-phone" type="tel"
                          value={adultPhone}
                          onChange={e => { setAdultPhone(formatPhoneNumber(e.target.value)); setAdultSearchResult(null); lastSearchedRef.current = ''; }}
                          placeholder="(555) 123-4567"
                          disabled={saving}
                          className="h-11"
                        />
                        {adultPhone.trim() && !phoneValid && (
                          <p className="text-xs text-red-600">Enter a valid phone number (at least 10 digits)</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {adultSearching && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-2 text-sm text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin" /> Searching for matches...
                    </div>
                  )}

                  {adultSearchResult === 'not_found' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      No account found. We'll send them an invitation to join.
                    </div>
                  )}

                  {adultSearchResult && adultSearchResult !== 'not_found' && !Array.isArray(adultSearchResult) && (
                    <div className="rounded-xl border border-green-200 bg-green-50 p-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                        {(adultSearchResult.display_name || adultSearchResult.email).slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-900 truncate">{adultSearchResult.display_name || adultSearchResult.email}</p>
                        <p className="text-xs text-slate-500 truncate">{adultSearchResult.email}</p>
                      </div>
                      <Check className="w-5 h-5 text-green-600 shrink-0" />
                    </div>
                  )}

                  {Array.isArray(adultSearchResult) && adultSearchResult.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-slate-500">We found {adultSearchResult.length} match{adultSearchResult.length > 1 ? 'es' : ''}. Click to select:</p>
                      {adultSearchResult.map(match => (
                        <button
                          key={match.user_id}
                          type="button"
                          onClick={() => handleSelectMatch(match)}
                          className="w-full rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50 p-3 flex items-center gap-3 text-left transition-colors"
                        >
                          <div className="w-9 h-9 rounded-full bg-slate-600 flex items-center justify-center text-white font-semibold text-xs shrink-0">
                            {(match.display_name || match.email).slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-slate-900 truncate">{match.display_name || match.email}</p>
                            <p className="text-xs text-slate-500 truncate">{match.email}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                </div>
              )}

              {adultStep === 'tax' && isSpouseFlow && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-teal-50 rounded-xl border border-teal-200">
                    <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                    <p className="text-sm text-teal-800 font-medium">{relationship?.label}</p>
                  </div>

                  <p className="text-sm text-slate-600">
                    This information drives community-property splits and joint-vs-separate reporting for your taxes.
                  </p>

                  <div className="space-y-1.5">
                    <Label htmlFor="marriage-date">Marriage Date <span className="text-red-500">*</span></Label>
                    <Input
                      id="marriage-date"
                      type="date"
                      value={marriageDate}
                      onChange={e => setMarriageDate(e.target.value)}
                      className="h-11 w-48"
                    />
                    <p className="text-xs text-slate-500">Used to identify pre-marital separate property assets</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Tax Filing Status <span className="text-red-500">*</span></Label>
                    <div className="space-y-2">
                      {FILING_STATUSES.map(fs => (
                        <button
                          key={fs.value}
                          type="button"
                          onClick={() => setFilingStatus(fs.value)}
                          className={`w-full p-3.5 rounded-xl border-2 text-left transition-all active:scale-[0.98] ${filingStatus === fs.value ? 'border-teal-400 bg-teal-50' : 'border-slate-200 hover:border-slate-300'}`}
                        >
                          <div className="font-semibold text-sm text-slate-900">{fs.label}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{fs.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="spouse-state">Spouse's State of Residence</Label>
                    <Select
                      value={spouseStateOfResidence || 'none'}
                      onValueChange={val => setSpouseStateOfResidence(val === 'none' ? '' : val)}
                    >
                      <SelectTrigger id="spouse-state" className="w-64 h-11">
                        <SelectValue placeholder="Same as mine" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— Same as mine —</SelectItem>
                        {US_STATES.map(s => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">Only if different from your state of residence</p>
                  </div>
                </div>
              )}

              {adultStep === 'permissions' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-teal-50 rounded-xl border border-teal-200">
                    <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                    <p className="text-sm text-teal-800 font-medium">{relationship?.label}</p>
                  </div>

                  {isSpouseFlow ? (
                    <div className="space-y-4">
                      <h3 className="text-sm font-semibold text-slate-700">Financial Access</h3>
                      <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white">
                          <div className="flex items-start gap-3">
                            <Wallet className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-sm font-medium text-slate-900">Shared Finances</p>
                              <p className="text-xs text-slate-500">
                                {sharedFinances
                                  ? "You'll both work from the same accounts, budgets, and transactions. Use audit logs to see who made each change."
                                  : "Each of you will only see your own financial data. Calendar, tasks, and family features are still shared."}
                              </p>
                            </div>
                          </div>
                          <Switch checked={sharedFinances} onCheckedChange={setSharedFinances} />
                        </div>
                      </div>

                      {sharedFinances && (Object.keys(childPermissions).length > 0 || Object.keys(businessPermissions).length > 0) && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-slate-500" />
                            <h4 className="text-sm font-semibold text-slate-700">What they can access</h4>
                          </div>
                          <p className="text-xs text-slate-500 -mt-1.5">Children default to co-parent. Businesses default to view-only. Adjust before sending.</p>

                          {Object.keys(childPermissions).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Children</p>
                              {Object.entries(childPermissions).map(([childId, enabled]) => {
                                const child = childLookup[childId];
                                const name = child?.display_name || child?.child_name || `${child?.first_name || ''} ${child?.last_name || ''}`.trim() || 'Child';
                                return (
                                  <div key={childId} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 bg-white">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-semibold shrink-0">
                                        {name.slice(0, 2).toUpperCase()}
                                      </div>
                                      <p className="text-sm text-slate-800 truncate">{name}</p>
                                    </div>
                                    <Switch
                                      checked={enabled}
                                      onCheckedChange={(v) => setChildPermissions(prev => ({ ...prev, [childId]: v }))}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {Object.keys(businessPermissions).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Businesses</p>
                              {Object.entries(businessPermissions).map(([bizId, perm]) => {
                                const biz = businessLookup[bizId];
                                const name = biz?.display_name || 'Business';
                                return (
                                  <div key={bizId} className="px-3 py-2.5 rounded-lg border border-slate-200 bg-white space-y-2">
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <Building2 className="w-4 h-4 text-orange-500 shrink-0" />
                                        <p className="text-sm text-slate-800 truncate">{name}</p>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                                          <Switch
                                            checked={perm.visible}
                                            onCheckedChange={(v) => setBusinessPermissions(prev => ({ ...prev, [bizId]: { ...prev[bizId], visible: v } }))}
                                            className="scale-75"
                                          />
                                          Visible
                                        </label>
                                        <label className={`flex items-center gap-1.5 text-xs cursor-pointer ${perm.visible ? 'text-slate-600' : 'text-slate-300'}`}>
                                          <Switch
                                            checked={perm.can_manage}
                                            disabled={!perm.visible}
                                            onCheckedChange={(v) => setBusinessPermissions(prev => ({ ...prev, [bizId]: { ...prev[bizId], can_manage: v } }))}
                                            className="scale-75"
                                          />
                                          Manage
                                        </label>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                      <p className="text-xs text-slate-400">This can be changed any time from Household Settings.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-slate-700">Access Permissions</h3>
                      <div className="space-y-0 rounded-xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white">
                          <div className="flex items-start gap-3">
                            <Eye className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-sm font-medium text-slate-900">I can see their finances</p>
                              <p className="text-xs text-slate-500">View their transactions and accounts</p>
                            </div>
                          </div>
                          <Switch checked={iCanViewTheirData} onCheckedChange={setICanViewTheirData} />
                        </div>
                        <div className="h-px bg-slate-100" />
                        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white">
                          <div className="flex items-start gap-3">
                            <EyeOff className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-sm font-medium text-slate-900">They can see my finances</p>
                              <p className="text-xs text-slate-500">View your transactions and accounts</p>
                            </div>
                          </div>
                          <Switch checked={theyCanViewMyData} onCheckedChange={setTheyCanViewMyData} />
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">Permissions can be changed any time from Household Settings.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Business wizard ─────────────────────────────────────────── */}
          {profileType === 'business' && (
            <div className="space-y-4">
              <BizStepIndicator current={bizStep} />

              {bizStep === 0 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="biz-name">Legal Business Name <span className="text-red-500">*</span></Label>
                    <Input id="biz-name" value={identity.display_name} onChange={e => setIdentity(p => ({ ...p, display_name: e.target.value }))} placeholder="e.g., Smith Holding Company LLC" className="h-11" autoFocus />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="biz-dba">DBA / Trade Name</Label>
                    <Input id="biz-dba" value={identity.dba_name} onChange={e => setIdentity(p => ({ ...p, dba_name: e.target.value }))} placeholder="Doing Business As (if different)" className="h-11" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="biz-desc">Business Description</Label>
                    <Textarea id="biz-desc" value={identity.business_activity_description} onChange={e => setIdentity(p => ({ ...p, business_activity_description: e.target.value }))} rows={3} placeholder="Brief description of what this business does..." />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="biz-ein">EIN</Label>
                      <Input id="biz-ein" value={legal.ein} onChange={e => setLegal(p => ({ ...p, ein: e.target.value.replace(/[^\d-]/g, '') }))} placeholder="XX-XXXXXXX" maxLength={10} className="h-11" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="biz-fdate">Formation Date</Label>
                      <Input id="biz-fdate" type="date" value={legal.formation_date} onChange={e => setLegal(p => ({ ...p, formation_date: e.target.value }))} className="h-11" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Formation State</Label>
                    <Select value={legal.formation_state} onValueChange={v => setLegal(p => ({ ...p, formation_state: v }))}>
                      <SelectTrigger className="h-11"><SelectValue placeholder="Select state..." /></SelectTrigger>
                      <SelectContent>{US_STATES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {bizStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <Label className="mb-2.5 block">Entity Type</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {ENTITY_TYPES.map(et => {
                        const isSelected = legal.entity_type === et.value;
                        return (
                          <button key={et.value} type="button"
                            onPointerDown={e => { e.preventDefault(); handleEntityTypeSelect(et.value); }}
                            onClick={() => handleEntityTypeSelect(et.value)}
                            className={`relative p-3 rounded-xl border-2 text-left transition-all active:scale-[0.97] ${isSelected ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}
                          >
                            {isSelected && (
                              <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
                                <Check className="w-3 h-3 text-white" />
                              </span>
                            )}
                            <div className={`font-semibold text-sm ${isSelected ? 'text-blue-900' : 'text-slate-900'}`}>{et.label}</div>
                            <div className={`text-xs mt-0.5 ${isSelected ? 'text-blue-700' : 'text-slate-500'}`}>{et.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {bizStep === 2 && (() => {
                const taxConfig = getTaxOptionsForEntity(legal.entity_type);
                const entityLabel = ENTITY_TYPES.find(t => t.value === legal.entity_type)?.label || '';
                return (
                <div className="space-y-4">
                  <div>
                    <Label className="mb-1 block">How will this {entityLabel} file taxes?</Label>
                    {taxConfig.note && (
                      <div className="mb-3 p-3 rounded-lg bg-blue-50 border border-blue-100 flex gap-2">
                        <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                        <p className="text-xs text-blue-700 leading-relaxed">{taxConfig.note}</p>
                      </div>
                    )}
                    <div className="space-y-2">
                      {taxConfig.options.map(tc => {
                        const isSelected = tax.tax_classification === tc.value || (taxConfig.locked && taxConfig.default === tc.value && !tax.tax_classification);
                        return (
                          <button key={tc.value} type="button"
                            onPointerDown={e => { e.preventDefault(); if (!taxConfig.locked) setTax(p => ({ ...p, tax_classification: tc.value })); }}
                            onClick={() => { if (!taxConfig.locked) setTax(p => ({ ...p, tax_classification: tc.value })); }}
                            disabled={taxConfig.locked}
                            className={`w-full p-3.5 rounded-xl border-2 text-left transition-all ${isSelected ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-slate-200 hover:border-slate-300'} ${taxConfig.locked ? 'cursor-default' : 'active:scale-[0.98]'}`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-blue-500 bg-blue-500' : 'border-slate-300'}`}>
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                              </div>
                              <div className={`font-semibold text-sm ${isSelected ? 'text-blue-900' : 'text-slate-900'}`}>{tc.label}</div>
                              {taxConfig.locked && <Lock className="w-3 h-3 text-slate-400 ml-auto" />}
                            </div>
                            <div className={`text-xs mt-1.5 ml-6 ${isSelected ? 'text-blue-700' : 'text-slate-500'}`}>{tc.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="h-px bg-slate-100" />

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Accounting Method</Label>
                      <Select value={tax.accounting_method} onValueChange={v => setTax(p => ({ ...p, accounting_method: v }))}>
                        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="accrual">Accrual</SelectItem>
                          <SelectItem value="hybrid">Hybrid</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Fiscal Year Ends</Label>
                      <Select value={String(tax.fiscal_year_end_month)} onValueChange={v => setTax(p => ({ ...p, fiscal_year_end_month: parseInt(v) }))}>
                        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                            <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Industry / NAICS</Label>
                    <Select value={tax.naics_code} onValueChange={v => setTax(p => ({ ...p, naics_code: v }))}>
                      <SelectTrigger className="h-11"><SelectValue placeholder="Select industry..." /></SelectTrigger>
                      <SelectContent>{NAICS_COMMON.map(n => <SelectItem key={n.code} value={n.code}>{n.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <div className="text-sm font-medium text-slate-900">Has Employees</div>
                      <div className="text-xs text-slate-500">Payroll taxes & W-2s required</div>
                    </div>
                    <Switch checked={tax.has_employees} onCheckedChange={v => setTax(p => ({ ...p, has_employees: v }))} />
                  </div>

                  <div className="h-px bg-slate-100" />

                  <div className="space-y-2">
                    <Label>Filing States</Label>
                    <p className="text-xs text-slate-500">
                      Select all states where this business files or has a filing obligation.
                      {legal.formation_state && ` Formation state (${legal.formation_state}) shown in orange.`}
                    </p>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" role="combobox" className="w-full justify-between h-11 font-normal">
                          {jurisdictions.length > 0
                            ? `${jurisdictions.length} state${jurisdictions.length > 1 ? 's' : ''} selected`
                            : 'Select states...'}
                          <ChevronsUpDown className="w-4 h-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 max-h-[300px] overflow-y-auto" align="start">
                        {US_STATES.map(s => {
                          const selected = jurisdictions.some(j => j.state === s.value);
                          const isFormation = s.value === legal.formation_state;
                          return (
                            <button key={s.value} type="button"
                              onClick={() => setJurisdictions(prev => {
                                const exists = prev.find(j => j.state === s.value);
                                if (exists) return prev.filter(j => j.state !== s.value);
                                return [...prev, { state: s.value, is_formation_state: isFormation, files_state_return: true, has_ptet_election: false, franchise_tax_applicable: ['TX','CA','DE'].includes(s.value), gross_receipts_tax: ['TX','OH','NV'].includes(s.value), nexus_type: 'physical_presence', foreign_qualification: s.value !== legal.formation_state }];
                              })}
                              className={`flex items-center gap-2 w-full px-3 py-2 text-sm text-left border-b border-slate-100 transition-colors hover:bg-slate-50 ${isFormation ? 'bg-orange-50' : ''}`}
                            >
                              <span className={`flex items-center justify-center w-5 h-5 rounded border ${selected ? isFormation ? 'bg-orange-500 border-orange-500' : 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                                {selected && <Check className="w-3.5 h-3.5 text-white" />}
                              </span>
                              <span className={isFormation ? 'font-semibold text-orange-700' : ''}>{s.label}</span>
                              {isFormation && <span className="ml-auto text-xs text-orange-500 font-medium">Formation</span>}
                            </button>
                          );
                        })}
                      </PopoverContent>
                    </Popover>
                    {jurisdictions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {jurisdictions.map(j => {
                          const stateInfo = US_STATES.find(s => s.value === j.state);
                          const isFormation = j.state === legal.formation_state;
                          return (
                            <span key={j.state} className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${isFormation ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                              {stateInfo ? stateInfo.label : j.state}
                              <button type="button" onClick={() => setJurisdictions(prev => prev.filter(x => x.state !== j.state))} className="hover:opacity-70">
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
              })()}

              {bizStep === 3 && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600">Who owns this business? Total must equal 100%.</p>
                  {owners.map((o, i) => (
                    <OwnerRow key={i} owner={o} index={i} profiles={allProfiles}
                      onUpdate={(idx, field, val) => setOwners(prev => prev.map((x, j) => j === idx ? { ...x, [field]: val } : x))}
                      onRemove={idx => setOwners(prev => prev.filter((_, j) => j !== idx))}
                    />
                  ))}
                  <Button type="button" variant="outline" size="sm" className="h-10 gap-1.5"
                    onClick={() => setOwners(p => [...p, { owner_type: 'profile', household_profile_id: '', owner_user_id: '', ownership_percentage: 0, owner_display_name: '', owner_business_profile_id: '' }])}>
                    <Plus className="w-4 h-4" /> Add Owner
                  </Button>
                  <div className={`text-sm font-semibold ${Math.abs(totalPct - 100) < 0.01 ? 'text-emerald-600' : 'text-red-500'}`}>
                    Total: {totalPct.toFixed(2)}%
                    {Math.abs(totalPct - 100) < 0.01 && <Check className="w-3.5 h-3.5 inline ml-1" />}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky footer — only shown when a profile type is selected */}
        {profileType && (
          <div className="shrink-0 px-5 py-4 border-t border-slate-100 bg-white">
            {profileType === 'personal' && (
              <Button
                form="personal-form"
                type="button"
                onClick={handleCreatePersonal}
                disabled={saving || !personalName.trim()}
                className="w-full bg-slate-800 hover:bg-slate-700"
              >
                {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Creating...</> : 'Create Profile'}
              </Button>
            )}
            {profileType === 'child' && (
              <Button
                type="submit"
                form="child-form"
                className="w-full h-12 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-medium"
                disabled={saving}
              >
                {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Creating...</> : 'Create Profile'}
              </Button>
            )}

            {profileType === 'adult' && adultStep === 'lookup' && (
              <div className="space-y-2">
                {hasLinkedMatch ? (
                  <Button
                    className="w-full h-12 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                    onClick={handleAdultNextFromLookup}
                  >
                    Continue <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : adultSearchResult === 'not_found' ? (
                  <Button
                    className="w-full h-12 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                    onClick={handleAdultNextFromLookup}
                    disabled={!adultFirstName.trim() || (!adultEmail.trim() && !adultPhone.trim())}
                  >
                    Continue <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : adultSearching ? (
                  <Button className="w-full h-12 rounded-xl" disabled variant="outline">
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Searching...
                  </Button>
                ) : (
                  <Button className="w-full h-12 rounded-xl" disabled variant="outline">
                    Enter a name, email, or phone to search
                  </Button>
                )}
              </div>
            )}

            {profileType === 'adult' && adultStep === 'tax' && (
              <Button
                className="w-full h-12 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                onClick={() => setAdultStep('permissions')}
                disabled={!taxStepValid}
              >
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}

            {profileType === 'adult' && adultStep === 'permissions' && (
              <div className="space-y-2">
                {isSpouseFlow && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
                    <Wallet className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <p className="text-xs text-slate-600">
                      {sharedFinances ? 'Shared finances — full mutual access' : 'Separate finances — private data, shared family features'}
                    </p>
                  </div>
                )}
                {adultSearchResult && adultSearchResult !== 'not_found' ? (
                  <div className="space-y-2">
                    <Button
                      className="w-full h-12 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                      onClick={handleLinkExistingAdult}
                      disabled={saving}
                    >
                      {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending...</> :
                        isSpouseFlow
                          ? `Send Invite to ${adultSearchResult.display_name || 'Spouse'}`
                          : `Send Invite to ${adultSearchResult.display_name || 'Member'}`}
                      <Send className="w-4 h-4 ml-1" />
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full h-12 rounded-xl"
                      onClick={handleSaveWithoutInvite}
                      disabled={saving}
                    >
                      Save & Finish
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Button
                      className="w-full h-12 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium"
                      onClick={handleSendAdultInvite}
                      disabled={saving}
                    >
                      {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending...</> :
                        isSpouseFlow
                          ? `Send Invite to ${effectiveDisplayName || adultFirstName.trim() || 'Spouse'}`
                          : 'Send Invitation'}
                      <Send className="w-4 h-4 ml-1" />
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full h-12 rounded-xl"
                      onClick={handleSaveWithoutInvite}
                      disabled={saving}
                    >
                      Save & Finish
                    </Button>
                  </div>
                )}
              </div>
            )}

            {profileType === 'business' && (
              <div className="flex gap-2">
                {bizStep > 0 && (
                  <Button
                    variant="outline"
                    className="flex-1 h-12 rounded-xl"
                    onClick={handleBack}
                    disabled={saving}
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" /> Back
                  </Button>
                )}
                <Button
                  className="flex-1 h-12 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-medium"
                  onClick={bizStep === BIZ_STEPS.length - 1 ? saveBiz : handleBizNext}
                  disabled={saving || (bizStep === 0 && !identity.display_name.trim()) || (bizStep === 1 && !legal.entity_type) || (bizStep === 2 && !tax.tax_classification)}
                >
                  {saving
                    ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving...</>
                    : bizStep === BIZ_STEPS.length - 1
                    ? 'Finish'
                    : <>{bizStep === 0 ? 'Continue' : 'Next'} <ChevronRight className="w-4 h-4 ml-1" /></>
                  }
                </Button>
                {bizStep > 0 && (
                  <Button
                    variant="outline"
                    className="h-12 rounded-xl"
                    onClick={saveBiz}
                    disabled={saving}
                  >
                    Save & Finish
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Footer for type picker — just a cancel row */}
        {!profileType && (
          <div className="shrink-0 px-5 pb-5 pt-2">
            <Button variant="outline" className="w-full h-11 rounded-xl" onClick={() => handleClose(false)}>
              Cancel
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

import React, { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { X, Save, LogOut, Users, Baby, Eye, EyeOff, Heart, Calendar, FileText, MapPin, Loader2, Split } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/api/supabaseClient';
import { updateHouseholdName } from '@/api/chartOfAccounts';
import HouseholdJoinRequestDialog from './HouseholdJoinRequestDialog';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';
import { US_STATES } from '@/utils/communityPropertyRules';

const FILING_STATUS_LABELS = {
  married_filing_jointly: 'Married Filing Jointly',
  married_filing_separately: 'Married Filing Separately',
  head_of_household: 'Head of Household',
  qualifying_surviving_spouse: 'Qualifying Surviving Spouse',
};

const FILING_STATUS_OPTIONS = [
  { value: 'married_filing_jointly', label: 'Married Filing Jointly' },
  { value: 'married_filing_separately', label: 'Married Filing Separately' },
  { value: 'head_of_household', label: 'Head of Household' },
  { value: 'qualifying_surviving_spouse', label: 'Qualifying Surviving Spouse' },
];

const RELATIONSHIP_LABELS = {
  spouse_partner: 'Spouse / Partner',
  sibling: 'Sibling',
  child_of_member: 'Adult Child',
  parent_of_member: 'Parent',
  caregiver_managed: 'Managed / Care',
  other: 'Household Member',
};

export default function HouseholdSettingsSheet({ open, onOpenChange }) {
  const { activeProfile, refreshProfiles } = useProfile();
  const [householdName, setHouseholdName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [members, setMembers] = useState([]);
  const [childProfiles, setChildProfiles] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [leavingHousehold, setLeavingHousehold] = useState(false);
  const [spouseTaxDetails, setSpouseTaxDetails] = useState(null);
  const [editingTax, setEditingTax] = useState(false);
  const [taxDraft, setTaxDraft] = useState({ marriage_date: '', filing_status: '', spouse_state_of_residence: '' });
  const [savingTax, setSavingTax] = useState(false);

  const isOwner = activeProfile?.role === 'owner' || activeProfile?.role === 'co_owner';
  const isMember = activeProfile?.role === 'member' || activeProfile?.role === 'viewer';
  const isCoOwner = activeProfile?.role === 'co_owner' || (activeProfile?.role === 'owner' && members.some(m => m.role === 'co_owner'));
  const [separating, setSeparating] = useState(false);

  useEffect(() => {
    if (open && activeProfile?.id) {
      loadData();
    }
  }, [open, activeProfile?.id]);

  const loadData = async () => {
    setLoadingMembers(true);
    try {
      const profileId = activeProfile.id;

      const { data: profile } = await supabase
        .from('profiles')
        .select('household_name')
        .eq('id', profileId)
        .maybeSingle();

      setHouseholdName(profile?.household_name || '');

      // Load adult members (profile_memberships, non-owner)
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role, relationship_type, can_view_household_data, created_at')
        .eq('profile_id', profileId)
        .neq('role', 'owner');

      if (memberships && memberships.length > 0) {
        const userIds = memberships.map(m => m.user_id);

        // Try user_settings first, then fall back to contacts for name resolution
        const [{ data: settings }, { data: linkedContacts }] = await Promise.all([
          supabase.from('user_settings').select('id, display_name, email').in('id', userIds),
          supabase.from('contacts').select('linked_user_id, name, email').eq('profile_id', profileId).in('linked_user_id', userIds),
        ]);

        const enriched = memberships.map(m => {
          const s = (settings || []).find(s => s.id === m.user_id);
          const c = (linkedContacts || []).find(c => c.linked_user_id === m.user_id);
          const displayName = s?.display_name || c?.name || s?.email || c?.email || 'Unknown';
          const email = s?.email || c?.email || '';
          return { ...m, displayName, email };
        });
        setMembers(enriched);
      } else {
        setMembers([]);
      }

      // Load child profiles
      const { data: children } = await supabase
        .from('child_profiles')
        .select('id, display_name, child_name, first_name, last_name, avatar_url')
        .eq('parent_profile_id', profileId)
        .eq('is_active', true)
        .order('created_at');

      setChildProfiles(children || []);

      // Load spouse tax details from contact_invitations
      const spouseMember = (memberships || []).find(m => m.relationship_type === 'spouse_partner');
      if (spouseMember) {
        const { data: invitation } = await supabase
          .from('contact_invitations')
          .select('marriage_date, filing_status, spouse_state_of_residence')
          .eq('invited_by_user_id', profileId)
          .eq('intended_relationship_type', 'spouse_partner')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        setSpouseTaxDetails(invitation || null);
      } else {
        setSpouseTaxDetails(null);
      }

      // Load pending join requests (only for owners)
      if (isOwner) {
        const { data: requests } = await supabase
          .from('household_join_requests')
          .select('*')
          .eq('target_profile_id', profileId)
          .eq('status', 'pending')
          .order('created_at', { ascending: false });

        setPendingRequests(requests || []);
      }
    } catch (err) {
      toast.error('Failed to load household data');
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleSaveName = async () => {
    setSavingName(true);
    try {
      await updateHouseholdName(activeProfile.id, householdName.trim());
      toast.success('Household name saved');
      window.dispatchEvent(new CustomEvent('householdNameChanged'));
    } catch (err) {
      toast.error('Failed to save name');
    } finally {
      setSavingName(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      const { error } = await supabase
        .from('profile_memberships')
        .delete()
        .eq('profile_id', activeProfile.id)
        .eq('user_id', userId);

      if (error) throw error;

      await supabase
        .from('profiles')
        .update({ is_deleted: false, household_status: null })
        .eq('user_id', userId)
        .eq('role', 'owner');

      toast.success('Member removed from household');
      loadData();
    } catch (err) {
      toast.error('Failed to remove member');
    }
  };

  const handleLeaveHousehold = async () => {
    setLeavingHousehold(true);
    try {
      const { error } = await supabase.rpc('leave_household');
      if (error) throw error;
      toast.success('You have left the household');
      onOpenChange(false);
      await refreshProfiles();
    } catch (err) {
      toast.error('Failed to leave household');
    } finally {
      setLeavingHousehold(false);
    }
  };

  const handleToggleDataAccess = async (userId, currentValue) => {
    const newValue = !currentValue;
    setMembers(prev => prev.map(m => m.user_id === userId ? { ...m, can_view_household_data: newValue } : m));
    try {
      const { error } = await supabase
        .from('profile_memberships')
        .update({ can_view_household_data: newValue })
        .eq('profile_id', activeProfile.id)
        .eq('user_id', userId);
      if (error) throw error;
      toast.success(newValue ? 'Data access granted' : 'Data access restricted');
    } catch (err) {
      setMembers(prev => prev.map(m => m.user_id === userId ? { ...m, can_view_household_data: currentValue } : m));
      toast.error('Failed to update access');
    }
  };

  const handleSaveTaxDetails = async () => {
    setSavingTax(true);
    try {
      const { error } = await supabase
        .from('contact_invitations')
        .update({
          marriage_date: taxDraft.marriage_date || null,
          filing_status: taxDraft.filing_status || null,
          spouse_state_of_residence: taxDraft.spouse_state_of_residence || null,
        })
        .eq('invited_by_user_id', activeProfile.id)
        .eq('intended_relationship_type', 'spouse_partner');
      if (error) throw error;

      // Also update user_settings.marriage_date if it changed
      if (taxDraft.marriage_date) {
        await supabase.from('user_settings')
          .update({ marriage_date: taxDraft.marriage_date })
          .eq('id', activeProfile.user_id || activeProfile.id);
      }

      setSpouseTaxDetails({
        marriage_date: taxDraft.marriage_date || null,
        filing_status: taxDraft.filing_status || null,
        spouse_state_of_residence: taxDraft.spouse_state_of_residence || null,
      });
      setEditingTax(false);
      toast.success('Tax details updated');
    } catch (err) {
      toast.error('Failed to save tax details');
    } finally {
      setSavingTax(false);
    }
  };

  const startEditTax = () => {
    setTaxDraft({
      marriage_date: spouseTaxDetails?.marriage_date || '',
      filing_status: spouseTaxDetails?.filing_status || '',
      spouse_state_of_residence: spouseTaxDetails?.spouse_state_of_residence || '',
    });
    setEditingTax(true);
  };

  const getRelationshipLabel = (type) => RELATIONSHIP_LABELS[type] || 'Household Member';

  const getChildDisplayName = (child) => {
    return child.display_name || child.child_name || `${child.first_name || ''} ${child.last_name || ''}`.trim() || 'Unknown';
  };

  const totalCount = members.length + childProfiles.length;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Household Settings</SheetTitle>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Household Name */}
            {isOwner && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">Household Name</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Give your household a name that appears across the app.</p>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={householdName}
                    onChange={(e) => setHouseholdName(e.target.value)}
                    placeholder="e.g. The Peterson Household"
                    className="flex-1"
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSaveName(); }}
                  />
                  <Button
                    size="sm"
                    onClick={handleSaveName}
                    disabled={savingName}
                    className="shrink-0"
                  >
                    <Save className="w-4 h-4 mr-1.5" />
                    {savingName ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
            )}

            <Separator />

            {/* Members */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-800">Members</h3>
                {totalCount > 0 && (
                  <Badge variant="secondary" className="text-xs">{totalCount}</Badge>
                )}
              </div>

              {loadingMembers ? (
                <div className="py-4 flex justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-slate-500" />
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Adults */}
                  {members.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Adults</p>
                      {members.map((m) => (
                        <div key={m.user_id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center text-white text-xs font-semibold shrink-0">
                              {(m.displayName || '?').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-800 truncate">{m.displayName}</p>
                              {m.email && <p className="text-xs text-slate-500 truncate">{m.email}</p>}
                            </div>
                            <Badge className="text-xs bg-slate-100 text-slate-600 hover:bg-slate-100 shrink-0">
                              {getRelationshipLabel(m.relationship_type)}
                            </Badge>
                            {isOwner && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50 shrink-0">
                                    <X className="w-3.5 h-3.5" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remove {m.displayName}?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      They will lose access to your household and be restored as an independent user.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      className="bg-red-600 hover:bg-red-700"
                                      onClick={() => handleRemoveMember(m.user_id)}
                                    >
                                      Remove
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                          {isOwner && (
                            <div className="flex items-center justify-between pl-11 pr-1">
                              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                {m.can_view_household_data ? (
                                  <Eye className="w-3.5 h-3.5 text-teal-500" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                                )}
                                <span>{m.can_view_household_data ? 'Can view your data' : 'Cannot view your data'}</span>
                              </div>
                              <Switch
                                checked={!!m.can_view_household_data}
                                onCheckedChange={() => handleToggleDataAccess(m.user_id, m.can_view_household_data)}
                                className="scale-75"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Children */}
                  {childProfiles.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Children</p>
                      {childProfiles.map((child) => {
                        const name = getChildDisplayName(child);
                        return (
                          <div key={child.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-semibold shrink-0">
                              {name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-800 truncate">{name}</p>
                            </div>
                            <Badge className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-50 shrink-0">Child</Badge>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {members.length === 0 && childProfiles.length === 0 && (
                    <p className="text-sm text-slate-500 py-2">No other members in your household yet.</p>
                  )}
                </div>
              )}

              {/* Spouse Tax Details */}
              {isOwner && spouseTaxDetails && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Heart className="w-4 h-4 text-teal-600" />
                        <h3 className="text-sm font-semibold text-slate-800">Marriage & Tax Details</h3>
                      </div>
                      {!editingTax && (
                        <Button variant="ghost" size="sm" onClick={startEditTax} className="text-xs">
                          Edit
                        </Button>
                      )}
                    </div>

                    {!editingTax ? (
                      <div className="space-y-2 rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="text-slate-500">Marriage Date:</span>
                          <span className="font-medium text-slate-900">
                            {spouseTaxDetails.marriage_date
                              ? new Date(spouseTaxDetails.marriage_date + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
                              : 'Not set'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="text-slate-500">Filing Status:</span>
                          <span className="font-medium text-slate-900">
                            {spouseTaxDetails.filing_status ? FILING_STATUS_LABELS[spouseTaxDetails.filing_status] || spouseTaxDetails.filing_status : 'Not set'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="text-slate-500">Spouse's State:</span>
                          <span className="font-medium text-slate-900">
                            {spouseTaxDetails.spouse_state_of_residence
                              ? US_STATES.find(s => s.value === spouseTaxDetails.spouse_state_of_residence)?.label || spouseTaxDetails.spouse_state_of_residence
                              : 'Same as mine'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-teal-200 p-4 bg-teal-50/30">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium text-slate-600">Marriage Date</Label>
                          <Input
                            type="date"
                            value={taxDraft.marriage_date}
                            onChange={e => setTaxDraft(d => ({ ...d, marriage_date: e.target.value }))}
                            className="h-10 w-48"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium text-slate-600">Filing Status</Label>
                          <Select
                            value={taxDraft.filing_status || 'none'}
                            onValueChange={val => setTaxDraft(d => ({ ...d, filing_status: val === 'none' ? '' : val }))}
                          >
                            <SelectTrigger className="h-10 w-64"><SelectValue placeholder="Select..." /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">— Not set —</SelectItem>
                              {FILING_STATUS_OPTIONS.map(fs => (
                                <SelectItem key={fs.value} value={fs.value}>{fs.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium text-slate-600">Spouse's State of Residence</Label>
                          <Select
                            value={taxDraft.spouse_state_of_residence || 'none'}
                            onValueChange={val => setTaxDraft(d => ({ ...d, spouse_state_of_residence: val === 'none' ? '' : val }))}
                          >
                            <SelectTrigger className="h-10 w-64"><SelectValue placeholder="Same as mine" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">— Same as mine —</SelectItem>
                              {US_STATES.map(s => (
                                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex gap-2 pt-1">
                          <Button size="sm" onClick={handleSaveTaxDetails} disabled={savingTax} className="bg-teal-600 hover:bg-teal-700">
                            {savingTax ? <><Loader2 className="w-4 h-4 animate-spin mr-1" />Saving...</> : <><Save className="w-4 h-4 mr-1" />Save</>}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingTax(false)}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Pending Join Requests */}
            {isOwner && pendingRequests.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-800">Pending Requests</h3>
                    <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700">{pendingRequests.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {pendingRequests.map((req) => (
                      <div key={req.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-amber-200 bg-amber-50">
                        <div className="w-8 h-8 rounded-full bg-amber-600 flex items-center justify-center text-white text-xs font-semibold shrink-0">
                          {(req.requester_display_name || req.requester_email).slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{req.requester_display_name || req.requester_email}</p>
                          <p className="text-xs text-slate-500 truncate">{req.requester_email}</p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="shrink-0 h-7 text-xs"
                          onClick={() => {
                            setSelectedRequest(req);
                            setRequestDialogOpen(true);
                          }}
                        >
                          Review
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Separate Finances */}
            {isCoOwner && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-amber-700 flex items-center gap-2">
                    <Split className="w-4 h-4" />
                    Separate Finances
                  </h3>
                  <p className="text-xs text-slate-500">
                    This will create two independent personal profiles. Both you and your co-owner will receive a complete copy of all financial history. Shared children will remain accessible to both of you. This cannot be undone.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="text-amber-700 border-amber-200 hover:bg-amber-50 w-full">
                        <Split className="w-4 h-4 mr-2" />
                        Separate Finances
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Separate finances?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will split the household into two personal profiles. Both of you will get a full copy of all accounts, transactions, budgets, and history. From this point forward, your finances will be managed independently. Shared children will still be visible and manageable by both of you. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={handleSeparateHousehold}
                          disabled={separating}
                        >
                          {separating ? 'Separating...' : 'Yes, Separate Finances'}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </>
            )}

            {/* Danger Zone */}
            {isMember && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-red-700">Leave Household</h3>
                  <p className="text-xs text-slate-500">
                    You will be removed from this household and restored as an independent account. Your original data will not be affected.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 w-full">
                        <LogOut className="w-4 h-4 mr-2" />
                        Leave Household
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Leave this household?</AlertDialogTitle>
                        <AlertDialogDescription>
                          You will lose access to the shared profile. Your own account will be restored. This cannot be undone without a new invite.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-red-600 hover:bg-red-700"
                          onClick={handleLeaveHousehold}
                          disabled={leavingHousehold}
                        >
                          {leavingHousehold ? 'Leaving...' : 'Leave Household'}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <HouseholdJoinRequestDialog
        request={selectedRequest}
        open={requestDialogOpen}
        onOpenChange={setRequestDialogOpen}
        onResolved={() => {
          setRequestDialogOpen(false);
          setSelectedRequest(null);
          loadData();
        }}
      />
    </>
  );
}
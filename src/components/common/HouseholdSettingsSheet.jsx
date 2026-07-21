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
import { X, Save, LogOut, Users, Baby, Eye, EyeOff, Heart, Calendar, FileText, MapPin, Loader2, Split, Shield, Building2, UserPlus, Send } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/api/supabaseClient';
import { updateHouseholdName } from '@/api/chartOfAccounts';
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

export default function HouseholdSettingsSheet({ open, onOpenChange, onAddCoOwner }) {
  const { activeProfile, refreshProfiles } = useProfile();
  const [householdName, setHouseholdName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [members, setMembers] = useState([]);
  const [childProfiles, setChildProfiles] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [leavingHousehold, setLeavingHousehold] = useState(false);
  const [spouseTaxDetails, setSpouseTaxDetails] = useState(null);
  const [editingTax, setEditingTax] = useState(false);
  const [taxDraft, setTaxDraft] = useState({ marriage_date: '', filing_status: '', spouse_state_of_residence: '' });
  const [savingTax, setSavingTax] = useState(false);
  const [spouseMember, setSpouseMember] = useState(null);
  const [spouseChildren, setSpouseChildren] = useState([]);
  const [spouseBusinesses, setSpouseBusinesses] = useState([]);
  const [permSaving, setPermSaving] = useState(null);
  const [pendingSpouseContact, setPendingSpouseContact] = useState(null);
  const [sendingSpouseInvite, setSendingSpouseInvite] = useState(false);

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
        setSpouseMember(spouseMember);

        // Load spouse's guardian rows for this household's children.
        // Co-owner spouses share the household profile as guardian anchor;
        // legacy personal-profile spouses anchor guardians on their own profile.
        const guardianProfileIds = [profileId];
        const { data: spousePersonalProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', spouseMember.user_id)
          .eq('profile_type', 'personal')
          .eq('is_deleted', false)
          .maybeSingle();
        if (spousePersonalProfile) guardianProfileIds.push(spousePersonalProfile.id);

        let spouseChildRows = [];
        if ((children || []).length > 0) {
          const { data: cgRows } = await supabase
            .from('child_guardians')
            .select('child_profile_id, can_manage, role')
            .in('guardian_profile_id', guardianProfileIds)
            .in('child_profile_id', (children || []).map(c => c.id));
          spouseChildRows = cgRows || [];
        }
        const childMap = (children || []).map(ch => {
          const cg = spouseChildRows.find(r => r.child_profile_id === ch.id);
          return {
            id: ch.id,
            name: ch.display_name || ch.child_name || `${ch.first_name || ''} ${ch.last_name || ''}`.trim() || 'Child',
            avatar_url: ch.avatar_url,
            enabled: !!cg,
            can_manage: cg?.can_manage ?? false,
          };
        });
        setSpouseChildren(childMap);

        // Load spouse's business memberships for this household's businesses
        // via profile_memberships so co-owners see household businesses.
        const { data: householdBizMemberships } = await supabase
          .from('profile_memberships')
          .select('profile_id, profile:profiles(id, display_name)')
          .eq('profile_id', profileId)
          .eq('profile.profile_type', 'business')
          .eq('profile.is_deleted', false);
        const householdBusinesses = (householdBizMemberships || []).map(m => m.profile).filter(Boolean);

        let spouseBizRows = [];
        if (householdBusinesses && householdBusinesses.length > 0) {
          const { data: pmRows } = await supabase
            .from('profile_memberships')
            .select('profile_id, visible, can_manage')
            .eq('user_id', spouseMember.user_id)
            .in('profile_id', householdBusinesses.map(b => b.id));
          spouseBizRows = pmRows || [];
        }
        const bizMap = (householdBusinesses || []).map(b => {
          const pm = spouseBizRows.find(r => r.profile_id === b.id);
          return {
            id: b.id,
            name: b.display_name || 'Business',
            visible: pm?.visible ?? false,
            can_manage: pm?.can_manage ?? false,
          };
        });
        setSpouseBusinesses(bizMap);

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
        setSpouseMember(null);
        setSpouseChildren([]);
        setSpouseBusinesses([]);
      }

      // Load a saved-but-not-joined spouse contact (no co-owner membership yet).
      if (!spouseMember) {
        const { data: pendingSpouse } = await supabase
          .from('contacts')
          .select('id, name, email, phone, merge_status')
          .eq('profile_id', profileId)
          .eq('family_role', 'spouse_partner')
          .is('linked_user_id', null)
          .in('merge_status', ['manual', 'invite_sent'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        setPendingSpouseContact(pendingSpouse || null);
      } else {
        setPendingSpouseContact(null);
      }

      // Pending join requests are now handled via household_invitations and the Family Web Canvas.
      // No separate loading needed here.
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

      // Restore the removed member's own personal profile (if they have one)
      // by finding their owner membership and un-deleting that profile.
      const { data: theirMembership } = await supabase
        .from('profile_memberships')
        .select('profile_id')
        .eq('user_id', userId)
        .eq('role', 'owner')
        .limit(1)
        .maybeSingle();
      if (theirMembership?.profile_id) {
        await supabase
          .from('profiles')
          .update({ is_deleted: false, household_status: null })
          .eq('id', theirMembership.profile_id);
      }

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

  const handleSeparateHousehold = async () => {
    setSeparating(true);
    try {
      const { error } = await supabase.rpc('separate_household');
      if (error) throw error;
      toast.success('Finances separated. You now have an independent profile.');
      onOpenChange(false);
      await refreshProfiles();
    } catch (err) {
      toast.error('Failed to separate finances');
    } finally {
      setSeparating(false);
    }
  };

  const handleSendSpouseInvite = async () => {
    if (!pendingSpouseContact) return;
    if (!pendingSpouseContact.email && !pendingSpouseContact.phone) {
      toast.error('Add an email or phone number to this contact before sending an invite');
      return;
    }
    setSendingSpouseInvite(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // 1. Upsert contact_invitations row (carries tax details, merge status, etc.)
      const { data: existing } = await supabase
        .from('contact_invitations')
        .select('id')
        .eq('contact_id', pendingSpouseContact.id)
        .eq('invited_by_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const payload = {
        contact_id: pendingSpouseContact.id,
        invited_by_user_id: user.id,
        invited_email: pendingSpouseContact.email || null,
        invited_phone: pendingSpouseContact.phone || null,
        status: 'pending',
        intended_relationship_type: 'spouse_partner',
      };

      if (existing?.id) {
        const { error } = await supabase.from('contact_invitations').update(payload).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('contact_invitations').insert(payload);
        if (error) throw error;
      }

      // 2. Look up the invited user by email or phone so we can send them a
      //    household_invitation that shows up on their Profiles page.
      let inviteeUserId = null;
      if (pendingSpouseContact.email) {
        const { data: found, error: lookupErr } = await supabase.rpc('find_user_by_email', { p_email: pendingSpouseContact.email });
        if (lookupErr) throw lookupErr;
        if (found && found.length > 0) inviteeUserId = found[0].user_id;
      }
      if (!inviteeUserId && pendingSpouseContact.phone) {
        const { data: found, error: lookupErr } = await supabase.rpc('find_user_by_phone', { p_phone: pendingSpouseContact.phone });
        if (lookupErr) throw lookupErr;
        if (found && found.length > 0) inviteeUserId = found[0].user_id;
      }

      if (inviteeUserId) {
        // Check for an existing pending household_invitations row to avoid duplicates
        const { data: existingHH } = await supabase
          .from('household_invitations')
          .select('id')
          .eq('inviter_profile_id', activeProfile.id)
          .eq('invitee_user_id', inviteeUserId)
          .eq('status', 'pending')
          .limit(1)
          .maybeSingle();

        if (!existingHH) {
          const { error: hhErr } = await supabase.from('household_invitations').insert({
            inviter_profile_id: activeProfile.id,
            inviter_user_id: user.id,
            invitee_user_id: inviteeUserId,
            contact_id: pendingSpouseContact.id,
            relationship_type: 'spouse_partner',
            status: 'pending',
            can_view_household_data: true,
            inviter_can_view_invitee_data: false,
          });
          if (hhErr) throw hhErr;
        }
      }

      await supabase.from('contacts').update({ merge_status: 'invite_sent' }).eq('id', pendingSpouseContact.id);

      setPendingSpouseContact(prev => prev ? { ...prev, merge_status: 'invite_sent' } : null);
      toast.success(inviteeUserId
        ? 'Invitation sent — they will see it on their Profiles page'
        : 'Invitation sent — they will be linked once they create an account');
    } catch (err) {
      toast.error(err.message || 'Failed to send invitation');
    } finally {
      setSendingSpouseInvite(false);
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

  const handleToggleChildPermission = async (childId, currentEnabled) => {
    const newEnabled = !currentEnabled;
    setSpouseChildren(prev => prev.map(c => c.id === childId ? { ...c, enabled: newEnabled } : c));
    setPermSaving(childId);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      // Co-owner spouses share the household profile as the guardian anchor.
      const guardianProfileId = activeProfile.id;
      if (newEnabled) {
        const { error } = await supabase.from('child_guardians').upsert({
          child_profile_id: childId,
          guardian_profile_id: guardianProfileId,
          role: 'parent',
          can_manage: true,
          granted_by_user_id: user.id,
          granted_at: new Date().toISOString(),
        }, { onConflict: 'child_profile_id,guardian_profile_id' });
        if (error) throw error;
        toast.success('Co-parent access granted');
      } else {
        const { error } = await supabase.from('child_guardians')
          .delete()
          .eq('child_profile_id', childId)
          .eq('guardian_profile_id', guardianProfileId);
        if (error) throw error;
        toast.success('Co-parent access removed');
      }
    } catch (err) {
      setSpouseChildren(prev => prev.map(c => c.id === childId ? { ...c, enabled: currentEnabled } : c));
      toast.error('Failed to update child access');
    } finally {
      setPermSaving(null);
    }
  };

  const handleToggleBusinessPermission = async (bizId, field, currentValue) => {
    const newValue = !currentValue;
    setSpouseBusinesses(prev => prev.map(b => b.id === bizId ? { ...b, [field]: newValue } : b));
    setPermSaving(`${bizId}-${field}`);
    try {
      if (field === 'visible') {
        if (newValue) {
          const { error } = await supabase.from('profile_memberships').upsert({
            profile_id: bizId,
            user_id: spouseMember.user_id,
            role: 'viewer',
            relationship_type: 'spouse_partner',
            can_view_household_data: true,
            visible: true,
            can_manage: false,
          }, { onConflict: 'profile_id,user_id' });
          if (error) throw error;
        } else {
          const { error } = await supabase.from('profile_memberships')
            .delete()
            .eq('profile_id', bizId)
            .eq('user_id', spouseMember.user_id);
          if (error) throw error;
        }
        if (!newValue) {
          setSpouseBusinesses(prev => prev.map(b => b.id === bizId ? { ...b, visible: false, can_manage: false } : b));
        }
      } else if (field === 'can_manage') {
        const { error } = await supabase.from('profile_memberships')
          .update({ can_manage: newValue })
          .eq('profile_id', bizId)
          .eq('user_id', spouseMember.user_id);
        if (error) throw error;
      }
      toast.success('Business permission updated');
    } catch (err) {
      setSpouseBusinesses(prev => prev.map(b => b.id === bizId ? { ...b, [field]: currentValue } : b));
      toast.error('Failed to update business permission');
    } finally {
      setPermSaving(null);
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

              {/* Add Co-Owner button — shown to owners when no co-owner exists yet */}
              {isOwner && !spouseMember && !pendingSpouseContact && (
                <Button
                  variant="outline"
                  className="w-full border-teal-200 text-teal-700 hover:bg-teal-50 hover:text-teal-800"
                  onClick={() => {
                    onOpenChange(false);
                    onAddCoOwner?.();
                  }}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Co-Owner
                </Button>
              )}

              {/* Pending spouse contact — saved but not yet a household member */}
              {isOwner && !spouseMember && pendingSpouseContact && (
                <div className="p-2.5 rounded-lg border border-teal-200 bg-teal-50/50 space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center text-white text-xs font-semibold shrink-0">
                      {(pendingSpouseContact.name || '?').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{pendingSpouseContact.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {pendingSpouseContact.merge_status === 'invite_sent' ? 'Invite pending' : 'Saved — not yet invited'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSendSpouseInvite}
                      disabled={sendingSpouseInvite}
                      className="shrink-0 h-7 text-xs gap-1.5 border-teal-200 text-teal-700 hover:bg-teal-100"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {pendingSpouseContact.merge_status === 'invite_sent'
                        ? (sendingSpouseInvite ? 'Sending...' : 'Resend')
                        : (sendingSpouseInvite ? 'Sending...' : 'Send Invite')}
                    </Button>
                  </div>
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

              {/* Spouse Permissions — children & businesses */}
              {isOwner && spouseMember && (spouseChildren.length > 0 || spouseBusinesses.length > 0) && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-slate-500" />
                      Spouse Permissions
                    </h3>
                    <p className="text-xs text-slate-500">Control what your spouse can access. Children default to co-parent; businesses default to view-only.</p>

                    {spouseChildren.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Children</p>
                        {spouseChildren.map(child => (
                          <div key={child.id} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 bg-white">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-semibold shrink-0">
                                {child.name.slice(0, 2).toUpperCase()}
                              </div>
                              <p className="text-sm text-slate-800 truncate">{child.name}</p>
                            </div>
                            <Switch
                              checked={child.enabled}
                              disabled={permSaving === child.id}
                              onCheckedChange={() => handleToggleChildPermission(child.id, child.enabled)}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {spouseBusinesses.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Businesses</p>
                        {spouseBusinesses.map(biz => (
                          <div key={biz.id} className="px-3 py-2.5 rounded-lg border border-slate-200 bg-white">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Building2 className="w-4 h-4 text-orange-500 shrink-0" />
                                <p className="text-sm text-slate-800 truncate">{biz.name}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                                  <Switch
                                    checked={biz.visible}
                                    disabled={permSaving === `${biz.id}-visible`}
                                    onCheckedChange={() => handleToggleBusinessPermission(biz.id, 'visible', biz.visible)}
                                    className="scale-75"
                                  />
                                  Visible
                                </label>
                                <label className={`flex items-center gap-1.5 text-xs cursor-pointer ${biz.visible ? 'text-slate-600' : 'text-slate-300'}`}>
                                  <Switch
                                    checked={biz.can_manage}
                                    disabled={!biz.visible || permSaving === `${biz.id}-can_manage`}
                                    onCheckedChange={() => handleToggleBusinessPermission(biz.id, 'can_manage', biz.can_manage)}
                                    className="scale-75"
                                  />
                                  Manage
                                </label>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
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
    </>
  );
}
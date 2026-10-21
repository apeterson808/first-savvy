import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/api/supabaseClient';
import { useProfile } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { differenceInYears } from 'date-fns';
import {
  User, Users, Home, Plus, Settings, ChevronRight, Star, CheckSquare,
  Briefcase, Loader2, LayoutGrid, Network, Mail, Check, X
} from 'lucide-react';

import ChildAvatar from '@/components/children/ChildAvatar';
import AddProfileSheet from '@/components/profiles/AddProfileSheet';
import HouseholdSettingsSheet from '@/components/common/HouseholdSettingsSheet';
import FamilyWebCanvas from '@/components/profiles/FamilyWebCanvas';
import { businessOwnershipsAPI } from '@/api/businessOwnerships';
import { businessEntitiesAPI } from '@/api/businessEntities';
import { householdInvitationsAPI } from '@/api/householdInvitations';
import { toast } from 'sonner';

function ProfileCard({ children, onClick, className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-3 p-5 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 hover:shadow-md cursor-pointer transition-all text-center ${className}`}
    >
      {children}
    </button>
  );
}

function SectionLabel({ children }) {
  return (
    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-4">{children}</p>
  );
}

export default function Profiles() {
  const navigate = useNavigate();
  const { activeProfile, refreshProfiles, switchProfile, profiles, availableChildProfiles, selectChildAsParent } = useProfile();
  const { user } = useAuth();

  const [viewMode, setViewMode] = useState('web'); // 'grid' | 'web'
  const [childProfiles, setChildProfiles] = useState([]);
  const [householdMembers, setHouseholdMembers] = useState([]);
  const [separatedCoParent, setSeparatedCoParent] = useState(null);
  const [sharedChildren, setSharedChildren] = useState([]);
  const [householdContacts, setHouseholdContacts] = useState([]); // all contacts with family_role for canvas
  const [householdName, setHouseholdName] = useState('');
  const [businessProfiles, setBusinessProfiles] = useState([]);
  const [ownerships, setOwnerships] = useState([]);
  const [effectiveMap, setEffectiveMap] = useState({});
  const [memberAccessMap, setMemberAccessMap] = useState({}); // user_id -> can_view_household_data
  const [selfProfileData, setSelfProfileData] = useState(null);
  const [pendingCounts, setPendingCounts] = useState({});
  const [starsBalances, setStarsBalances] = useState({});
  const [loading, setLoading] = useState(true);
  const [addProfileOpen, setAddProfileOpen] = useState(false);
  const [householdSettingsOpen, setHouseholdSettingsOpen] = useState(false);
  const [addProfileInitialRelationship, setAddProfileInitialRelationship] = useState(null);
  const [editBizProfileId, setEditBizProfileId] = useState(null);
  const [editBizName, setEditBizName] = useState('');
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [responding, setResponding] = useState({});

  useEffect(() => {
    loadData();
    window.addEventListener('householdNameChanged', loadData);
    return () => window.removeEventListener('householdNameChanged', loadData);
  }, [activeProfile?.id]);

  const handleAcceptInvitation = async (invitationId) => {
    setResponding(prev => ({ ...prev, [invitationId]: true }));
    try {
      await householdInvitationsAPI.accept(invitationId);
      toast.success('Invitation accepted! You are now part of the household.');
      setPendingInvitations(prev => prev.filter(i => i.id !== invitationId));
      await loadData();
      await refreshProfiles();
    } catch (err) {
      toast.error(err.message || 'Failed to accept invitation');
    } finally {
      setResponding(prev => ({ ...prev, [invitationId]: false }));
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      // Load pending household invitations for the current user (before early return so recipients without a profile yet still see them)
      try {
        const invitations = await householdInvitationsAPI.getReceived();
        setPendingInvitations(invitations || []);
      } catch (err) {
        console.error('Failed to load household invitations:', err);
      }

      // Primary source: profile_memberships. This finds profiles the user owns
      // OR co-owns, so co-owners without their own profile row still see the
      // shared household profile.
      const { data: myMemberships } = await supabase
        .from('profile_memberships')
        .select('profile_id, role, profile:profiles(id, household_name, display_name, profile_type, separated_from, is_deleted)')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: true });

      // Find the working profile: prefer a non-deleted personal/household profile
      // where the user is owner or co_owner.
      const validMemberships = (myMemberships || []).filter(
        m => m.profile && !m.profile.is_deleted && ['personal', 'household'].includes(m.profile.profile_type)
      );
      const ownerMembership = validMemberships.find(m => m.role === 'owner');
      const coOwnerMembership = validMemberships.find(m => m.role === 'co_owner');
      const workingMembership = ownerMembership || coOwnerMembership;

      if (!workingMembership) {
        setLoading(false);
        return;
      }

      const ownerProfile = workingMembership.profile;
      // The household profile is the working profile (already household if co_owner,
      // or personal/household if owner — child-triggered promotion handles the
      // personal->household transition in the DB).
      let householdProfile = ownerProfile;

      setHouseholdName(householdProfile.household_name || '');

      // Use the user's own display name (from settings) for the self node,
      // not the profile's display_name which may be a full name
      const { data: selfSettings } = await supabase
        .from('user_settings')
        .select('display_name')
        .eq('id', currentUser.id)
        .maybeSingle();
      const selfDisplayName = selfSettings?.display_name?.trim() || ownerProfile.display_name || 'Me';
      setSelfProfileData({ ...ownerProfile, user_id: currentUser.id, display_name: selfDisplayName });

      const activeId = activeProfile?.is_child_profile
        ? activeProfile.parent_profile_id
        : (activeProfile?.id || householdProfile.id);

      const { data: linkedContacts } = await supabase
        .from('contacts')
        .select('*')
        .eq('profile_id', activeId)
        .not('linked_user_id', 'is', null)
        .order('name', { ascending: true });

      const filteredMembers = (linkedContacts || []).filter(
        m => m.linked_user_id !== currentUser.id
      );

      // Also show co-owners from profile_memberships who don't have a contact row
      const { data: coOwnerMemberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', householdProfile.id)
        .neq('role', 'owner')
        .neq('user_id', currentUser.id);

      const existingLinkedUserIds = new Set(filteredMembers.map(m => m.linked_user_id).filter(Boolean));
      const syntheticMembers = [];
      for (const m of (coOwnerMemberships || [])) {
        if (!existingLinkedUserIds.has(m.user_id)) {
          const { data: coOwnerSettings } = await supabase
            .from('user_settings')
            .select('display_name')
            .eq('id', m.user_id)
            .maybeSingle();
          const coOwnerName = coOwnerSettings?.display_name?.trim() || 'Household Member';
          syntheticMembers.push({
            id: `membership-synthetic-${m.user_id}`,
            name: coOwnerName,
            linked_user_id: m.user_id,
            family_role: 'spouse_partner',
            merge_status: 'linked',
          });
        }
      }
      const allHouseholdMembers = [...filteredMembers, ...syntheticMembers];
      setHouseholdMembers(allHouseholdMembers);

      // Load all contacts with family_role for canvas, excluding the current
      // user's own contact (a co-owner viewing the owner's contact that links
      // back to themselves).
      const { data: allContacts } = await supabase
        .from('contacts')
        .select('*')
        .eq('profile_id', householdProfile.id)
        .not('family_role', 'is', null);
      const canvasContacts = (allContacts || []).filter(c => c.linked_user_id !== currentUser.id);

      // Synthesize contacts for co-owners from profile_memberships so they
      // appear on the family web canvas even without a contact row.
      const canvasExistingUserIds = new Set(canvasContacts.map(c => c.linked_user_id).filter(Boolean));
      for (const m of (coOwnerMemberships || [])) {
        if (!canvasExistingUserIds.has(m.user_id)) {
          const { data: coOwnerSettings } = await supabase
            .from('user_settings')
            .select('display_name')
            .eq('id', m.user_id)
            .maybeSingle();
          const coOwnerName = coOwnerSettings?.display_name?.trim() || 'Household Member';
          canvasContacts.push({
            id: `membership-synthetic-${m.user_id}`,
            name: coOwnerName,
            display_name: coOwnerName,
            family_role: 'spouse_partner',
            linked_user_id: m.user_id,
            merge_status: 'linked',
          });
          canvasExistingUserIds.add(m.user_id);
        }
      }

      // When the current user is a co-owner, the owner is their spouse but has
      // no contact row on their own profile — synthesize one so the canvas
      // CoupleNode shows the owner's name instead of the co-owner's own contact.
      if (workingMembership.role === 'co_owner') {
        const { data: ownerMembership } = await supabase
          .from('profile_memberships')
          .select('user_id')
          .eq('profile_id', householdProfile.id)
          .eq('role', 'owner')
          .maybeSingle();

        if (ownerMembership && !canvasExistingUserIds.has(ownerMembership.user_id)) {
          const { data: ownerSettings } = await supabase
            .from('user_settings')
            .select('display_name')
            .eq('id', ownerMembership.user_id)
            .maybeSingle();
          const ownerDisplayName = ownerSettings?.display_name?.trim() || householdProfile.display_name || 'Owner';
          canvasContacts.push({
            id: `owner-synthetic-${ownerMembership.user_id}`,
            name: ownerDisplayName,
            display_name: ownerDisplayName,
            family_role: 'spouse_partner',
            linked_user_id: ownerMembership.user_id,
            merge_status: 'linked',
          });
        }
      }

      setHouseholdContacts(canvasContacts);

      // Load membership access flags so canvas knows who can see data
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, can_view_household_data')
        .eq('profile_id', householdProfile.id)
        .neq('role', 'owner');

      const accessMap = {};
      (memberships || []).forEach(m => { accessMap[m.user_id] = m.can_view_household_data; });
      setMemberAccessMap(accessMap);

      const linkedUserIds = filteredMembers.map(c => c.linked_user_id).filter(Boolean);
      let linkedProfileIds = [];
      if (linkedUserIds.length > 0) {
        const { data: lp } = await supabase
          .from('profiles')
          .select('id')
          .in('user_id', linkedUserIds)
          .in('profile_type', ['personal', 'household'])
          .eq('is_deleted', false);
        linkedProfileIds = (lp || []).map(p => p.id);
      }
      const allParentProfileIds = [...new Set([householdProfile.id, ...linkedProfileIds])];

      const { data: children } = await supabase
        .from('child_profiles')
        .select('*')
        .in('parent_profile_id', allParentProfileIds)
        .eq('is_active', true)
        .order('date_of_birth', { ascending: true, nullsFirst: false });

      setChildProfiles(children || []);

      // Fetch separated co-parent and shared children if this profile has a separated_from
      if (householdProfile.separated_from) {
        const { data: sepProfile } = await supabase
          .from('profiles')
          .select('id, display_name, user_id')
          .eq('id', householdProfile.separated_from)
          .maybeSingle();
        setSeparatedCoParent(sepProfile);

        // Fetch shared children via child_guardians
        const { data: sharedGuardians } = await supabase
          .from('child_guardians')
          .select('child_profile_id')
          .eq('guardian_profile_id', householdProfile.id);
        if (sharedGuardians && sharedGuardians.length > 0) {
          const sharedChildIds = sharedGuardians.map(g => g.child_profile_id);
          const { data: sharedKids } = await supabase
            .from('child_profiles')
            .select('*')
            .in('id', sharedChildIds)
            .eq('is_active', true);
          setSharedChildren(sharedKids || []);
        }
      } else {
        setSeparatedCoParent(null);
        setSharedChildren([]);
      }

      if (children && children.length > 0) {
        const childIds = children.map(c => c.id);
        const { data: pendingRows } = await supabase
          .from('task_completions')
          .select('child_profile_id')
          .in('child_profile_id', childIds)
          .eq('status', 'pending');

        const counts = {};
        (pendingRows || []).forEach(row => {
          counts[row.child_profile_id] = (counts[row.child_profile_id] || 0) + 1;
        });
        setPendingCounts(counts);

        const stars = {};
        children.forEach(c => { stars[c.id] = c.stars_balance || 0; });
        setStarsBalances(stars);
      }

      // Load businesses via profile_memberships so co-owners see household
      // businesses. canManage is attached per-business so the canvas can render
      // a grayed-out node when false.
      const { data: bizMemberships } = await supabase
        .from('profile_memberships')
        .select('profile_id, role, can_manage, profile:profiles(*)')
        .eq('user_id', currentUser.id)
        .eq('visible', true);

      const allBusinesses = (bizMemberships || [])
        .filter(m => m.profile && !m.profile.is_deleted && m.profile.profile_type === 'business')
        .map(m => ({ ...m.profile, canManage: m.role === 'owner' || !!m.can_manage }))
        .sort((a, b) => (a.display_name || '').localeCompare(b.display_name || ''));

      setBusinessProfiles(allBusinesses);

      // Load ownerships for canvas
      if (allBusinesses.length > 0) {
        try {
          const allOwnerships = await businessOwnershipsAPI.listWhereOwner(householdProfile.id);
          setOwnerships(allOwnerships);
          const emap = businessOwnershipsAPI.computeEffectiveOwnership(allOwnerships, householdProfile.id);
          setEffectiveMap(emap);
        } catch {
          // non-fatal
        }
      }

    } catch (err) {
      toast.error('Failed to load profiles');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name) =>
    (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const getAge = (dob) => {
    if (!dob) return null;
    return differenceInYears(new Date(), new Date(dob));
  };

  const handleOpenProfile = (profile) => {
    switchProfile(profile, '/Dashboard');
  };

  const handleDeleteBusiness = async (data) => {
    const profileId = data?.profile?.id;
    if (!profileId) return;
    try {
      const { error } = await supabase.from('profiles').update({ is_deleted: true }).eq('id', profileId);
      if (error) throw error;
      toast.success('Business profile deleted');
      loadData();
    } catch {
      toast.error('Failed to delete business profile');
    }
  };

  const handleBusinessNodeClick = (data) => {
    const isIncomplete = !data?.entity?.entity_type || !data?.entity?.ein;
    if (isIncomplete && data?.profile?.id) {
      setEditBizProfileId(data.profile.id);
      setEditBizName(data.profile.display_name || '');
    } else {
      setEditBizProfileId(null);
      setEditBizName('');
    }
    setAddProfileOpen(true);
  };

  const handleOpenChild = (child) => {
    const childAvail = availableChildProfiles.find(p => p.child_profile_id === child.id);
    if (childAvail) {
      selectChildAsParent(childAvail);
      navigate('/Dashboard');
    } else {
      navigate(`/Contacts/family/${child.id}`);
    }
  };

  const ownerProfiles = profiles.filter(p => !p.is_child_profile);

  return (
    <div className={`${viewMode === 'web' ? 'h-screen flex flex-col' : 'min-h-screen'} bg-gradient-to-br from-slate-50 via-white to-slate-100`}>
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-200 shrink-0">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex flex-col leading-none shrink-0">
              <span className="text-[9px] font-light text-slate-400 tracking-wider">FIRST</span>
              <span className="text-[20px] font-bold text-slate-900 tracking-tight leading-none">SAVVY</span>
            </div>
            <div className="w-px h-6 bg-slate-200 shrink-0" />
            <h1 className="text-base font-semibold text-slate-800 truncate">Profiles</h1>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* View toggle */}
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 gap-0.5">
              <button
                onClick={() => setViewMode('web')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'web' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <Network className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Web</span>
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Grid</span>
              </button>
            </div>
            {(householdMembers.length > 0 || childProfiles.length > 0) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHouseholdSettingsOpen(true)}
              className="gap-1.5 text-slate-600 px-2 sm:px-3"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Household Settings</span>
            </Button>
            )}
          </div>
        </div>
      </div>

      {viewMode !== 'web' && (
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-12">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
          </div>
        ) : (
          <>
            {/* Zero Profile State */}
            {ownerProfiles.length === 0 && (
              <section className="flex flex-col items-center justify-center py-16 text-center gap-5">
                {pendingInvitations.length > 0 && (
                  <div className="flex flex-col items-center gap-3 w-full max-w-md mb-2">
                    {pendingInvitations.map((inv) => {
                      const inviterName = inv.inviter_profile?.display_name || 'Someone';
                      const householdName = inv.inviter_profile?.household_name;
                      return (
                        <div key={inv.id} className="w-full p-5 rounded-2xl border-2 border-blue-300 bg-blue-50/60 shadow-sm flex flex-col items-center gap-3">
                          <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center">
                            <Mail className="w-7 h-7 text-blue-500" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-semibold text-sm text-slate-800">{inviterName} invited you to join {householdName ? `the ${householdName} household` : 'their household'}</p>
                            <p className="text-xs text-slate-500 capitalize">Relationship: {inv.relationship_type?.replace('_', ' ')}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" disabled={responding[inv.id]} onClick={() => handleAcceptInvitation(inv.id)} className="gap-1.5">
                              {responding[inv.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              Accept
                            </Button>
                            <Button size="sm" variant="outline" disabled={responding[inv.id]}
                              onClick={async () => {
                                setResponding(prev => ({ ...prev, [inv.id]: true }));
                                try {
                                  await householdInvitationsAPI.decline(inv.id);
                                  toast.success('Invitation declined');
                                  setPendingInvitations(prev => prev.filter(i => i.id !== inv.id));
                                } catch (err) {
                                  toast.error(err.message || 'Failed to decline');
                                } finally {
                                  setResponding(prev => ({ ...prev, [inv.id]: false }));
                                }
                              }} className="gap-1.5">
                              <X className="w-3.5 h-3.5" />
                              Decline
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button
                  onClick={() => setAddProfileOpen(true)}
                  className="group relative flex flex-col items-center gap-2 w-36 p-5 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-center transition-all hover:border-teal-400 hover:shadow-lg hover:shadow-teal-50 focus:outline-none"
                >
                  <div className="w-14 h-14 rounded-full bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center transition-colors">
                    <Plus className="w-6 h-6 text-slate-400 group-hover:text-teal-500 transition-colors" />
                  </div>
                  <div className="space-y-1 w-full">
                    <p className="font-semibold text-xs text-slate-700 leading-tight">Click here to get started!</p>
                    <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium bg-teal-100 text-teal-700">
                      Create Profile
                    </span>
                  </div>
                </button>
                <p className="text-xs text-slate-400 max-w-xs italic">
                  &ldquo;The plans of the diligent lead surely to abundance.&rdquo;
                  <br />Proverbs 21:5
                </p>
              </section>
            )}
            {/* My Profiles */}
            {ownerProfiles.length > 0 && (
              <section>
                <SectionLabel>My Profile</SectionLabel>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {ownerProfiles.map((profile) => {
                    const isActive = activeProfile?.id === profile.id && !activeProfile?.is_child_profile;
                    return (
                      <ProfileCard key={profile.id} onClick={() => handleOpenProfile(profile)}>
                        <div className="relative">
                          <Avatar className="w-16 h-16">
                            <AvatarImage src={profile.avatar_url} alt={profile.display_name} />
                            <AvatarFallback className="bg-slate-700 text-white text-lg font-semibold">
                              {getInitials(profile.display_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-blue-500 border-2 border-white flex items-center justify-center">
                            <User className="w-3 h-3 text-white" />
                          </div>
                        </div>
                        <div className="space-y-1 w-full">
                          <p className="font-semibold text-sm text-slate-900 truncate">{profile.display_name}</p>
                          <p className="text-xs text-slate-400 capitalize">{profile.profile_type}</p>
                          {isActive && (
                            <Badge className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 px-2 py-0">
                              Active
                            </Badge>
                          )}
                        </div>
                        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        </div>
                      </ProfileCard>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Household */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Home className="w-4 h-4 text-blue-600" />
                  <SectionLabel>{householdName || 'Household'}</SectionLabel>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddProfileOpen(true)}
                  className="text-xs text-slate-500 gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Member
                </Button>
              </div>

              {householdMembers.length === 0 && childProfiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                  <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center mb-3">
                    <Home className="w-7 h-7 text-blue-400" />
                  </div>
                  <p className="text-sm font-medium text-slate-600 mb-1">No household members yet</p>
                  <p className="text-xs text-slate-400 mb-4">Add your spouse, partner, children, or other family members</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddProfileOpen(true)}
                    className="gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Family Member
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {householdMembers.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-3">Adults</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {householdMembers.map((member) => (
                          <ProfileCard
                            key={member.id}
                            onClick={() => navigate(`/Contacts/${member.id}`)}
                          >
                            <div className="relative">
                              <div className="w-16 h-16 rounded-full bg-teal-600 flex items-center justify-center">
                                <span className="text-white font-semibold text-lg">
                                  {getInitials(member.name)}
                                </span>
                              </div>
                              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-teal-500 border-2 border-white flex items-center justify-center">
                                <Users className="w-3 h-3 text-white" />
                              </div>
                            </div>
                            <div className="space-y-1 w-full">
                              <p className="font-semibold text-sm text-slate-900 truncate">{member.name}</p>
                              <span className="inline-block px-2 py-0.5 text-[10px] rounded-full bg-teal-50 text-teal-700 font-medium">
                                Connected
                              </span>
                            </div>
                            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                              <ChevronRight className="w-4 h-4 text-slate-400" />
                            </div>
                          </ProfileCard>
                        ))}
                      </div>
                    </div>
                  )}

                  {childProfiles.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-3">Children</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {[...childProfiles]
                          .sort((a, b) => {
                            const aDob = a.date_of_birth || '9999-12-31';
                            const bDob = b.date_of_birth || '9999-12-31';
                            if (aDob !== bDob) return aDob.localeCompare(bDob);
                            return (pendingCounts[b.id] || 0) - (pendingCounts[a.id] || 0);
                          })
                          .map((child) => {
                            const displayName = child.display_name || child.child_name;
                            const pending = pendingCounts[child.id] || 0;
                            const stars = starsBalances[child.id] || 0;
                            const age = getAge(child.date_of_birth);

                            const childAsProfile = availableChildProfiles.find(
                              p => p.child_profile_id === child.id
                            );

                            return (
                              <ProfileCard
                                key={child.id}
                                onClick={() => handleOpenChild(child)}
                              >
                                {pending > 0 && (
                                  <span className="absolute top-3 left-3 w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                                    {pending > 9 ? '9+' : pending}
                                  </span>
                                )}
                                <div className="relative">
                                  <ChildAvatar child={child} size="lg" />
                                </div>
                                <div className="space-y-1 w-full">
                                  <p className="font-semibold text-sm text-slate-900 truncate">{displayName}</p>
                                  {age !== null && (
                                    <p className="text-xs text-slate-400">Age {age}</p>
                                  )}
                                </div>
                                {stars > 0 && (
                                  <div className="flex items-center gap-1 text-amber-500">
                                    <Star className="w-3 h-3 fill-amber-400 stroke-amber-500" />
                                    <span className="text-xs font-semibold">{stars}</span>
                                  </div>
                                )}
                                {pending > 0 && (
                                  <div className="flex items-center gap-1 text-slate-500">
                                    <CheckSquare className="w-3 h-3" />
                                    <span className="text-xs">{pending} pending</span>
                                  </div>
                                )}
                                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <ChevronRight className="w-4 h-4 text-slate-400" />
                                </div>
                              </ProfileCard>
                            );
                          })}

                        {/* Add child button */}
                        <button
                          onClick={() => setAddProfileOpen(true)}
                          className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/50 transition-all"
                        >
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                            <Plus className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-medium">Add Child</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {childProfiles.length === 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      <button
                        onClick={() => { setAddContactType('child'); setAddContactOpen(true); }}
                        className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/50 transition-all"
                      >
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                          <Plus className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">Add Child</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Business Profiles */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-orange-500" />
                  <SectionLabel>Business</SectionLabel>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                <div className="w-12 h-12 bg-orange-50 rounded-full flex items-center justify-center mb-3">
                  <Briefcase className="w-6 h-6 text-orange-400" />
                </div>
                <p className="text-sm font-medium text-slate-500 mb-1">Coming Soon</p>
                <p className="text-xs text-slate-400 max-w-xs">Business profiles are on the way. Focus on your household and family for now.</p>
              </div>
            </section>
          </>
        )}
      </div>
      )}
      {loading && viewMode === 'web' && (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      )}
      {!loading && viewMode === 'web' && !selfProfileData && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-6">
          {pendingInvitations.length > 0 && (
            <div className="flex flex-col items-center gap-3 w-full max-w-md">
              {pendingInvitations.map((inv) => {
                const inviterName = inv.inviter_profile?.display_name || 'Someone';
                const householdName = inv.inviter_profile?.household_name;
                return (
                  <div key={inv.id} className="w-full p-5 rounded-2xl border-2 border-blue-300 bg-blue-50/60 shadow-sm flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center">
                      <Mail className="w-7 h-7 text-blue-500" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-sm text-slate-800">{inviterName} invited you to join {householdName ? `the ${householdName} household` : 'their household'}</p>
                      <p className="text-xs text-slate-500 capitalize">Relationship: {inv.relationship_type?.replace('_', ' ')}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={responding[inv.id]}
                        onClick={() => handleAcceptInvitation(inv.id)}
                        className="gap-1.5"
                      >
                        {responding[inv.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={responding[inv.id]}
                        onClick={async () => {
                          setResponding(prev => ({ ...prev, [inv.id]: true }));
                          try {
                            await householdInvitationsAPI.decline(inv.id);
                            toast.success('Invitation declined');
                            setPendingInvitations(prev => prev.filter(i => i.id !== inv.id));
                          } catch (err) {
                            toast.error(err.message || 'Failed to decline');
                          } finally {
                            setResponding(prev => ({ ...prev, [inv.id]: false }));
                          }
                        }}
                        className="gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        Decline
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button
            onClick={() => setAddProfileOpen(true)}
            className="group relative flex flex-col items-center gap-2 w-36 p-5 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-center transition-all hover:border-teal-400 hover:shadow-lg hover:shadow-teal-50 focus:outline-none"
          >
            <div className="relative">
              <div className="w-14 h-14 rounded-full bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center transition-colors">
                <Plus className="w-6 h-6 text-slate-400 group-hover:text-teal-500 transition-colors" />
              </div>
            </div>
            <div className="space-y-1 w-full">
              <p className="font-semibold text-xs text-slate-700 leading-tight">Click here to get started!</p>
              <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium bg-teal-100 text-teal-700">
                Create Profile
              </span>
            </div>
          </button>
          <p className="text-xs text-slate-400 max-w-xs italic">
            &ldquo;The plans of the diligent lead surely to abundance.&rdquo;
            <br />Proverbs 21:5
          </p>
        </div>
      )}
      {!loading && viewMode === 'web' && selfProfileData && (
        <div className="flex-1 overflow-hidden">
          <FamilyWebCanvas
            separatedCoParent={separatedCoParent}
            sharedChildren={sharedChildren}
            selfProfile={selfProfileData}
            pendingInvitations={pendingInvitations}
            householdMembers={(() => {
              const withRole = householdContacts.filter(c => c.family_role !== 'child');
              const seenUserIds = new Set(withRole.map(c => c.linked_user_id).filter(Boolean));
              return [...withRole, ...householdMembers.filter(m =>
                m.family_role !== 'child' &&
                (!m.linked_user_id || !seenUserIds.has(m.linked_user_id))
              )];
            })()}
            childProfiles={childProfiles}
            businessProfiles={[]}
            ownerships={ownerships}
            effectiveMap={effectiveMap}
            activeProfileId={activeProfile?.id}
            memberAccessMap={memberAccessMap}
            onPersonClick={(data) => {
              if (data.isSelf) {
                const selfOwnerProfile = ownerProfiles.find(p => p.id === selfProfileData?.id);
                if (selfOwnerProfile) handleOpenProfile(selfOwnerProfile);
              } else if (data.childProfile) {
                handleOpenChild(data.childProfile);
              } else if (data.person?.id) {
                navigate(`/Contacts/${data.person.id}`);
              }
            }}
            onBusinessClick={handleBusinessNodeClick}
            onBusinessDelete={handleDeleteBusiness}
            onAcceptInvitation={handleAcceptInvitation}
            householdName={householdName}
            onAddProfile={() => setAddProfileOpen(true)}
          />
        </div>
      )}

      <AddProfileSheet
        open={addProfileOpen}
        onOpenChange={(v) => {
          setAddProfileOpen(v);
          if (!v) { setEditBizProfileId(null); setEditBizName(''); setAddProfileInitialRelationship(null); }
        }}
        editBizProfileId={editBizProfileId}
        editBizName={editBizName}
        initialRelationship={addProfileInitialRelationship}
        onCreated={async () => {
          await loadData();
          await refreshProfiles();
        }}
      />

      <HouseholdSettingsSheet
        open={householdSettingsOpen}
        onOpenChange={setHouseholdSettingsOpen}
        onAddCoOwner={() => {
          setAddProfileInitialRelationship('spouse_partner');
          setAddProfileOpen(true);
        }}
      />
    </div>
  );
}

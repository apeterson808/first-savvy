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
import { X, Save, LogOut, Users, Baby, Eye, EyeOff } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/api/supabaseClient';
import { updateHouseholdName } from '@/api/chartOfAccounts';
import HouseholdJoinRequestDialog from './HouseholdJoinRequestDialog';
import { toast } from 'sonner';
import { useProfile } from '@/contexts/ProfileContext';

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

  const isOwner = activeProfile?.role === 'owner';
  const isMember = activeProfile?.role === 'member' || activeProfile?.role === 'viewer';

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
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Users } from 'lucide-react';
import { supabase } from '@/api/supabaseClient';
import { useProfile } from '@/contexts/ProfileContext';
import { toast } from 'sonner';

export default function FamilyConnectionsCard() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const [childProfiles, setChildProfiles] = useState([]);
  const [householdMembers, setHouseholdMembers] = useState([]);
  const [householdName, setHouseholdName] = useState('');
  const [pendingCounts, setPendingCounts] = useState({});
  const [activityScores, setActivityScores] = useState({});
  const [memberAvatars, setMemberAvatars] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFamily();
  }, [activeProfile?.id]);

  useEffect(() => {
    const handler = () => loadFamily();
    window.addEventListener('householdNameChanged', handler);
    return () => window.removeEventListener('householdNameChanged', handler);
  }, [activeProfile?.id]);

  const loadFamily = async () => {
    if (!activeProfile?.id) return;

    const profileId = activeProfile.is_child_profile ? activeProfile.parent_profile_id : activeProfile.id;
    if (!profileId) return;

    try {
      setLoading(true);

      // Get the current auth user so we can exclude their own contact entry
      const { data: { user: currentUser } } = await supabase.auth.getUser();

      const { data: profileData } = await supabase
        .from('profiles')
        .select('household_name')
        .eq('id', profileId)
        .maybeSingle();
      setHouseholdName(profileData?.household_name || '');

      const { data: children, error: childrenError } = await supabase
        .from('child_profiles')
        .select('*')
        .eq('parent_profile_id', profileId)
        .eq('is_active', true);

      if (childrenError) throw childrenError;
      setChildProfiles(children || []);

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const counts = {};
      const scores = {};

      await Promise.all((children || []).map(async (child) => {
        const [pendingResult, recentResult] = await Promise.all([
          supabase
            .from('task_completions')
            .select('*', { count: 'exact', head: true })
            .eq('child_profile_id', child.id)
            .eq('status', 'pending'),
          supabase
            .from('task_completions')
            .select('*', { count: 'exact', head: true })
            .eq('child_profile_id', child.id)
            .gte('created_at', sevenDaysAgo),
        ]);

        const pending = pendingResult.count || 0;
        const recent = recentResult.count || 0;
        const stars = child.stars_balance || 0;

        counts[child.id] = pending;
        // Pending tasks needing review are highest priority, then recent activity, then stars banked
        scores[child.id] = pending * 10 + recent * 2 + Math.min(stars, 50);
      }));

      setPendingCounts(counts);
      setActivityScores(scores);

      // Pull household members from profile_memberships so both the owner
      // and co-owners appear regardless of which user is logged in.
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role, relationship_type')
        .eq('profile_id', profileId);

      // Exclude the currently logged-in user
      const otherMemberships = (memberships || []).filter(
        m => !currentUser || m.user_id !== currentUser.id
      );

      const linkedUserIds = otherMemberships.map(m => m.user_id).filter(Boolean);

      let members = [];
      let avatarMap = {};

      if (linkedUserIds.length > 0) {
        const { data: settingsRows } = await supabase
          .from('user_settings')
          .select('id, full_name, avatar_url')
          .in('id', linkedUserIds);

        const settingsById = {};
        (settingsRows || []).forEach(row => {
          settingsById[row.id] = row;
          if (row.avatar_url && !row.avatar_url.startsWith('color:')) {
            avatarMap[row.id] = row.avatar_url;
          }
        });

        // Also fetch contacts linked to those users so we can use their color
        const { data: contactRows } = await supabase
          .from('contacts')
          .select('id, name, linked_user_id, color')
          .eq('profile_id', profileId)
          .in('linked_user_id', linkedUserIds);

        const colorByUserId = {};
        (contactRows || []).forEach(c => {
          if (c.linked_user_id) colorByUserId[c.linked_user_id] = c.color;
        });

        members = otherMemberships.map(m => {
          const settings = settingsById[m.user_id];
          const contact = contactRows?.find(c => c.linked_user_id === m.user_id);
          return {
            id: contact?.id || m.user_id,
            name: settings?.full_name || contact?.name || 'Unknown',
            linked_user_id: m.user_id,
            color: colorByUserId[m.user_id] || null,
            contactId: contact?.id || null,
          };
        });
      }

      setHouseholdMembers(members);
      setMemberAvatars(avatarMap);
    } catch (error) {
      toast.error('Failed to load family');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name) =>
    (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const isEmpty = childProfiles.length === 0 && householdMembers.length === 0;

  if (loading) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-3 px-3">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{householdName || 'Household'}</p>
        </CardHeader>
        <CardContent className="px-3 pb-3">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isEmpty) {
    return (
      <Card className="shadow-sm border-slate-200">
        <CardHeader className="pb-2 pt-3 px-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{householdName || 'Household'}</p>
            <Button variant="link" className="text-xs p-0 h-auto text-sky-blue" onClick={() => navigate('/profiles')}>
              Add family
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-3 pb-3">
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-3">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <p className="text-xs text-slate-600">Add family members to get started</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-3 px-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{householdName || 'Household'}</p>
          <Button variant="link" className="text-xs p-0 h-auto text-sky-blue" onClick={() => navigate('/profiles')}>
            View all
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3">
        <div className="grid grid-cols-3 gap-3">
          {householdMembers.map((member) => (
            <div
              key={member.id}
              className="flex flex-col items-center gap-2 cursor-pointer hover:bg-slate-50 rounded-lg p-2 transition-colors"
              onClick={() => navigate(`/Contacts/${member.id}`)}
            >
              <Avatar className="w-12 h-12">
                {memberAvatars[member.linked_user_id] && (
                  <AvatarImage src={memberAvatars[member.linked_user_id]} alt={member.name} className="object-cover" />
                )}
                <AvatarFallback
                  className="font-semibold text-sm"
                  style={member.color ? { backgroundColor: member.color, color: '#fff' } : undefined}
                >
                  {getInitials(member.name)}
                </AvatarFallback>
              </Avatar>
              <p className="text-xs font-medium text-slate-900 truncate w-full text-center">
                {(member.name || member.email).split(' ')[0]}
              </p>
            </div>
          ))}
          {[...childProfiles]
            .sort((a, b) => (activityScores[b.id] || 0) - (activityScores[a.id] || 0))
            .slice(0, 6)
            .map((child) => {
              const displayName = child.display_name || child.child_name || `${child.first_name || ''} ${child.last_name || ''}`.trim();
              const pendingCount = pendingCounts[child.id] || 0;
              return (
                <div
                  key={child.id}
                  className="flex flex-col items-center gap-2 cursor-pointer hover:bg-slate-50 rounded-lg p-2 transition-colors"
                  onClick={() => navigate(`/Contacts/family/${child.id}`)}
                >
                  <div className="relative">
                    <Avatar className="w-12 h-12">
                      {child.avatar_url && !child.avatar_url.startsWith('color:') && (
                        <AvatarImage src={child.avatar_url} alt={displayName} className="object-cover" />
                      )}
                      <AvatarFallback className="bg-blue-100 text-blue-600 font-semibold text-sm">
                        {getInitials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                    {pendingCount > 0 && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-[10px] font-bold">
                          {pendingCount > 9 ? '9+' : pendingCount}
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-medium text-slate-900 truncate w-full text-center">
                    {displayName.split(' ')[0]}
                  </p>
                </div>
              );
            })}
        </div>
      </CardContent>
    </Card>
  );
}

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
  const { activeProfile, selectChildAsParent } = useProfile();
  const [childProfiles, setChildProfiles] = useState([]);
  const [householdMembers, setHouseholdMembers] = useState([]);
  const [householdName, setHouseholdName] = useState('');
  const [pendingCounts, setPendingCounts] = useState({});
  const [activityScores, setActivityScores] = useState({});
  const [memberAvatars, setMemberAvatars] = useState({});
  const [loading, setLoading] = useState(true);
  const [hoveredPersonName, setHoveredPersonName] = useState(null);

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

      // Build a fallback avatar lookup for children who also appear as household contacts
      const childAvatarByUserId = {};
      (children || []).forEach(c => {
        if (c.user_id && c.avatar_url && !c.avatar_url.startsWith('color:') && !c.avatar_url.startsWith('icon:')) {
          childAvatarByUserId[c.user_id] = c.avatar_url;
        }
      });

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

      const { data: members } = await supabase
        .from('contacts')
        .select('id, name, email, group_name, linked_user_id, color')
        .eq('profile_id', profileId)
        .eq('connection_status', 'connected')
        .not('linked_user_id', 'is', null);

      const childUserIds = new Set((children || []).map(c => c.user_id).filter(Boolean));
      const seenUserIds = new Set();
      const filteredMembers = (members || [])
        .filter(m => !currentUser || m.linked_user_id !== currentUser.id)
        .filter(m => {
          if (!m.linked_user_id) return true;
          // If this contact is actually a child profile, exclude from members list
          if (childUserIds.has(m.linked_user_id)) return false;
          if (seenUserIds.has(m.linked_user_id)) return false;
          seenUserIds.add(m.linked_user_id);
          return true;
        });

      setHouseholdMembers(filteredMembers);

      const linkedUserIds = filteredMembers
        .map(m => m.linked_user_id)
        .filter(Boolean);
      if (linkedUserIds.length > 0) {
        const { data: settingsRows } = await supabase
          .from('user_settings')
          .select('id, avatar_url')
          .in('id', linkedUserIds);
        const avatarMap = {};
        (settingsRows || []).forEach(row => {
          const url = (row.avatar_url && !row.avatar_url.startsWith('color:') && !row.avatar_url.startsWith('icon:'))
            ? row.avatar_url
            : childAvatarByUserId[row.id];
          if (url) avatarMap[row.id] = url;
        });
        // Also add any children whose user_id wasn't returned in user_settings rows
        linkedUserIds.forEach(uid => {
          if (!avatarMap[uid] && childAvatarByUserId[uid]) {
            avatarMap[uid] = childAvatarByUserId[uid];
          }
        });
        setMemberAvatars(avatarMap);

        // Compute activity scores for household members based on recent journal entries and budgets
        await Promise.all(linkedUserIds.map(async (uid) => {
          const [jeResult, budgetResult] = await Promise.all([
            supabase
              .from('journal_entries')
              .select('*', { count: 'exact', head: true })
              .eq('profile_id', profileId)
              .eq('created_by_user_id', uid)
              .gte('created_at', sevenDaysAgo),
            supabase
              .from('budgets')
              .select('*', { count: 'exact', head: true })
              .eq('profile_id', profileId)
              .eq('created_by_user_id', uid)
              .gte('created_at', sevenDaysAgo),
          ]);

          const jeCount = jeResult.count || 0;
          const budgetCount = budgetResult.count || 0;
          scores[uid] = jeCount * 3 + budgetCount * 2;
        }));
        setActivityScores(scores);
      }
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

  const seenMemberUserIds = new Set(
    householdMembers.map(m => m.linked_user_id).filter(Boolean)
  );

  return (
    <Card
      className="shadow-sm border-slate-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
      onClick={() => navigate('/profiles')}
    >
      <CardHeader className="pb-2 pt-3 px-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{householdName || 'Household'}</p>
          <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
            {hoveredPersonName ? `View ${hoveredPersonName}'s profile →` : 'View all profiles →'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3">
        <div className="grid grid-cols-3 gap-3">
          {[
            ...householdMembers.map(m => ({
              type: 'member',
              key: m.id,
              name: (m.name || m.email).split(' ')[0],
              fullName: m.name || m.email,
              avatarUrl: memberAvatars[m.linked_user_id],
              score: activityScores[m.linked_user_id] || 0,
              pendingCount: 0,
              onClick: (e) => { e.stopPropagation(); navigate(`/Contacts/${m.id}`); },
            })),
            ...childProfiles
              .filter(c => !c.user_id || !seenMemberUserIds.has(c.user_id))
              .map(c => ({
                type: 'child',
                key: c.id,
                name: (c.display_name || c.child_name || `${c.first_name || ''} ${c.last_name || ''}`.trim()).split(' ')[0],
                fullName: c.display_name || c.child_name || `${c.first_name || ''} ${c.last_name || ''}`.trim(),
                avatarUrl: c.avatar_url && !c.avatar_url.startsWith('color:') && !c.avatar_url.startsWith('icon:') ? c.avatar_url : null,
                score: activityScores[c.id] || 0,
                pendingCount: pendingCounts[c.id] || 0,
                onClick: (e) => {
                  e.stopPropagation();
                  selectChildAsParent({
                    id: c.owned_by_profile_id || c.parent_profile_id,
                    child_profile_id: c.id,
                    is_child_profile: true,
                    child_name: c.child_name,
                    display_name: c.display_name || c.child_name,
                    parent_profile_id: c.parent_profile_id,
                    owned_by_profile_id: c.owned_by_profile_id,
                    points_balance: c.points_balance || 0,
                    stars_balance: c.stars_balance || 0,
                    cash_balance: c.cash_balance || 0,
                    daily_spending_limit: c.daily_spending_limit,
                    weekly_spending_limit: c.weekly_spending_limit,
                    monthly_spending_limit: c.monthly_spending_limit,
                    date_of_birth: c.date_of_birth,
                    avatar_url: c.avatar_url,
                    first_name: c.first_name,
                    last_name: c.last_name,
                    role: 'child',
                  });
                },
              })),
          ]
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map((person) => (
              <div
                key={person.key}
                className="flex flex-col items-center gap-2 cursor-pointer hover:bg-slate-50 rounded-lg p-2 transition-colors"
                onClick={person.onClick}
                onMouseEnter={() => setHoveredPersonName(person.name)}
                onMouseLeave={() => setHoveredPersonName(null)}
              >
                <div className="relative">
                  <Avatar className="w-12 h-12">
                    {person.avatarUrl && !person.avatarUrl.startsWith('color:') && (
                      <AvatarImage src={person.avatarUrl} alt={person.fullName} className="object-cover" />
                    )}
                    <AvatarFallback className="bg-blue-100 text-blue-600 font-semibold text-sm">
                      {getInitials(person.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  {person.pendingCount > 0 && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-white text-[10px] font-bold">
                        {person.pendingCount > 9 ? '9+' : person.pendingCount}
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-slate-900 truncate w-full text-center">
                  {person.name}
                </p>
              </div>
            ))}
        </div>
      </CardContent>
    </Card>
  );
}

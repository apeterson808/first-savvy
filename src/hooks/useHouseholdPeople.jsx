import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/contexts/AuthContext';

export function useHouseholdPeople(profileId, options = {}) {
  const { user, userProfile } = useAuth();

  return useQuery({
    queryKey: ['household-people', profileId, user?.id, userProfile?.display_name, userProfile?.first_name],
    queryFn: async () => {
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', profileId)
        .in('role', ['owner', 'member', 'co_owner']);
      if (!memberships) return { owner: null, member: null };

      const fetchPerson = async (userId, fallback = null) => {
        if (!userId) return null;
        const { data } = await supabase
          .from('user_settings')
          .select('display_name, first_name, last_name, avatar_url')
          .eq('id', userId)
          .maybeSingle();
        const displayName = data?.display_name ?? fallback?.display_name;
        const firstName = data?.first_name ?? fallback?.first_name;
        const lastName = data?.last_name ?? fallback?.last_name;
        if (!data && !fallback) return null;
        return {
          userId,
          name: displayName || `${firstName || ''} ${lastName || ''}`.trim() || 'You',
          firstName: firstName || null,
          lastName: lastName || null,
          avatarUrl: data?.avatar_url ?? fallback?.avatar_url ?? null,
        };
      };

      const ownerEntry = memberships.find(m => m.role === 'owner');
      const memberEntry = memberships.find(m => m.role === 'member' || m.role === 'co_owner');
      const currentUserFallback = ownerEntry?.user_id === user?.id ? (userProfile || { display_name: 'You' }) : null;
      const [owner, member] = await Promise.all([
        fetchPerson(ownerEntry?.user_id, currentUserFallback),
        fetchPerson(memberEntry?.user_id),
      ]);
      return { owner, member };
    },
    enabled: !!profileId && (options.enabled !== false),
  });
}

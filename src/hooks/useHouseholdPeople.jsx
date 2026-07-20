import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';

export function useHouseholdPeople(profileId, options = {}) {
  return useQuery({
    queryKey: ['household-people', profileId],
    queryFn: async () => {
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', profileId)
        .in('role', ['owner', 'member', 'co_owner']);
      if (!memberships) return { owner: null, member: null };

      const fetchPerson = async (userId) => {
        if (!userId) return null;
        const { data } = await supabase
          .from('user_settings')
          .select('display_name, first_name, last_name, avatar_url')
          .eq('id', userId)
          .maybeSingle();
        if (!data) return null;
        return {
          name: data.display_name || `${data.first_name || ''} ${data.last_name || ''}`.trim() || null,
          firstName: data.first_name || null,
          lastName: data.last_name || null,
          avatarUrl: data.avatar_url || null,
        };
      };

      const ownerEntry = memberships.find(m => m.role === 'owner');
      const memberEntry = memberships.find(m => m.role === 'member' || m.role === 'co_owner');
      const [owner, member] = await Promise.all([
        fetchPerson(ownerEntry?.user_id),
        fetchPerson(memberEntry?.user_id),
      ]);
      return { owner, member };
    },
    enabled: !!profileId && (options.enabled !== false),
  });
}

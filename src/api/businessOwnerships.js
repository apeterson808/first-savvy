import { supabase } from './supabaseClient';

export const businessOwnershipsAPI = {
  async listWhereOwner(profileId) {
    const { data, error } = await supabase
      .from('business_ownerships')
      .select('*, business_profile:business_profile_id(id, display_name, profile_type)')
      .eq('household_profile_id', profileId);
    if (error) throw error;
    return data || [];
  },

  async replaceAll(businessProfileId, ownerships) {
    const { error: deleteError } = await supabase
      .from('business_ownerships')
      .delete()
      .eq('business_profile_id', businessProfileId);
    if (deleteError) throw deleteError;

    if (ownerships.length === 0) return [];

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const rows = ownerships.map(o => ({
      ...o,
      business_profile_id: businessProfileId,
      created_by_user_id: user.id,
    }));

    const { data, error } = await supabase
      .from('business_ownerships')
      .insert(rows)
      .select();
    if (error) throw error;
    return data || [];
  },

  computeEffectiveOwnership(allOwnerships, userProfileId) {
    const result = {};

    const ownersByBusiness = {};
    allOwnerships.forEach(o => {
      const biz = o.business_profile_id;
      if (!ownersByBusiness[biz]) ownersByBusiness[biz] = [];
      ownersByBusiness[biz].push(o);
    });

    const directOwnerships = allOwnerships.filter(
      o => o.owner_type === 'profile' && o.household_profile_id === userProfileId
    );

    directOwnerships.forEach(o => {
      result[o.business_profile_id] = (result[o.business_profile_id] || 0) + o.ownership_percentage;
    });

    allOwnerships.forEach(o => {
      if (o.owner_type === 'business' && o.owner_business_profile_id) {
        const parentPct = result[o.owner_business_profile_id];
        if (parentPct != null) {
          const effective = (parentPct / 100) * o.ownership_percentage;
          result[o.business_profile_id] = (result[o.business_profile_id] || 0) + effective;
        }
      }
    });

    return result;
  },
};

import { supabase } from './supabaseClient';

export const businessOwnershipsAPI = {
  async listForBusiness(businessProfileId) {
    const { data, error } = await supabase
      .from('business_ownerships')
      .select('*')
      .eq('business_profile_id', businessProfileId)
      .order('ownership_percentage', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async listWhereOwner(profileId) {
    const { data, error } = await supabase
      .from('business_ownerships')
      .select('*, business_profile:business_profile_id(id, display_name, profile_type)')
      .eq('household_profile_id', profileId);
    if (error) throw error;
    return data || [];
  },

  async create(ownership) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { data, error } = await supabase
      .from('business_ownerships')
      .insert({ ...ownership, created_by_user_id: user.id })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, fields) {
    const { data, error } = await supabase
      .from('business_ownerships')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase
      .from('business_ownerships')
      .delete()
      .eq('id', id);
    if (error) throw error;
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

  // Walk the ownership chain to compute effective ownership percentage for a given user
  // Returns a map of businessProfileId -> effective ownership percentage
  computeEffectiveOwnership(allOwnerships, userProfileId) {
    const result = {};

    // Build adjacency: business -> its owners
    const ownersByBusiness = {};
    allOwnerships.forEach(o => {
      const biz = o.business_profile_id;
      if (!ownersByBusiness[biz]) ownersByBusiness[biz] = [];
      ownersByBusiness[biz].push(o);
    });

    // Find all businesses the user directly owns
    const directOwnerships = allOwnerships.filter(
      o => o.owner_type === 'profile' && o.household_profile_id === userProfileId
    );

    directOwnerships.forEach(o => {
      result[o.business_profile_id] = (result[o.business_profile_id] || 0) + o.ownership_percentage;
    });

    // Propagate through holding companies (one level for now — deep recursion not needed in practice)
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

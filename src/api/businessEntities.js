import { supabase } from './supabaseClient';

export const businessEntitiesAPI = {
  async getByProfileId(profileId) {
    const { data, error } = await supabase
      .from('business_entities')
      .select('*')
      .eq('profile_id', profileId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async upsert(profileId, fields) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('business_entities')
      .upsert({
        profile_id: profileId,
        user_id: user.id,
        ...fields,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'profile_id' })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteByProfileId(profileId) {
    const { error } = await supabase
      .from('business_entities')
      .delete()
      .eq('profile_id', profileId);
    if (error) throw error;
  },
};

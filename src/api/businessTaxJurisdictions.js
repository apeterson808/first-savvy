import { supabase } from './supabaseClient';

export const businessTaxJurisdictionsAPI = {
  async listForBusiness(businessProfileId) {
    const { data, error } = await supabase
      .from('business_tax_jurisdictions')
      .select('*')
      .eq('business_profile_id', businessProfileId)
      .order('is_formation_state', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async upsertJurisdiction(businessProfileId, state, fields) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('business_tax_jurisdictions')
      .upsert({
        business_profile_id: businessProfileId,
        user_id: user.id,
        state,
        ...fields,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'business_profile_id,state' })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async removeJurisdiction(id) {
    const { error } = await supabase
      .from('business_tax_jurisdictions')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },

  async replaceAll(businessProfileId, jurisdictions) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { error: deleteError } = await supabase
      .from('business_tax_jurisdictions')
      .delete()
      .eq('business_profile_id', businessProfileId);
    if (deleteError) throw deleteError;

    if (jurisdictions.length === 0) return [];

    const rows = jurisdictions.map(j => ({
      ...j,
      business_profile_id: businessProfileId,
      user_id: user.id,
    }));

    const { data, error } = await supabase
      .from('business_tax_jurisdictions')
      .insert(rows)
      .select();
    if (error) throw error;
    return data || [];
  },
};

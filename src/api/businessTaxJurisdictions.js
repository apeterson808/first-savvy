import { supabase } from './supabaseClient';

export const businessTaxJurisdictionsAPI = {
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

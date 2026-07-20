import { supabase } from './supabaseClient';

export const householdInvitationsAPI = {
  async getReceived() {
    const { data, error } = await supabase
      .from('household_invitations')
      .select(`
        *,
        inviter_profile:inviter_profile_id(id, display_name, profile_type, household_name)
      `)
      .eq('invitee_user_id', (await supabase.auth.getUser()).data.user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async accept(invitationId) {
    const { data, error } = await supabase.rpc('accept_household_invitation', {
      p_invitation_id: invitationId,
    });
    if (error) throw error;
    return data;
  },

  async decline(invitationId) {
    const { data, error } = await supabase.rpc('decline_household_invitation', {
      p_invitation_id: invitationId,
    });
    if (error) throw error;
    return data;
  },
};

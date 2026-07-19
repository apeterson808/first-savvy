import { supabase } from './supabaseClient';

export const householdInvitationsAPI = {
  async create({ inviterProfileId, inviteeUserId, contactId, relationshipType, canViewHouseholdData, inviterCanViewInviteeData, permissionsPayload }) {
    const { data, error } = await supabase
      .from('household_invitations')
      .insert({
        inviter_profile_id: inviterProfileId,
        inviter_user_id: (await supabase.auth.getUser()).data.user.id,
        invitee_user_id: inviteeUserId,
        contact_id: contactId,
        relationship_type: relationshipType,
        can_view_household_data: canViewHouseholdData,
        inviter_can_view_invitee_data: inviterCanViewInviteeData,
        permissions_payload: permissionsPayload || null,
        status: 'pending',
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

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

  async getSent() {
    const { data, error } = await supabase
      .from('household_invitations')
      .select(`
        *,
        invitee_profile:invitee_profile_id(id, display_name)
      `)
      .eq('inviter_user_id', (await supabase.auth.getUser()).data.user.id)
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

  async cancel(invitationId) {
    const { data, error } = await supabase.rpc('cancel_household_invitation', {
      p_invitation_id: invitationId,
    });
    if (error) throw error;
    return data;
  },
};

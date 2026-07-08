import { supabase } from './supabaseClient';

export const contactInvitationsAPI = {
  async listForContact(contactId) {
    const { data, error } = await supabase
      .from('contact_invitations')
      .select('*')
      .eq('contact_id', contactId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async sendInvite({ contactId, email, phone }) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('contact_invitations')
      .insert({
        contact_id: contactId,
        invited_by_user_id: user.id,
        invited_email: email || null,
        invited_phone: phone || null,
        status: 'pending',
      })
      .select()
      .single();
    if (error) throw error;

    // Update the contact's merge_status to invite_sent
    await supabase
      .from('contacts')
      .update({ merge_status: 'invite_sent' })
      .eq('id', contactId);

    return data;
  },

  async cancelInvite(invitationId) {
    const { error } = await supabase
      .from('contact_invitations')
      .update({ status: 'cancelled' })
      .eq('id', invitationId);
    if (error) throw error;
  },

  async acceptByToken(token) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase.rpc('accept_contact_invitation', {
      p_token: token,
      p_user_id: user.id,
    });
    if (error) throw error;
    return data;
  },

  // Called on login/signup to auto-link any existing contacts matching the user's email
  async autoLinkByEmail(email, userId) {
    if (!email || !userId) return [];

    const { data: matchingContacts, error } = await supabase
      .from('contacts')
      .select('id')
      .eq('email', email.toLowerCase())
      .is('linked_user_id', null);

    if (error || !matchingContacts || matchingContacts.length === 0) return [];

    const ids = matchingContacts.map(c => c.id);
    await supabase
      .from('contacts')
      .update({ linked_user_id: userId, merge_status: 'linked' })
      .in('id', ids);

    // Also accept any pending invitations for this email
    await supabase
      .from('contact_invitations')
      .update({ status: 'accepted', accepted_at: new Date().toISOString(), accepted_by_user_id: userId })
      .eq('invited_email', email.toLowerCase())
      .eq('status', 'pending');

    return ids;
  },
};

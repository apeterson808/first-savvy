import { supabase } from './supabaseClient';

export async function getAccountWithLinks(accountId, accountType, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const { data: account, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', accountId)
    .eq('profile_id', profileId)
    .single();

  if (error && error.code !== 'PGRST116') throw error;

  return {
    account: account ? { ...account, entityType: accountType } : null,
    linkedAccounts: [],
  };
}

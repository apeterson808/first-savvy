import { supabase } from './supabaseClient';

export async function getMyReferralCode() {
  const { data, error } = await supabase.rpc('get_or_create_my_referral_code');
  if (error) throw error;
  return data;
}

export function buildReferralLink(code) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/login?tab=signup&ref=${code}`;
}

export async function getMyReferrals() {
  const { data, error } = await supabase.rpc('get_my_referrals');
  if (error) throw error;
  return data || [];
}

export async function claimReferral(code) {
  const { data, error } = await supabase.rpc('claim_referral', { p_referral_code: code });
  if (error) throw error;
  return data;
}

export async function adminListReferralsForUser(userId) {
  const { data, error } = await supabase.rpc('admin_list_referrals_for_user', { p_user_id: userId });
  if (error) throw error;
  return data || [];
}

export async function adminGetReferrerForUser(userId) {
  const { data, error } = await supabase.rpc('admin_get_referrer_for_user', { p_user_id: userId });
  if (error) throw error;
  return data && data.length > 0 ? data[0] : null;
}

export async function adminGetReferralStats() {
  const { data, error } = await supabase.rpc('admin_get_referral_stats');
  if (error) throw error;
  return data && data.length > 0 ? data[0] : null;
}

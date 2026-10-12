import { supabase } from './supabaseClient.js';

export const beyondMonthlyAPI = {
  async getSummary(profileId) {
    const { data, error } = await supabase.rpc('savings_get_summary', { p_profile_id: profileId });
    if (error) throw error;
    return data;
  },

  async getConfig(profileId) {
    const { data, error } = await supabase
      .from('savings_config')
      .select('*')
      .eq('profile_id', profileId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async setup(profileId, savingsAccountId, emergencyTarget) {
    const { data, error } = await supabase.rpc('savings_setup', {
      p_profile_id: profileId,
      p_savings_account_id: savingsAccountId,
      p_emergency_target: emergencyTarget,
      p_existing_balance: 0,
    });
    if (error) throw error;
    return data;
  },

  async listBuckets(profileId) {
    const { data, error } = await supabase
      .from('savings_buckets')
      .select('*')
      .eq('profile_id', profileId)
      .order('sort_order');
    if (error) throw error;
    return data || [];
  },

  async createBucket(profileId, bucket) {
    const { data, error } = await supabase
      .from('savings_buckets')
      .insert({ ...bucket, profile_id: profileId })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateBucket(id, updates) {
    const { data, error } = await supabase
      .from('savings_buckets')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteBucket(profileId, bucketId, moveTo = 'emergency', targetBucketId = null) {
    const { data, error } = await supabase.rpc('savings_delete_bucket', {
      p_profile_id: profileId,
      p_bucket_id: bucketId,
      p_move_to: moveTo,
      p_target_bucket_id: targetBucketId,
    });
    if (error) throw error;
    return data;
  },

  async listEntries(profileId, bucketId = null) {
    let query = supabase
      .from('savings_bucket_entries')
      .select('*')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });
    if (bucketId) {
      query = query.eq('bucket_id', bucketId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getTransferStatus(profileId) {
    const { data, error } = await supabase.rpc('savings_get_transfer_status', { p_profile_id: profileId });
    if (error) throw error;
    return data;
  },

  async updateEmergencyTarget(profileId, target) {
    const { error } = await supabase
      .from('savings_config')
      .update({ emergency_target: target })
      .eq('profile_id', profileId);
    if (error) throw error;
  },

  async updateSurplusThreshold(profileId, pct) {
    const { error } = await supabase
      .from('savings_config')
      .update({ surplus_threshold_pct: pct })
      .eq('profile_id', profileId);
    if (error) throw error;
  },

  async listEntriesForBucket(profileId, bucketId) {
    const { data, error } = await supabase
      .from('savings_bucket_entries')
      .select('*')
      .eq('profile_id', profileId)
      .eq('bucket_id', bucketId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async getSavingsAccountBalance(profileId, accountId) {
    const { data, error } = await supabase
      .from('user_chart_of_accounts')
      .select('current_balance')
      .eq('profile_id', profileId)
      .eq('id', accountId)
      .maybeSingle();
    if (error) throw error;
    return parseFloat(data?.current_balance || 0);
  },

  async processTransaction(transactionId) {
    const { error } = await supabase.rpc('savings_process_transaction', { p_transaction_id: transactionId });
    if (error) throw error;
  },

  async reverseTransaction(transactionId) {
    const { error } = await supabase.rpc('savings_reverse_transaction', { p_transaction_id: transactionId });
    if (error) throw error;
  },

  async move(profileId, fromBucketId, toBucketId, amount) {
    const { data, error } = await supabase.rpc('savings_move', {
      p_profile_id: profileId,
      p_from_bucket_id: fromBucketId,
      p_to_bucket_id: toBucketId,
      p_amount: amount,
    });
    if (error) throw error;
    return data;
  },

  async setBucketAccount(profileId, bucketId, savingsAccountId) {
    const { data, error } = await supabase.rpc('savings_set_bucket_account', {
      p_profile_id: profileId,
      p_bucket_id: bucketId,
      p_savings_account_id: savingsAccountId,
    });
    if (error) throw error;
    return data;
  },
};

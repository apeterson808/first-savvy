import { supabase } from './supabaseClient';
import { toast } from 'sonner';

export const findTransferMatches = async (transactionId, profileId) => {
  const { data, error } = await supabase.rpc('find_transfer_matches', {
    p_transaction_id: transactionId,
    p_profile_id: profileId
  });

  if (error) throw error;
  return data || [];
};

const autoMatchTransfersRpc = async (profileId, minConfidence = 90) => {
  const { data, error } = await supabase.rpc('auto_match_transfers', {
    p_profile_id: profileId,
    p_min_confidence: minConfidence
  });

  if (error) throw error;
  return data?.[0] || { matched_count: 0, suggestion_count: 0 };
};

export const refreshMatches = async (profileId) => {
  const result = await autoMatchTransfersRpc(profileId, 90);

  if (result.matched_count > 0) {
    toast.success(`Automatically matched ${result.matched_count} transfer pair${result.matched_count > 1 ? 's' : ''}`);
  }

  if (result.suggestion_count > 0) {
    toast.info(`Found ${result.suggestion_count} potential match${result.suggestion_count > 1 ? 'es' : ''} for manual review`);
  }

  if (result.matched_count === 0 && result.suggestion_count === 0) {
    toast.info('No new transfer matches found');
  }

  return result;
};

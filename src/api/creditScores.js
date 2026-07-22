import { supabase } from './supabaseClient';

export const getLatestCreditScore = async (userId) => {
  const { data, error } = await supabase
    .from('credit_scores')
    .select('*')
    .eq('user_id', userId)
    .order('report_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const getCreditScoreHistory = async (userId, limit = 50) => {
  const { data, error } = await supabase
    .from('credit_scores')
    .select('*')
    .eq('user_id', userId)
    .order('report_date', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
};

export const addCreditScore = async (userId, entry) => {
  const { data, error } = await supabase
    .from('credit_scores')
    .insert({
      user_id: userId,
      score: entry.score,
      credit_utilization: entry.credit_utilization ?? null,
      report_date: entry.report_date,
      source: entry.source || null,
      notes: entry.notes || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateCreditScore = async (id, updates) => {
  const { data, error } = await supabase
    .from('credit_scores')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteCreditScore = async (id) => {
  const { error } = await supabase
    .from('credit_scores')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

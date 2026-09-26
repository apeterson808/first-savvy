import { supabase } from './supabaseClient';

export async function getAccessLevel() {
  const { data, error } = await supabase.rpc('get_current_user_access_level');
  if (error) throw error;
  return data;
}

export async function adminListUsers() {
  const { data, error } = await supabase.rpc('admin_list_users');
  if (error) throw error;
  return data || [];
}

export async function adminUpdateUserAccessLevel(targetUserId, newLevel) {
  const { error } = await supabase.rpc('admin_update_user_access_level', {
    p_target_user_id: targetUserId,
    p_new_level: newLevel,
  });
  if (error) throw error;
}

export async function adminGetUserStats() {
  const { data, error } = await supabase.rpc('admin_get_user_stats');
  if (error) throw error;
  return data;
}

export async function adminGetSystemHealth() {
  const { data, error } = await supabase.rpc('admin_get_system_health');
  if (error) throw error;
  return data || [];
}

export async function adminGetReferralStats() {
  const { data, error } = await supabase.rpc('admin_get_referral_stats');
  if (error) throw error;
  return data && data.length > 0 ? data[0] : null;
}

export async function adminGetCoaTemplates() {
  const { data, error } = await supabase
    .from('chart_of_accounts')
    .select('account_number, section, account_type, sub_type, default_display_name, entity_types, is_bridge, is_contra, is_custodial_eligible, is_register_account, status, notes, sort_order, tax_line_mapping_sole_prop, tax_line_mapping_s_corp, tax_line_mapping_partnership, tax_line_mapping_c_corp, tax_line_mapping_personal, needs_cpa_review')
    .order('account_number');
  if (error) throw error;
  return data || [];
}

export async function adminGetAccountTemplates() {
  const { data, error } = await supabase
    .from('account_templates')
    .select('id, account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order, default_icon, default_color, status, tax_line_mapping_sole_prop, tax_line_mapping_s_corp, tax_line_mapping_partnership, tax_line_mapping_c_corp, tax_line_mapping_personal, deductible_pct, needs_cpa_review')
    .order('account_number')
    .order('sub_order', { nullsFirst: false });
  if (error) throw error;
  return data || [];
}

export async function adminCreateAccountTemplate(template) {
  const { data, error } = await supabase
    .from('account_templates')
    .insert({
      account_number: template.account_number,
      sub_order: template.sub_order,
      tier: template.tier || 'library',
      default_display_name: template.default_display_name,
      entity_types: template.entity_types || ['personal'],
      notes: template.notes || null,
      sort_order: template.sort_order || 0,
      default_icon: template.default_icon || null,
      default_color: template.default_color || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function adminUpdateAccountTemplate(id, updates) {
  const { data, error } = await supabase
    .from('account_templates')
    .update({
      sub_order: updates.sub_order,
      tier: updates.tier,
      default_display_name: updates.default_display_name,
      entity_types: updates.entity_types,
      notes: updates.notes,
      sort_order: updates.sort_order,
      default_icon: updates.default_icon || null,
      default_color: updates.default_color || null,
      status: updates.status || 'current',
      tax_line_mapping_sole_prop: updates.tax_line_mapping_sole_prop || null,
      tax_line_mapping_s_corp: updates.tax_line_mapping_s_corp || null,
      tax_line_mapping_partnership: updates.tax_line_mapping_partnership || null,
      tax_line_mapping_c_corp: updates.tax_line_mapping_c_corp || null,
      tax_line_mapping_personal: updates.tax_line_mapping_personal || null,
      deductible_pct: updates.deductible_pct ?? null,
      needs_cpa_review: updates.needs_cpa_review || false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select();
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Permission denied: your account does not have admin access to update account templates.');
  }
  return data[0];
}

export async function adminCheckTemplateCanDelete(id) {
  const { data, error } = await supabase
    .rpc('check_template_can_delete', { p_template_id: id });
  if (error) throw error;
  return data?.[0] || { can_delete: false, reference_count: 0 };
}

export async function adminDeleteAccountTemplate(id) {
  const { error } = await supabase
    .from('account_templates')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function adminPreviewTemplateBackfill() {
  const { data, error } = await supabase
    .rpc('preview_template_backfill');
  if (error) throw error;
  return data || [];
}

export async function adminExecuteTemplateBackfill() {
  const { data, error } = await supabase
    .rpc('execute_template_backfill');
  if (error) throw error;
  return data?.[0] || { updated_count: 0, skipped_unmatched: 0, skipped_ambiguous: 0 };
}

export async function adminUpdateCoaTemplate(accountNumber, updates) {
  const { data, error } = await supabase
    .from('chart_of_accounts')
    .update({
      default_display_name: updates.default_display_name,
      account_type: updates.account_type,
      sub_type: updates.sub_type,
      notes: updates.notes,
      entity_types: updates.entity_types,
      is_bridge: updates.is_bridge,
      is_contra: updates.is_contra || false,
      is_custodial_eligible: updates.is_custodial_eligible || false,
      is_register_account: updates.is_register_account || false,
      tax_line_mapping_sole_prop: updates.tax_line_mapping_sole_prop || null,
      tax_line_mapping_s_corp: updates.tax_line_mapping_s_corp || null,
      tax_line_mapping_partnership: updates.tax_line_mapping_partnership || null,
      tax_line_mapping_c_corp: updates.tax_line_mapping_c_corp || null,
      tax_line_mapping_personal: updates.tax_line_mapping_personal || null,
      needs_cpa_review: updates.needs_cpa_review || false,
      updated_at: new Date().toISOString(),
    })
    .eq('account_number', accountNumber)
    .select();
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Permission denied: your account does not have admin access to update chart of accounts.');
  }
  return data[0];
}

export async function adminGetUserDetail(userId) {
  const { data, error } = await supabase.rpc('admin_get_user_detail', {
    p_user_id: userId,
  });
  if (error) throw error;
  return data && data.length > 0 ? data[0] : null;
}

export async function adminDeleteUser(userId) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-account`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ userId }),
    }
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  return response.json();
}

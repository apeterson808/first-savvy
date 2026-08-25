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

export async function adminGetCoaTemplates() {
  const { data, error } = await supabase
    .from('chart_of_accounts')
    .select('account_number, base_accounting_type, detail_type, default_display_name, is_visible_personal, is_visible_business, default_personal_budget_tag, developer_notes, sort_order')
    .order('account_number');
  if (error) throw error;
  return data || [];
}

export async function adminUpdateCoaTemplate(account) {
  const { error } = await supabase.rpc('admin_update_coa_template', {
    p_account_number: account.account_number,
    p_display_name: account.display_name,
    p_account_type: account.account_type,
    p_account_detail: account.account_detail,
    p_class: account.class,
    p_icon: account.icon || 'Circle',
    p_color: account.color || '#64748b',
  });
  if (error) throw error;
}

export async function adminDeleteCoaTemplate(accountNumber) {
  const { error } = await supabase.rpc('admin_delete_coa_template', {
    p_account_number: accountNumber,
  });
  if (error) throw error;
}

export async function adminPushCoaToExistingUsers() {
  const { data, error } = await supabase.rpc('admin_push_coa_to_existing_users');
  if (error) throw error;
  return data;
}

export async function adminDeleteUser(userId) {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-account`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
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

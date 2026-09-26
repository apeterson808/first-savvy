import { supabase } from './supabaseClient';
import { activateTemplateAccount, getUserChartOfAccounts } from './chartOfAccounts';

async function ensureRootActivated(profileId, accountNumber, accountClass) {
  const accounts = await getUserChartOfAccounts(profileId, { class: accountClass });
  const existing = accounts.find(a => a.account_number === accountNumber && !a.parent_id && !a.parent_account_id);
  if (existing) return existing.id;
  return await activateTemplateAccount(profileId, accountNumber, {});
}

async function getNextNonTemplateSubOrder(profileId, accountNumber) {
  const { data: templates } = await supabase
    .from('account_templates')
    .select('sub_order')
    .eq('account_number', accountNumber)
    .order('sub_order', { ascending: false })
    .limit(1);
  const maxTemplateSubOrder = templates?.[0]?.sub_order || 0;

  const { data: userAccounts } = await supabase
    .from('user_chart_of_accounts')
    .select('sub_account_order')
    .eq('profile_id', profileId)
    .eq('account_number', accountNumber)
    .order('sub_account_order', { ascending: false })
    .limit(1);
  const maxUserSubOrder = userAccounts?.[0]?.sub_account_order || 0;

  return Math.max(maxTemplateSubOrder, maxUserSubOrder) + 1;
}

export async function createVehicleAsset(vehicleData, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const rootAccountId = await ensureRootActivated(profileId, 1500, 'asset');
  const customSubOrder = await getNextNonTemplateSubOrder(profileId, 1500);

  const accountId = await activateTemplateAccount(profileId, 1500, {
    templateId: null,
    displayName: vehicleData.name,
    initialBalance: vehicleData.estimatedValue || 0,
    subAccountOrder: customSubOrder,
    parentAccountId: rootAccountId,
  });

  await supabase
    .from('user_chart_of_accounts')
    .update({ is_user_created: true })
    .eq('id', accountId);

  if (vehicleData.estimatedValue && vehicleData.estimatedValue !== 0) {
    try {
      await supabase.rpc('create_opening_balance_journal_entry', {
        p_profile_id: profileId,
        p_user_id: user.id,
        p_account_id: accountId,
        p_opening_balance: vehicleData.estimatedValue,
        p_opening_date: new Date().toISOString().split('T')[0],
        p_account_name: vehicleData.name,
        p_account_class: 'asset',
      });
    } catch (journalError) {
    }
  }

  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', accountId)
    .single();
  if (error) throw error;

  if (vehicleData.year || vehicleData.make || vehicleData.model || vehicleData.vin) {
    await supabase
      .from('user_chart_of_accounts')
      .update({
        notes: JSON.stringify({
          year: vehicleData.year,
          make: vehicleData.make,
          model: vehicleData.model,
          vehicleType: vehicleData.vehicleType,
          vin: vehicleData.vin,
        }),
        owner_tag: vehicleData.owner_tag || 'household',
        acquired_before_marriage: vehicleData.acquired_before_marriage || false,
        is_custodial: vehicleData.is_custodial || false,
      })
      .eq('id', accountId);
  }

  return data;
}

export async function createAutoLoan(loanData, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const rootAccountId = await ensureRootActivated(profileId, 2250, 'liability');
  const customSubOrder = await getNextNonTemplateSubOrder(profileId, 2250);

  const accountId = await activateTemplateAccount(profileId, 2250, {
    templateId: null,
    displayName: loanData.name || `${loanData.lenderName} Auto Loan`,
    initialBalance: loanData.currentBalance || 0,
    institutionName: loanData.lenderName || null,
    subAccountOrder: customSubOrder,
    parentAccountId: rootAccountId,
  });

  await supabase
    .from('user_chart_of_accounts')
    .update({ is_user_created: true })
    .eq('id', accountId);

  if (loanData.currentBalance && loanData.currentBalance !== 0) {
    try {
      await supabase.rpc('create_opening_balance_journal_entry', {
        p_profile_id: profileId,
        p_user_id: user.id,
        p_account_id: accountId,
        p_opening_balance: loanData.currentBalance,
        p_opening_date: new Date().toISOString().split('T')[0],
        p_account_name: loanData.name || `${loanData.lenderName} Auto Loan`,
        p_account_class: 'liability',
      });
    } catch (journalError) {
    }
  }

  await supabase
    .from('user_chart_of_accounts')
    .update({
      interest_rate: loanData.interestRate || null,
      original_amount: loanData.originalAmount || loanData.currentBalance,
      start_date: loanData.startDate || null,
      monthly_payment: loanData.monthlyPayment || null,
      payment_due_date: loanData.paymentDueDate || null,
      owner_tag: loanData.owner_tag || 'household',
      acquired_before_marriage: loanData.acquired_before_marriage || false,
      is_custodial: loanData.is_custodial || false,
    })
    .eq('id', accountId);

  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', accountId)
    .single();
  if (error) throw error;

  return data;
}

export async function createAssetLiabilityLink(assetId, liabilityId, profileId, relationshipType = 'secures') {
  return { success: true };
}

export async function createVehicleWithLoan(vehicleData, loanData, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  try {
    const vehicle = await createVehicleAsset(vehicleData, profileId);
    const loan = await createAutoLoan(loanData, profileId);

    return { vehicle, loan };
  } catch (error) {
    throw error;
  }
}

export async function unlinkAssetLiability(assetId, liabilityId, profileId) {
  return true;
}

export async function getAssetWithLinks(assetId, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const { data: asset, error: assetError } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', assetId)
    .eq('profile_id', profileId)
    .single();

  if (assetError) throw assetError;

  return {
    ...asset,
    linkedLiabilities: [],
  };
}

export async function getLiabilityWithLinks(liabilityId, profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const { data: liability, error: liabilityError } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', liabilityId)
    .eq('profile_id', profileId)
    .single();

  if (liabilityError) throw liabilityError;

  return {
    ...liability,
    linkedAssets: [],
  };
}

export async function getUnlinkedAssets(profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('profile_id', profileId)
    .eq('account_detail', 'fixed_asset_vehicle');

  if (error) throw error;
  return data || [];
}

export async function getUnlinkedAutoLoans(profileId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');
  if (!profileId) throw new Error('Profile ID is required');

  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('profile_id', profileId)
    .eq('account_detail', 'auto_loan');

  if (error) throw error;
  return data || [];
}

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

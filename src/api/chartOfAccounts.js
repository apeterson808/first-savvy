import { supabase } from './supabaseClient';

export const getChartOfAccountsTemplates = async () => {
  const { data, error } = await supabase
    .from('chart_of_accounts_templates')
    .select('*')
    .order('class, sort_order, account_number');

  if (error) throw error;
  return data;
};

export const getUserChartOfAccounts = async (profileId, filters = {}) => {
  let query = supabase
    .from('user_chart_of_accounts')
    .select(`
      *
    `)
    .eq('profile_id', profileId);

  if (filters.class) {
    query = query.eq('class', filters.class);
  }

  if (filters.accountType) {
    query = query.eq('account_type', filters.accountType);
  }

  if (filters.isActive !== undefined) {
    query = query.eq('is_active', filters.isActive);
  }

  if (filters.isUserCreated !== undefined) {
    query = query.eq('is_user_created', filters.isUserCreated);
  }

  query = query.order('account_number');

  const { data, error } = await query;

  if (error) throw error;

  if (!data) return [];

  const templateNumbers = [...new Set(data.map(acc => acc.template_account_number).filter(Boolean))];

  let templates = [];
  if (templateNumbers.length > 0) {
    const { data: templateData, error: templateError } = await supabase
      .from('chart_of_accounts_templates')
      .select('account_number, is_editable')
      .in('account_number', templateNumbers);

    if (!templateError && templateData) {
      templates = templateData;
    }
  }

  return data.map(account => {
    const template = templates.find(t => t.account_number === account.template_account_number);
    return {
      ...account,
      is_editable: template?.is_editable ?? true
    };
  });
};

export const getHouseholdChartOfAccounts = async (classFilter = null) => {
  let query = supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('is_active', true)
    .eq('household_visibility', 'shared');

  if (classFilter) {
    query = query.eq('class', classFilter);
  }

  query = query.order('account_number');

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
};

export const updateHouseholdName = async (profileId, name) => {
  const { error } = await supabase
    .from('profiles')
    .update({ household_name: name || null })
    .eq('id', profileId);

  if (error) throw error;
};

export const getUserChartOfAccountsHierarchy = async (profileId, classFilter = null, showInactive = false) => {
  const filters = classFilter ? { class: classFilter } : {};

  if (showInactive) {
    filters.isActive = undefined;
  }

  const accounts = await getUserChartOfAccounts(profileId, filters);

  const classOrder = ['asset', 'liability', 'equity', 'income', 'expense'];
  const classLabels = {
    'asset': 'Assets',
    'liability': 'Liabilities',
    'equity': 'Equity',
    'income': 'Income',
    'expense': 'Expenses'
  };

  const grouped = {};

  accounts.forEach(account => {
    const classKey = account.class || 'other';
    const typeKey = account.account_type || 'uncategorized';

    if (!grouped[classKey]) {
      grouped[classKey] = {};
    }

    if (!grouped[classKey][typeKey]) {
      grouped[classKey][typeKey] = [];
    }

    grouped[classKey][typeKey].push({
      ...account,
      displayName: getDisplayName(account),
      level: 3
    });
  });

  const hierarchyArray = [];

  classOrder.forEach(classKey => {
    if (!grouped[classKey] || Object.keys(grouped[classKey]).length === 0) {
      return;
    }

    const typeChildren = [];

    Object.entries(grouped[classKey])
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([typeName, accountList]) => {
        typeChildren.push({
          id: `${classKey}-${typeName}`,
          displayName: typeName.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
          account_type: typeName,
          class: classKey,
          level: 2,
          is_active: true,
          children: accountList.sort((a, b) => a.account_number - b.account_number)
        });
      });

    hierarchyArray.push({
      id: classKey,
      displayName: classLabels[classKey] || classKey,
      class: classKey,
      level: 1,
      is_active: true,
      children: typeChildren
    });
  });

  return hierarchyArray;
};

export const getChartAccountById = async (accountId) => {
  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('id', accountId)
    .maybeSingle();

  if (error) throw error;

  if (!data) return null;

  let is_editable = true;
  if (data.template_account_number) {
    const { data: template } = await supabase
      .from('chart_of_accounts_templates')
      .select('is_editable')
      .eq('account_number', data.template_account_number)
      .maybeSingle();

    if (template) {
      is_editable = template.is_editable ?? true;
    }
  }

  return {
    ...data,
    is_editable
  };
};

export const getChartAccountByNumber = async (profileId, accountNumber) => {
  const { data, error} = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('profile_id', profileId)
    .eq('account_number', accountNumber)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const createUserIncomeCategory = async (profileId, categoryData) => {
  const { data, error } = await supabase.rpc('add_user_income_category', {
    p_user_id: profileId,
    p_category_name: categoryData.name,
    p_account_detail: categoryData.accountDetail || 'earned_income',
    p_account_number: categoryData.accountNumber || null,
    p_icon: categoryData.icon || null,
    p_color: categoryData.color || null
  });

  if (error) throw error;
  return data;
};

export const createUserExpenseCategory = async (profileId, categoryData) => {
  const { data, error } = await supabase.rpc('add_user_expense_category', {
    p_user_id: profileId,
    p_category_name: categoryData.name,
    p_account_detail: categoryData.accountDetail || 'shopping',
    p_account_number: categoryData.accountNumber || null,
    p_icon: categoryData.icon || null,
    p_color: categoryData.color || null
  });

  if (error) throw error;
  return data;
};

export const updateAccountDisplayName = async (accountId, newDisplayName) => {
  const { error } = await supabase.rpc('update_account_display_name', {
    p_bank_account_id: accountId,
    p_new_display_name: newDisplayName
  });

  if (error) throw error;
};

export const updateAccountNumber = async (accountId, newAccountNumber) => {
  const { error } = await supabase.rpc('update_account_number', {
    p_bank_account_id: accountId,
    p_new_account_number: newAccountNumber
  });

  if (error) throw error;
};

export const getNextAvailableAccountNumber = async (profileId, accountType) => {
  const { data, error } = await supabase.rpc('get_next_available_account_number', {
    p_profile_id: profileId,
    p_account_type: accountType
  });

  if (error) throw error;
  return data;
};

export const toggleAccountActive = async (accountId, isActive) => {
  const { error } = await supabase
    .from('user_chart_of_accounts')
    .update({ is_active: isActive })
    .eq('id', accountId);

  if (error) throw error;
};

export const deleteUserCreatedAccount = async (accountId) => {
  const account = await getChartAccountById(accountId);

  if (!account.is_user_created) {
    throw new Error('Only user-created accounts can be deleted');
  }

  const { error } = await supabase
    .from('user_chart_of_accounts')
    .delete()
    .eq('id', accountId);

  if (error) throw error;
};

export const updateAccountIconColor = async (accountId, icon, color) => {
  const { error } = await supabase
    .from('user_chart_of_accounts')
    .update({
      icon: icon || null,
      color: color || null
    })
    .eq('id', accountId);

  if (error) throw error;
};

export const getIncomeAccounts = async (profileId) => {
  return getUserChartOfAccounts(profileId, { class: 'income' });
};

export const getExpenseAccounts = async (profileId) => {
  return getUserChartOfAccounts(profileId, { class: 'expense' });
};

export const getAssetAccounts = async (profileId) => {
  return getUserChartOfAccounts(profileId, { class: 'asset', isActive: true });
};

export const getLiabilityAccounts = async (profileId) => {
  return getUserChartOfAccounts(profileId, { class: 'liability', isActive: true });
};

export const getEquityAccounts = async (profileId) => {
  return getUserChartOfAccounts(profileId, { class: 'equity', isActive: true });
};

export const getAccountNumberRanges = async (classValue) => {
  const accounts = await supabase
    .from('chart_of_accounts_templates')
    .select('account_number')
    .eq('class', classValue)
    .order('account_number');

  if (accounts.error) throw accounts.error;

  if (!accounts.data || accounts.data.length === 0) {
    return { start: null, end: null };
  }

  const numbers = accounts.data.map(a => a.account_number);
  return {
    start: Math.min(...numbers),
    end: Math.max(...numbers)
  };
};

export const getDisplayName = (account) => {
  if (!account) return 'Unnamed Account';

  return account.display_name ||
         account.name ||
         account.account_detail ||
         'Unnamed Account';
};

export const getFullDisplayName = (account) => {
  const displayName = getDisplayName(account);
  return `${account.account_number} - ${displayName}`;
};

export const activateTemplateAccount = async (profileId, templateAccountNumber, options = {}) => {
  const { data, error } = await supabase.rpc('activate_template_account', {
    p_profile_id: profileId,
    p_template_account_number: templateAccountNumber,
    p_custom_display_name: options.displayName || options.customDisplayName || null,
    p_initial_balance: options.initialBalance || null,
    p_institution_name: options.institutionName || null,
    p_account_number_last4: options.accountNumberLast4 || null,
    p_opening_balance_date: options.openingBalanceDate || null
  });

  if (error) throw error;
  return data;
};

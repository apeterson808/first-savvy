import { supabase } from './supabaseClient';

export const getChartOfAccountsTemplates = async () => {
  const { data, error } = await supabase
    .from('chart_of_accounts')
    .select('*')
    .order('sort_order')
    .order('account_number');

  if (error) throw error;
  return data;
};

export const getAccountTemplatesLibrary = async (entityType = 'personal', profileId = null) => {
  const { data: roots, error: rootsError } = await supabase
    .from('chart_of_accounts')
    .select('account_number, section, account_type, sub_type, default_display_name, entity_types, is_bridge, is_custodial_eligible, default_icon, default_color, status')
    .order('sort_order')
    .order('account_number');

  if (rootsError) throw rootsError;

  const { data: templates, error: templatesError } = await supabase
    .from('account_templates')
    .select('id, account_number, sub_order, tier, default_display_name, entity_types, default_icon, default_color, status')
    .order('account_number')
    .order('sub_order');

  if (templatesError) throw templatesError;

  let showRentalPropertyExpenses = true;
  if (entityType === 'personal' && profileId) {
    const [{ data: profileData }, { data: userAccounts }] = await Promise.all([
      supabase.from('profiles').select('owns_rental_property').eq('id', profileId).maybeSingle(),
      supabase.from('user_chart_of_accounts').select('account_number, sub_account_order').eq('profile_id', profileId),
    ]);
    const hasRentalAsset = (userAccounts || []).some(a => a.account_number === 1400 && (a.sub_account_order || 1) === 2);
    const hasRentalIncome = (userAccounts || []).some(a => a.account_number === 7920);
    showRentalPropertyExpenses = hasRentalAsset || hasRentalIncome || profileData?.owns_rental_property === true;
  }

  const { data: taxLines, error: taxError } = await supabase
    .from('v_account_tax_lines')
    .select('*');

  if (taxError) throw taxError;

  const taxMap = new Map();
  (taxLines || []).forEach(tl => {
    taxMap.set(`${tl.account_number}-${tl.sub_order ?? 'root'}`, tl);
  });

  const filteredRoots = (roots || []).filter(r =>
    r.entity_types && r.entity_types.includes(entityType) &&
    r.status !== 'retired' &&
    !(r.account_number === 9990 && !showRentalPropertyExpenses)
  );

  const filteredTemplates = (templates || []).filter(t =>
    t.entity_types && t.entity_types.includes(entityType) &&
    t.status !== 'retired' &&
    !(t.account_number === 9990 && !showRentalPropertyExpenses)
  );

  const library = filteredRoots.map(root => {
    const rootTemplates = filteredTemplates.filter(t => t.account_number === root.account_number);
    const rootTax = taxMap.get(`${root.account_number}-root`) || {};
    return {
      ...root,
      tax_line_sole_prop: rootTax.tax_line_sole_prop || null,
      tax_line_s_corp: rootTax.tax_line_s_corp || null,
      tax_line_partnership: rootTax.tax_line_partnership || null,
      tax_line_c_corp: rootTax.tax_line_c_corp || null,
      tax_line_personal: rootTax.tax_line_personal || null,
      templates: rootTemplates.map(t => {
        const subTax = taxMap.get(`${t.account_number}-${t.sub_order}`);
        return {
          ...t,
          tax_line_sole_prop: subTax?.tax_line_sole_prop || rootTax.tax_line_sole_prop || null,
          tax_line_s_corp: subTax?.tax_line_s_corp || rootTax.tax_line_s_corp || null,
          tax_line_partnership: subTax?.tax_line_partnership || rootTax.tax_line_partnership || null,
          tax_line_c_corp: subTax?.tax_line_c_corp || rootTax.tax_line_c_corp || null,
          tax_line_personal: subTax?.tax_line_personal || rootTax.tax_line_personal || null,
          deductible_pct: subTax?.deductible_pct ?? null,
          is_override_sole_prop: subTax?.is_override_sole_prop || false,
          is_override_s_corp: subTax?.is_override_s_corp || false,
          is_override_partnership: subTax?.is_override_partnership || false,
          is_override_c_corp: subTax?.is_override_c_corp || false,
          is_override_personal: subTax?.is_override_personal || false,
        };
      }),
    };
  });

  return library;
};

export const getUserChartOfAccounts = async (profileId, filters = {}) => {
  const { data, error } = await supabase
    .rpc('get_profile_chart_of_accounts', { p_profile_id: profileId });

  if (error) throw error;
  if (!data) return [];

  let result = data;

  if (filters.class) {
    result = result.filter(acc => acc.class === filters.class);
  }

  if (filters.accountType) {
    result = result.filter(acc => acc.account_type === filters.accountType);
  }

  if (filters.isActive !== undefined) {
    result = result.filter(acc => acc.is_active === filters.isActive);
  }

  if (filters.isUserCreated !== undefined) {
    result = result.filter(acc => acc.is_user_created === filters.isUserCreated);
  }

  return result.sort((a, b) => a.account_number - b.account_number);
};

export const getHouseholdChartOfAccounts = async (classFilter = null) => {
  let query = supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('is_active', true);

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
    'asset': 'Asset',
    'liability': 'Liability',
    'equity': 'Equity',
    'income': 'Income',
    'expense': 'Expense'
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

  const { data: master } = await supabase
    .from('chart_of_accounts')
    .select('*')
    .eq('account_number', data.account_number)
    .maybeSingle();

  return {
    ...data,
    is_editable: !master?.is_system_account,
    section: master?.section || data?.section,
    account_type: master?.account_type || data?.account_type,
    sub_type: master?.sub_type || data?.sub_type,
    default_display_name: master?.default_display_name,
    entity_types: master?.entity_types || ['personal'],
    is_bridge: master?.is_bridge || data?.is_bridge,
    status: master?.status
  };
};

export const getChartAccountByNumber = async (profileId, accountNumber) => {
  const { data, error } = await supabase
    .from('user_chart_of_accounts')
    .select('*')
    .eq('profile_id', profileId)
    .eq('account_number', accountNumber)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const saveUserAccountCustomization = async (accountNumber, customDisplayName, customBudgetTag) => {
  const { error } = await supabase.rpc('save_user_account_customization', {
    p_account_number: accountNumber,
    p_custom_display_name: customDisplayName || null,
    p_custom_budget_tag: customBudgetTag || null
  });

  if (error) throw error;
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

  if (error) {
    if (error.code === '23503' || /restrict/i.test(error.message)) {
      throw new Error('This category has sub-categories linked to it. Remove or reassign them before deleting.');
    }
    throw error;
  }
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

export const getCategoryAccounts = async (profileId, accountClass) => {
  const fetchAll = accountClass === 'all';
  const sections = fetchAll ? ['asset', 'liability', 'equity', 'income', 'expense'] : [accountClass];

  const [userAccountsAll, rootsAll, templatesAll, taxLines] = await Promise.all([
    getUserChartOfAccounts(profileId, fetchAll ? {} : { class: accountClass }),
    Promise.all(sections.map(sec =>
      supabase.from('chart_of_accounts')
        .select('account_number, section, account_type, sub_type, default_display_name, entity_types, default_icon, default_color, status')
        .eq('section', sec)
        .eq('status', 'current')
        .order('sort_order')
        .order('account_number')
        .then(({ data, error }) => { if (error) throw error; return data || []; })
    )).then(results => results.flat()),
    supabase.from('account_templates')
      .select('id, account_number, sub_order, tier, default_display_name, entity_types, default_icon, default_color, status')
      .order('account_number')
      .order('sub_order')
      .then(({ data, error }) => { if (error) throw error; return (data || []).filter(t => t.status !== 'retired'); }),
    supabase.from('v_account_tax_lines')
      .select('*')
      .then(({ data, error }) => { if (error) throw error; return data || []; }),
  ]);

  const userAccounts = userAccountsAll;
  const roots = rootsAll;
  const templates = templatesAll;

  const taxMap = new Map();
  taxLines.forEach(tl => {
    taxMap.set(`${tl.account_number}-${tl.sub_order ?? 'root'}`, tl);
  });

  const userKey = (acc) => `${acc.account_number}-${acc.sub_account_order || 1}`;
  const userMap = new Map();
  userAccounts.forEach(acc => userMap.set(userKey(acc), acc));

  const personalRoots = roots.filter(r => r.entity_types?.includes('personal'));
  const personalTemplates = templates.filter(t => t.entity_types?.includes('personal'));

  const { data: profileData } = await supabase
    .from('profiles')
    .select('owns_rental_property')
    .eq('id', profileId)
    .maybeSingle();

  const hasRentalPropertyAccount = userAccounts.some(a => a.account_number === 1400 && (a.sub_account_order || 1) === 2);
  const hasRentalIncomeAccount = userAccounts.some(a => a.account_number === 7920);
  const ownsRentalProperty = profileData?.owns_rental_property === true;
  const showRentalPropertyExpenses = hasRentalPropertyAccount || hasRentalIncomeAccount || ownsRentalProperty;

  const visibleRoots = showRentalPropertyExpenses
    ? personalRoots
    : personalRoots.filter(r => r.account_number !== 9990);
  const visibleTemplates = showRentalPropertyExpenses
    ? personalTemplates
    : personalTemplates.filter(t => t.account_number !== 9990);

  const merged = [];

  visibleRoots.forEach(root => {
    const rootTax = taxMap.get(`${root.account_number}-root`) || {};
    const rootTemplates = visibleTemplates.filter(t => t.account_number === root.account_number);
    if (rootTemplates.length === 0) {
      const key = `${root.account_number}-1`;
      const existing = userMap.get(key);
      if (existing) {
        merged.push(existing);
      } else {
        merged.push({
          id: `library-${root.account_number}-1`,
          account_number: root.account_number,
          display_name: root.default_display_name,
          class: root.section,
          account_type: root.account_type,
          account_detail: root.sub_type,
          is_active: false,
          is_user_created: false,
          icon: root.default_icon,
          color: root.default_color,
          sub_account_order: 1,
          parent_id: null,
          depth: 1,
          _isLibraryOnly: true,
          _templateId: null,
          tax_line_mapping_sole_prop: rootTax.tax_line_sole_prop || null,
          tax_line_mapping_s_corp: rootTax.tax_line_s_corp || null,
          tax_line_mapping_partnership: rootTax.tax_line_partnership || null,
          tax_line_mapping_c_corp: rootTax.tax_line_c_corp || null,
          tax_line_mapping_personal: rootTax.tax_line_personal || null,
        });
      }
    } else {
      rootTemplates.forEach(tmpl => {
        const subOrder = tmpl.sub_order || 1;
        const key = `${root.account_number}-${subOrder}`;
        const existing = userMap.get(key);
        if (existing) {
          merged.push(existing);
        } else {
          const subTax = taxMap.get(`${root.account_number}-${subOrder}`) || {};
          merged.push({
            id: `library-${root.account_number}-${subOrder}`,
            account_number: root.account_number,
            display_name: tmpl.default_display_name,
            class: root.section,
            account_type: root.account_type,
            account_detail: root.sub_type,
            is_active: false,
            is_user_created: false,
            icon: tmpl.default_icon || root.default_icon,
            color: tmpl.default_color || root.default_color,
            sub_account_order: subOrder,
            parent_id: null,
            depth: 1,
            _isLibraryOnly: true,
            _templateId: tmpl.id,
            tax_line_mapping_sole_prop: subTax.tax_line_sole_prop || rootTax.tax_line_sole_prop || null,
            tax_line_mapping_s_corp: subTax.tax_line_s_corp || rootTax.tax_line_s_corp || null,
            tax_line_mapping_partnership: subTax.tax_line_partnership || rootTax.tax_line_partnership || null,
            tax_line_mapping_c_corp: subTax.tax_line_c_corp || rootTax.tax_line_c_corp || null,
            tax_line_mapping_personal: subTax.tax_line_personal || rootTax.tax_line_personal || null,
            deductible_pct: subTax.deductible_pct ?? null,
          });
        }
      });
    }
  });

  const seenKeys = new Set();
  const deduped = merged.filter(m => {
    const key = `${m.account_number}-${m.sub_account_order || 1}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const activeIdentities = new Set(
    userAccounts.map(acc => `${acc.account_number}:${(getDisplayName(acc) || '').toLowerCase()}`)
  );

  const filtered = deduped.filter(m => {
    if (!m._isLibraryOnly) return true;
    const identity = `${m.account_number}:${(m.display_name || '').toLowerCase()}`;
    return !activeIdentities.has(identity);
  });

  const mergedKeys = new Set(filtered.map(m => `${m.account_number}-${m.sub_account_order || 1}`));
  userAccounts.forEach(acc => {
    const key = userKey(acc);
    if (!mergedKeys.has(key)) {
      mergedKeys.add(key);
      filtered.push(acc);
    }
  });

  return filtered.sort((a, b) => {
    if (a.account_number !== b.account_number) return a.account_number - b.account_number;
    return (a.sub_account_order || 0) - (b.sub_account_order || 0);
  });
};

export const getBudgetedAccountIds = async (profileId) => {
  const { data, error } = await supabase
    .from('budgets')
    .select('chart_account_id, is_active')
    .eq('profile_id', profileId)
    .eq('is_active', true);
  if (error) throw error;
  return new Set((data || []).map(b => b.chart_account_id));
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
  const sectionMap = {
    'asset': 'asset',
    'liability': 'liability',
    'equity': 'equity',
    'income': 'income',
    'expense': 'expense'
  };

  const { data, error } = await supabase
    .from('chart_of_accounts')
    .select('account_number')
    .eq('section', sectionMap[classValue] || classValue)
    .order('account_number');

  if (error) throw error;

  if (!data || data.length === 0) {
    return { start: null, end: null };
  }

  const numbers = data.map(a => a.account_number);
  return {
    start: Math.min(...numbers),
    end: Math.max(...numbers)
  };
};

export const getDisplayName = (account) => {
  if (!account) return 'Unnamed Account';

  return account.effective_display_name ||
         account.user_custom_display_name ||
         account.display_name ||
         account.default_display_name ||
         account.name ||
         account.account_detail ||
         'Unnamed Account';
};

export const getFullDisplayName = (account) => {
  const displayName = getDisplayName(account);
  return `${account.account_number} - ${displayName}`;
};

export const getEffectiveBudgetTag = (account) => {
  if (!account) return null;
  return account.effective_budget_tag ||
         account.user_custom_budget_tag ||
         account.default_personal_budget_tag ||
         null;
};

const _activationCache = new Map();

export const resolveLibraryCategoryId = async (categoryId, profileId) => {
  if (!categoryId || typeof categoryId !== 'string' || !categoryId.startsWith('library-')) {
    return categoryId;
  }
  if (_activationCache.has(categoryId)) {
    return _activationCache.get(categoryId);
  }
  const parts = categoryId.replace('library-', '').split('-');
  const accountNumber = parseInt(parts[0], 10);
  const subOrder = parseInt(parts[1], 10) || 1;
  const allCatAccounts = await getCategoryAccounts(profileId, 'all');
  const account = allCatAccounts.find(a =>
    a._isLibraryOnly &&
    a.account_number === accountNumber &&
    (a.sub_account_order || 1) === subOrder
  );
  if (!account) {
    throw new Error('Could not find category in library');
  }
  const newId = await activateTemplateAccount(profileId, account.account_number, {
    templateId: account._templateId,
    displayName: account.display_name,
    icon: account.icon,
    color: account.color,
    subAccountOrder: account.sub_account_order || 1,
  });
  _activationCache.set(categoryId, newId);
  return newId;
};

export const activateTemplateAccount = async (profileId, templateAccountNumber, options = {}) => {
  const { data, error } = await supabase.rpc('activate_template_account', {
    p_profile_id: profileId,
    p_template_account_number: templateAccountNumber,
    p_custom_display_name: options.displayName || options.customDisplayName || null,
    p_initial_balance: options.initialBalance || null,
    p_institution_name: options.institutionName || null,
    p_account_number_last4: options.accountNumberLast4 || null,
    p_opening_balance_date: options.openingBalanceDate || null,
    p_custom_sub_order: options.customSubOrder || options.subAccountOrder || null,
    p_custom_icon: options.icon || null,
    p_custom_color: options.color || null,
    p_template_id: options.templateId || null,
    p_bank_balance: options.bankBalance ?? null,
    p_parent_account_id: options.parentAccountId || null,
  });

  if (error) throw error;
  return data;
};

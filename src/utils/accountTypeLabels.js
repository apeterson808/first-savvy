export const ACCOUNT_TYPE_LABELS = {
  earned_income: 'Earned Income',
  passive_income: 'Passive Income',
  'Personal Income': 'Personal Income',
  fixed_expenses: 'Fixed Expenses',
  variable_expenses: 'Variable Expenses',
  discretionary_expenses: 'Discretionary Expenses',
  Expense: 'Expenses',
  'Personal Expense': 'Expenses',
  uncategorized: 'Uncategorized'
};

export const ACCOUNT_TYPE_ORDER = {
  earned_income: 1,
  passive_income: 2,
  'Personal Income': 3,
  fixed_expenses: 1,
  variable_expenses: 2,
  discretionary_expenses: 3,
  Expense: 1,
  'Personal Expense': 1,
  uncategorized: 99
};

const TYPE_ALIASES = {
  'Personal Expense': 'Expense',
  'Personal Income': 'earned_income',
};

export function normalizeAccountType(accountType) {
  if (!accountType) return 'uncategorized';
  return TYPE_ALIASES[accountType] || accountType;
}

export function getAccountTypeLabel(accountType) {
  const normalized = normalizeAccountType(accountType);
  return ACCOUNT_TYPE_LABELS[normalized] || accountType || 'Uncategorized';
}

export function getAccountTypeOrder(accountType) {
  const normalized = normalizeAccountType(accountType);
  return ACCOUNT_TYPE_ORDER[normalized] || 99;
}

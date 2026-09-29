// Static configuration for the four-button guided account creation wizard.
// Each sub-choice maps to a template account_number + sub_order (and thus a template ID),
// never to a display name. The dynamic expense list is built from the library at runtime.

export const SECTIONS = [
  {
    value: 'asset',
    label: 'Things I own',
    hint: 'Bank accounts, cash, investments, vehicles, property, and more',
    icon: 'Wallet',
    color: 'emerald',
  },
  {
    value: 'liability',
    label: 'Things I owe',
    hint: 'Credit cards, mortgages, auto loans, student loans, and more',
    icon: 'CreditCard',
    color: 'rose',
  },
  {
    value: 'income',
    label: 'Money coming in',
    hint: 'Paychecks, money from your business, interest, and more',
    icon: 'CircleDollarSign',
    color: 'blue',
  },
  {
    value: 'expense',
    label: 'Money going out',
    hint: 'Housing, food, transportation, shopping, and more',
    icon: 'Receipt',
    color: 'amber',
  },
];

export const HELP_TEXT = 'Has a balance like a bank account or loan? Pick own or owe. A type of spending or income? Pick money coming in or going out.';

// Sub-choices for Things I own (asset)
// Each maps to { accountNumber, subOrder, templateId, section, accountType, detailType }
export const ASSET_CHOICES = [
  {
    key: 'bank_account',
    label: 'Bank account',
    icon: 'Building',
    accountNumber: 1100,
    subType: 'Checking',
    refinement: [
      { label: 'Checking', accountNumber: 1100, subOrder: 1, templateId: 'e799d20f-d73e-4dc5-8b13-faddde0f0851', subType: 'Checking' },
      { label: 'Savings', accountNumber: 1150, subOrder: 1, templateId: '8aa60792-7419-4c08-85a8-5439b358e7e4', subType: 'Savings' },
      { label: 'Money market', accountNumber: 1150, subOrder: 3, templateId: 'a93fb679-eebd-421a-829d-5bd24cd0101f', subType: 'Savings' },
    ],
  },
  {
    key: 'cash',
    label: 'Cash on hand',
    icon: 'Wallet',
    accountNumber: 1000,
    subOrder: 1,
    templateId: '38e23879-b566-468e-98c4-ec5afab2533e',
    subType: 'Cash on Hand',
  },
  {
    key: 'investments',
    label: 'Investments or retirement',
    icon: 'TrendingUp',
    accountNumber: 1200,
    subOrder: 1,
    templateId: '20d72e88-a038-4954-bc18-79723cb7b6c0',
    subType: 'Brokerage',
  },
  {
    key: 'vehicle',
    label: 'A vehicle I own',
    icon: 'Car',
    accountNumber: 1500,
    subOrder: 1,
    templateId: '1f3963a2-b304-47d1-a39e-099134dd4a02',
    subType: 'Vehicle & Valuables',
  },
  {
    key: 'property',
    label: 'A home or property I own',
    icon: 'Home',
    accountNumber: 1400,
    subOrder: 1,
    templateId: '08dcb49d-7875-4edb-8fd4-338213be1dcf',
    subType: 'Real Estate',
  },
  {
    key: 'owed_to_me',
    label: 'Someone owes me money',
    icon: 'HandCoins',
    accountNumber: 1850,
    refinement: [
      { label: 'Expense I\'ll be paid back for', accountNumber: 1850, subOrder: 2, templateId: '0c50318d-e782-49ab-8247-e99c1f18f987', subType: 'Accounts Receivable' },
      { label: 'Money I lent to family or friends', accountNumber: 1850, subOrder: 3, templateId: '03fdc88d-0e3c-4255-90b2-f7ff54bd453a', subType: 'Accounts Receivable' },
    ],
  },
  {
    key: 'other_asset',
    label: 'Something else I own',
    icon: 'Circle',
    accountNumber: 1860,
    subOrder: 1,
    templateId: '26c26783-9db5-41b7-ba5e-353ad9ab635d',
    subType: 'Notes Receivable',
    isCatchAll: true,
  },
];

// Sub-choices for Things I owe (liability)
export const LIABILITY_CHOICES = [
  {
    key: 'credit_card',
    label: 'Credit card',
    icon: 'CreditCard',
    accountNumber: 2000,
    subOrder: 1,
    templateId: '297ba4a2-8307-4a8a-9008-69587b2e2af5',
    subType: 'Credit Card',
  },
  {
    key: 'mortgage',
    label: 'Mortgage',
    icon: 'Home',
    accountNumber: 2100,
    subOrder: 1,
    templateId: 'e3775793-28a9-4b6a-85ad-0132a1df4010',
    subType: 'Mortgage',
    askAddAsset: 'property',
  },
  {
    key: 'auto_loan',
    label: 'Auto loan',
    icon: 'Car',
    accountNumber: 2250,
    subOrder: 1,
    templateId: '2ec554ed-cec8-4848-9e9f-753d2c315553',
    subType: 'Auto Loan',
    askAddAsset: 'vehicle',
  },
  {
    key: 'student_loan',
    label: 'Student loan',
    icon: 'GraduationCap',
    accountNumber: 2200,
    subOrder: 3,
    templateId: '4c83f343-88a8-4bb6-8933-ec49424769c2',
    subType: 'Personal Loan',
  },
  {
    key: 'personal_loan',
    label: 'Personal loan',
    icon: 'HandCoins',
    accountNumber: 2200,
    subOrder: 1,
    templateId: '11fab171-2b62-4ed7-874c-3f6572a5f8e6',
    subType: 'Personal Loan',
  },
  {
    key: 'borrowed_from_person',
    label: 'Money I borrowed from a person',
    icon: 'Handshake',
    accountNumber: 2860,
    subOrder: 1,
    templateId: '98060359-9923-4b12-a9db-1c742f6e284b',
    subType: 'Notes Payable',
  },
  {
    key: 'other_liability',
    label: 'Something else I owe',
    icon: 'Circle',
    accountNumber: 2900,
    subOrder: 1,
    templateId: '42d1da54-a978-4678-bdf2-5f4bcb41e3c2',
    subType: 'Line of Credit',
    isCatchAll: true,
  },
];

// Sub-choices for Money coming in (income)
export const INCOME_CHOICES = [
  {
    key: 'salary',
    label: 'Salary / wages',
    icon: 'DollarSign',
    accountNumber: 7900,
    subOrder: 1,
    templateId: '6e079ad3-5d7f-4d22-add2-00f9999369c6',
    subType: 'Employment Income',
  },
  {
    key: 'business_income',
    label: 'From my business',
    icon: 'Briefcase',
    accountNumber: 3800,
    subOrder: 1,
    templateId: '70743d4f-e87a-4f1f-a218-9da5b1595fb4',
    subType: 'Owner Draw & Distributions',
    section: 'equity',
  },
  {
    key: 'interest_dividends',
    label: 'Interest / dividends',
    icon: 'Percent',
    accountNumber: 7940,
    subOrder: 1,
    templateId: '9efaeabc-0480-4272-9238-f0dc7e73ff79',
    subType: 'Interest Income',
  },
  {
    key: 'other_income',
    label: 'Other income',
    icon: 'Circle',
    accountNumber: 7970,
    subOrder: 1,
    templateId: 'd9090cf3-b298-4ca9-929b-1125dd199e32',
    subType: 'Other Miscellaneous Income',
    isCatchAll: true,
  },
];

// Catch-all template IDs per section (for "Not sure" at the section level)
export const CATCH_ALL_TEMPLATES = {
  asset: { accountNumber: 1860, subOrder: 1, templateId: '26c26783-9db5-41b7-ba5e-353ad9ab635d', subType: 'Notes Receivable' },
  liability: { accountNumber: 2900, subOrder: 1, templateId: '42d1da54-a978-4678-bdf2-5f4bcb41e3c2', subType: 'Line of Credit' },
  income: { accountNumber: 7970, subOrder: 1, templateId: 'd9090cf3-b298-4ca9-929b-1125dd199e32', subType: 'Other Miscellaneous Income' },
  expense: { accountNumber: 9999, subOrder: 1, templateId: '538d30cc-ebcd-4bae-93e7-643c629fb3f8', subType: 'Other Expense' },
};

// Special "For my business" expense entry
export const BUSINESS_EXPENSE_CONFIG = {
  reimbursable: {
    accountNumber: 1850,
    subOrder: 2,
    templateId: '0c50318d-e782-49ab-8247-e99c1f18f987',
    subType: 'Accounts Receivable',
    section: 'asset',
  },
  nonReimbursable: {
    accountNumber: 3700,
    subOrder: 1,
    templateId: 'c6e5c9d6-f318-4604-a82a-38bb1aed74e7',
    subType: 'Owner Capital Contributions',
    section: 'equity',
  },
};

// Loan template lookup for linked loan creation from assets
export const LOAN_TEMPLATES = {
  vehicle: { accountNumber: 2250, subOrder: 1, templateId: '2ec554ed-cec8-4848-9e9f-753d2c315553', subType: 'Auto Loan' },
  property: { accountNumber: 2100, subOrder: 1, templateId: 'e3775793-28a9-4b6a-85ad-0132a1df4010', subType: 'Mortgage' },
};

// Asset template lookup for linked asset creation from loans
export const ASSET_TEMPLATES = {
  vehicle: { accountNumber: 1500, subOrder: 1, templateId: '1f3963a2-b304-47d1-a39e-099134dd4a02', subType: 'Vehicle & Valuables' },
  property: { accountNumber: 1400, subOrder: 1, templateId: '08dcb49d-7875-4edb-8fd4-338213be1dcf', subType: 'Real Estate' },
};

export function getSectionChoices(section) {
  switch (section) {
    case 'asset': return ASSET_CHOICES;
    case 'liability': return LIABILITY_CHOICES;
    case 'income': return INCOME_CHOICES;
    case 'expense': return null; // built dynamically
    default: return null;
  }
}

export function getSectionConfig(section) {
  return SECTIONS.find(s => s.value === section) || null;
}

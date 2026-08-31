/**
 * Sample data for the fake Plaid bank-link flow.
 *
 * Three accounts: Chase Checking, Chase Savings, Citi Credit Card.
 * Each account has:
 *   - endingBalanceLastMonth: the account's balance at the end of the prior
 *     month. This becomes the opening balance journal entry when the account
 *     is created, so Savvy's books start from the right place.
 *   - currentBalance: the live bank balance after all imported transactions.
 *     This is stored as bank_balance.
 *   - transactions: two months of activity (this month + last month), imported
 *     as "pending" so the user can categorize them.
 *
 * Transfers between the two Chase bank accounts and credit-card payments from
 * the checking account are included so the user can practice matching.
 */

const INSTITUTIONS = [
  { name: 'Chase', color: '#117ACA', logo: 'C' },
  { name: 'Citi', color: '#003B70', logo: 'C' },
];

const CREDENTIALS = { username: 'demo_user', password: 'demo_pass' };

/**
 * Build dates relative to "today" so the sample data always looks current.
 * Returns ISO date strings (YYYY-MM-DD).
 *
 * dayOffset > 0  → N days ago (this month / recent)
 * dayOffset < 0  → N days in the future (unused but supported)
 */
function dateOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}

/**
 * Last day of the previous calendar month — used as the opening-balance date.
 */
function lastDayOfPrevMonth() {
  const d = new Date();
  d.setDate(0); // last day of previous month
  return d.toISOString().split('T')[0];
}

const ACCOUNTS = {
  Chase: [
    {
      id: 'chase-checking',
      type: 'checking',
      label: 'Checking',
      last4: '1234',
      subtype: 'Checking',
      endingBalanceLastMonth: 5184.00,
      currentBalance: 5151.26,
      creditLimit: null,
    },
    {
      id: 'chase-savings',
      type: 'savings',
      label: 'Savings',
      last4: '5678',
      subtype: 'Savings',
      endingBalanceLastMonth: 11800.00,
      currentBalance: 12841.00,
      creditLimit: null,
    },
  ],
  Citi: [
    {
      id: 'citi-credit',
      type: 'credit_card',
      label: 'Credit Card',
      last4: '9012',
      subtype: 'Credit Card',
      endingBalanceLastMonth: -2697.00,
      currentBalance: -2607.35,
      creditLimit: 10000.00,
    },
  ],
};

/**
 * Transactions for each account.
 *
 * `amount` is signed from the account-holder's perspective:
 *   positive  = money in (deposit / payment received)
 *   negative  = money out (purchase / payment sent / transfer out)
 *
 * `isTransfer` marks inter-account transfers and credit-card payments so the
 * transfer-matching system can pair them.
 *
 * `transferPeer` identifies the counterpart account id so we can set
 * paired_transfer_id after import.
 *
 * `fitid` gives each transaction a stable bank-side id so re-imports don't
 * create duplicates.
 */
function buildTransactions() {
  return {
    'chase-checking': [
      // --- Last month ---
      { date: dateOffset(33), description: 'ACME CORP PAYROLL', amount: 3200.00, fitid: 'chk-lm-1' },
      { date: dateOffset(31), description: 'TRADER JOES', amount: -42.18, fitid: 'chk-lm-2' },
      { date: dateOffset(28), description: 'CITI CARD PAYMENT', amount: -850.00, fitid: 'chk-lm-3', isTransfer: true, transferPeer: 'citi-credit' },
      { date: dateOffset(25), description: 'TRANSFER TO SAVINGS', amount: -500.00, fitid: 'chk-lm-4', isTransfer: true, transferPeer: 'chase-savings' },
      { date: dateOffset(22), description: 'VERIZON WIRELESS', amount: -85.00, fitid: 'chk-lm-5' },
      { date: dateOffset(19), description: 'COSTCO WHOLESALE', amount: -156.32, fitid: 'chk-lm-6' },
      { date: dateOffset(17), description: 'ACME CORP PAYROLL', amount: 3200.00, fitid: 'chk-lm-7' },
      { date: dateOffset(14), description: 'CHEVRON GAS', amount: -48.75, fitid: 'chk-lm-8' },
      { date: dateOffset(10), description: 'COMED ELECTRIC BILL', amount: -124.50, fitid: 'chk-lm-9' },
      { date: dateOffset(6), description: 'AMAZON.COM PURCHASE', amount: -34.99, fitid: 'chk-lm-10' },
      { date: dateOffset(3), description: 'WHOLE FOODS MARKET', amount: -87.43, fitid: 'chk-lm-12' },
      // --- This month ---
      { date: dateOffset(2), description: 'ACME CORP PAYROLL', amount: 3200.00, fitid: 'chk-tm-1' },
      { date: dateOffset(1), description: 'SHELL GAS STATION', amount: -52.10, fitid: 'chk-tm-2' },
      { date: dateOffset(0), description: 'NETFLIX SUBSCRIPTION', amount: -15.49, fitid: 'chk-tm-3' },
    ],
    'chase-savings': [
      // --- Last month ---
      { date: dateOffset(25), description: 'TRANSFER FROM CHECKING', amount: 500.00, fitid: 'sav-lm-1', isTransfer: true, transferPeer: 'chase-checking' },
      { date: dateOffset(20), description: 'INTEREST PAYMENT', amount: 12.83, fitid: 'sav-lm-2' },
      { date: dateOffset(10), description: 'INTEREST PAYMENT', amount: 13.41, fitid: 'sav-lm-3' },
      // --- This month ---
      { date: dateOffset(5), description: 'TRANSFER FROM CHECKING', amount: 500.00, fitid: 'sav-tm-1', isTransfer: true, transferPeer: 'chase-checking' },
      { date: dateOffset(2), description: 'INTEREST PAYMENT', amount: 14.76, fitid: 'sav-tm-2' },
    ],
    'citi-credit': [
      // --- Last month ---
      { date: dateOffset(32), description: 'APPLE STORE PURCHASE', amount: -129.99, fitid: 'cc-lm-1' },
      { date: dateOffset(29), description: 'DOORDASH DELIVERY', amount: -28.45, fitid: 'cc-lm-2' },
      { date: dateOffset(28), description: 'PAYMENT FROM CHECKING', amount: 850.00, fitid: 'cc-lm-3', isTransfer: true, transferPeer: 'chase-checking' },
      { date: dateOffset(24), description: 'AMAZON PRIME', amount: -14.99, fitid: 'cc-lm-4' },
      { date: dateOffset(20), description: 'OLIVE GARDEN', amount: -62.30, fitid: 'cc-lm-5' },
      { date: dateOffset(16), description: 'BEST BUY', amount: -89.99, fitid: 'cc-lm-6' },
      { date: dateOffset(12), description: 'MARRIOTT HOTEL', amount: -245.00, fitid: 'cc-lm-7' },
      { date: dateOffset(8), description: 'COSTCO GAS', amount: -52.40, fitid: 'cc-lm-8' },
      { date: dateOffset(4), description: 'PANERA BREAD', amount: -16.85, fitid: 'cc-lm-9' },
      // --- This month ---
      { date: dateOffset(3), description: 'ADOBE CREATIVE CLOUD', amount: -54.99, fitid: 'cc-tm-1' },
      { date: dateOffset(1), description: 'TARGET ONLINE', amount: -43.21, fitid: 'cc-tm-2' },
      { date: dateOffset(0), description: 'UBER EATS', amount: -22.18, fitid: 'cc-tm-3' },
    ],
  };
}

/**
 * Verify the numbers: endingBalanceLastMonth + sum(transactions) === currentBalance.
 * If this ever fails, the sample data has a typo.
 */
function verifyBalances() {
  const txns = buildTransactions();
  for (const institution of INSTITUTIONS) {
    const accounts = ACCOUNTS[institution.name];
    for (const acc of accounts) {
      const sum = txns[acc.id].reduce((s, t) => s + t.amount, 0);
      const computed = acc.endingBalanceLastMonth + sum;
      const diff = Math.abs(computed - acc.currentBalance);
      if (diff > 0.01) {
        console.warn(
          `[plaidSampleData] Balance mismatch for ${acc.id}: ` +
          `opening ${acc.endingBalanceLastMonth} + txn sum ${sum.toFixed(2)} = ${computed.toFixed(2)} ` +
          `but currentBalance is ${acc.currentBalance.toFixed(2)} (diff ${diff.toFixed(2)})`
        );
      }
    }
  }
}

export {
  INSTITUTIONS,
  CREDENTIALS,
  ACCOUNTS,
  buildTransactions,
  lastDayOfPrevMonth,
  verifyBalances,
};

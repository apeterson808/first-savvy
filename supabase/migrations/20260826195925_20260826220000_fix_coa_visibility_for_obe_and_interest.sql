/*
# Fix COA Visibility: Opening Balance Equity & Interest Income

## Summary
Two accounts are incorrectly scoped to personal-only when they should be visible
on both personal and business profiles, based on standard accounting practice:

1. Account 3000 (Opening Balance Equity) — Used when setting up ANY set of books
   (personal or business). QuickBooks and standard accounting practice use OBE
   for both contexts during initial account setup. Should be PB.

2. Account 4250 (Interest & Bank Income) — Both personal savings accounts and
   business bank accounts earn interest. This is universal income that applies
   to both profile types. Should be PB.

No other accounts need changes — all other visibility flags are correct:
- Personal-only accounts (groceries, dining, personal credit cards, etc.) are correct
- Business-only accounts (payroll, A/R, COGS, marketing, etc.) are correct
- Bridge accounts (3700, 3800) and catch-all pools (4999, 9999) are already PB
- Cash (1000) and Royalties & Affiliate (4300) are already PB and correct
*/

UPDATE chart_of_accounts
SET visible_business = true
WHERE account_number = 3000;

UPDATE chart_of_accounts
SET visible_business = true
WHERE account_number = 4250;

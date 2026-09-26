/*
# Add personal visibility to 5 business accounts

Makes these accounts visible to personal profiles by adding 'personal' to their entity_types array.

## Roots (chart_of_accounts)
- 1860 Notes Receivable (Other Asset) — personal loans to family/friends with promissory notes
- 1960 Prepaid Expenses (Current Asset) — prepaid insurance, annual subscriptions, prepaid services
- 1965 Security Deposits (Other Asset) — apartment/utility deposits, rental property deposits
- 2860 Notes Payable (Long-Term Liability) — personal loans from individuals, not just bank loans
- 2900 Line of Credit (Long-Term Liability) — personal HELOCs, personal lines of credit

## Sub-accounts (account_templates)
- 1860.1 Notes Receivable — adds personal
- 1960.1 Prepaid Expenses — adds personal
- 1965.1 Security Deposits — adds personal
- 2860.1 Notes Payable — adds personal
- 2900.1 Line of Credit — adds personal

## NOT adding personal to:
- 1860.2 Loans to Owners — business-only concept (partnership/s_corp/c_corp)
- 2860.2 SBA Loan — business-only concept (SBA loans are for businesses)

## Notes
- No schema changes, no new tables, no RLS changes
- Only modifies entity_types arrays on existing records
*/

-- Roots: add 'personal' to entity_types
UPDATE chart_of_accounts
SET entity_types = entity_types || ARRAY['personal']::text[]
WHERE account_number IN (1860, 1960, 1965, 2860, 2900)
AND NOT entity_types @> ARRAY['personal']::text[];

-- Sub-accounts: add 'personal' to entity_types (excluding business-only subs)
UPDATE account_templates
SET entity_types = entity_types || ARRAY['personal']::text[]
WHERE (account_number = 1860 AND sub_order = 1)
   OR (account_number = 1960 AND sub_order = 1)
   OR (account_number = 1965 AND sub_order = 1)
   OR (account_number = 2860 AND sub_order = 1)
   OR (account_number = 2900 AND sub_order = 1)
AND NOT entity_types @> ARRAY['personal']::text[];
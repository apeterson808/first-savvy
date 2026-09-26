# Chart of Accounts Fix Plan

## Phase 0: Live Diff — COMPLETE

Compared live database against the master plan. Identified gaps in tax line mappings, entity type assignments, and account structure.

### Done items:
- 6550.2 retired
- 2900.2 retired
- SBA Loan created under 2860
- 9940.11 renamed to "Personal Care & Salon"

## Phase 7: Retired Status & Follow-ups — COMPLETE

- Added `retired` status to account_templates
- Renamed replacement root filter
- Fixed is_bridge column

## Phase 1: Tax Line Corrections — COMPLETE

### 1.1 6400 sub-level tax lines corrected

All five payroll sub-templates now have corrected partnership and c_corp values:

| Sub | Name | Partnership | C-Corp |
|---|---|---|---|
| 6400.1 | Salaries & Wages | Form 1065: Line 9 | Form 1120: Line 13 |
| 6400.2 | Employer Payroll Taxes | Form 1065: Line 14 | Form 1120: Line 17 |
| 6400.3 | Employee Benefits | Form 1065: Line 19 | Form 1120: Line 24 |
| 6400.4 | Officer Compensation | (blank) | Form 1120: Line 12 |
| 6400.5 | Employer Retirement Contributions | Form 1065: Line 18 | Form 1120: Line 23 |

All flagged with `needs_cpa_review = true`.

### 1.2 CPA Review Flag

Added `needs_cpa_review` boolean to both `chart_of_accounts` and `account_templates`. All partnership, c_corp, and personal tax line values are flagged.

### 1.3 v_account_tax_lines View

Updated view to include `needs_cpa_review` and per-column override flags (`is_override_sole_prop`, `is_override_s_corp`, `is_override_partnership`, `is_override_c_corp`, `is_override_personal`). View resolves sub-level overrides against root defaults.

### 1.4 Admin Panel & Library Wiring

- Admin panel fetches `v_account_tax_lines`, displays all 5 entity types in table
- Root edit dialog: all 5 tax line fields + CPA review checkbox
- Sub-template edit dialog: all 5 tax line fields + deductible_pct + CPA review checkbox
- Library and category accounts merge resolved tax lines from view
- CSV export includes all 5 tax line columns + deductible_pct + needs_cpa_review

### 1.5 Test Results

- 6400.2: All 5 tax lines correct, is_override=true, needs_cpa_review=true
- 6300.1: Inherited values correct, is_override=false, deductible_pct=50
- Edit/revert test via SQL: view reflects changes correctly
- Build passes

## Phase 2: Accounting Logic Fixes — COMPLETE

System tables only (chart_of_accounts, account_templates). Never modify real user records.

### Pre-Phase 2: Per-column override flags

Replaced single `is_override` boolean with 5 per-column flags in `v_account_tax_lines`: `is_override_sole_prop`, `is_override_s_corp`, `is_override_partnership`, `is_override_c_corp`, `is_override_personal`. Each flag is true when the sub-template has its own value for that column (not inheriting from root). Updated `chartOfAccounts.js` to use the new per-column flags.

### 2.1 Rename 9900.2 and 9920.3 — DONE

- 9900.2 "Mortgage" → "Mortgage Interest & Escrow" (note: principal portion is a transfer to the liability account)
- 9920.3 "Auto Loan Payment" → "Auto Loan Interest" (note: principal portion is a transfer to the liability account)

### 2.2 Fix 7960.1 note — DONE

Removed "tax refunds" from the note. Added: "Tax refunds post as a negative amount against 9970, not as income." Updated both root (chart_of_accounts) and sub (account_templates).

### 2.3 Personal loan restructuring — DONE

- Created 2200.4 "Loans from Family & Friends" (personal)
- Removed personal from 2800 root and 2800.1 (Accounts Payable now business-only)
- Added personal to 1850 root entity_types
- Created 1850.2 "Reimbursable Expenses" (personal)
- Created 1850.3 "Loans to Family & Friends" (personal)

### 2.4 Bridge account entity restrictions — DONE

- Removed c_corp from 3700 root and 3700.1 (Owner Capital Contributions)
- Removed c_corp from 3800 root
- Restricted 3800.1 "Owner Draw & Distributions" to personal, sole_prop, partnership
- Created 3800.2 "Shareholder Distributions" (s_corp only, note: "Distributions to shareholders. Reduces AAA (3500.2). Not an expense.")

### 2.5 Restrict 8200 Home Office to sole_prop only — DONE

- 8200 root and all subs restricted to sole_prop only
- Note: "Sole proprietors only. Corporations reimburse owners through an accountable plan; partners use unreimbursed partner expenses."

### 2.6 Restrict 7050.2 PTET to partnership and s_corp only — DONE

### 2.7 Remove sole_prop and partnership from 3500 — DONE

- 3500 root and 3500.1 (Retained Earnings) restricted to s_corp, c_corp
- Note: "Sole props and partnerships close profit to 3200 and 3300 respectively."
- 3500.2 (AAA) already s_corp only, no change needed

### 2.8 Add note to 9900.8 — DONE

- 9900.8 Home Improvement note: "Capital improvements add to your home's cost basis (1400) rather than being spending."

### 2.9 Split-transaction flow proposal — DONE

Documented in `docs/split-transaction-proposal.md`. Proposes a loan-payment split flow using the existing `transaction_splits` infrastructure, with a new `loan_split_mappings` system table to map liability accounts to their interest expense counterparts.

### Phase 2 Testing

Created 5 test profiles (one per entity type), seeded them, and verified the library correctly filters accounts by entity_type for all changes in 2.3-2.7:

- **Personal**: Sees 2200.4, 1850.2, 1850.3, 3700.1, 3800.1. Does NOT see 2800, 3500, 8200, 7050. Correct.
- **Sole prop**: Sees 8200, 2800, 3800.1, 7050.1. Does NOT see 3500, 3800.2, 7050.2. Correct.
- **S corp**: Sees 3500, 3500.2 (AAA), 3800.2 (Shareholder Distributions), 7050.2 (PTET). Does NOT see 8200, 3800.1. Correct.
- **C corp**: Sees 3500, 7050.1. Does NOT see 3700, 3800, 8200, 7050.2. Correct.
- **Partnership**: Sees 3800.1, 7050.2 (PTET). Does NOT see 3500, 8200, 3800.2. Correct.

All test profiles deleted after verification. Build passes.

### Phase 2 Report: Real profiles affected

No real profiles hold any accounts affected by 2.3 (2800), 2.4 (3700, 3800), 2.5 (8200), or 2.7 (3500). No transactions reference these accounts either. No admin panel cleanup needed.

### Post-Phase 2: Template cleanup

Permanently deleted 5 retired templates (no user accounts or transactions referenced them, no FK cascades):
- 1250.1 Retirement Account
- 2900.2 SBA Loan
- 6550.2 Mileage Log
- 9900.15 Utilities
- 9940.9 Personal Care

Sub_order gaps left as-is (no renumbering). The `status='retired'` mechanism remains for future use.

### Rule: Delete vs Retire

Delete a template only when no user account references it. If any user account references it, retire it instead. The admin panel enforces this: the Delete action checks for user account references and blocks deletion with a message suggesting Retire when references exist.

Never reuse a sub_order under a root, even after a template is deleted or retired.

ALL PHASES: system tables only. Never modify real user records. New templates are tier 'library' unless stated. Delete-vs-retire rule applies.

=== PHASE 3: Remove overlaps ===
3.1 Rename 9940.10 "Wellness & Spa" to "Spa & Massage".
3.2 Notes:
- 9950.1 Entertainment: "Movies, amusement parks, and other outings. Concerts and ticketed events go to Events & Concerts."
- 9950.3 Streaming: "Video and music streaming services."
- 9950.4 Subscriptions: "Recurring app, membership, and service subscriptions that aren't streaming."
- 9950.11 Digital Media: "One-time purchases of digital movies, music, books, and downloads."
- 6200.1 Utilities: "Electric, gas, water, and trash for the business location. Internet and phone have their own accounts."
- 6000.3 SEO & Marketing Tools: "Tools used mainly for marketing (SEO, email marketing, social scheduling). General business software goes to 6050."
- 6050.1 Software & Subscriptions: "General business software and SaaS. Marketing tools go to 6000.3. Usage-based hosting that directly delivers your product goes to 5400."
- 5400.1 Hosting & Cloud: "Hosting and cloud costs that scale with usage and directly deliver your product. Flat-fee internal tools go to 6050."
3.3 Restrict 2000.1 Primary Credit Card to personal only.
3.4 Restrict 1100.2 Joint Checking to personal only.

=== PHASE 4: Add missing accounts ===
Business roots (all business entity types unless noted):
- 7100 Commissions & Fees (expense). Sch C Line 10, 1120-S Line 20. Note: "Referral fees, broker splits, and sales commissions paid."
- 7250 Rental Property Expenses (expense). Subs: Property Management, Repairs, Insurance, Property Taxes, Mortgage Interest, HOA, Utilities, Supplies. Tax lines blank, needs_cpa_review = true.
- 4650 Rental Income (Business) (income). Tax lines blank, needs_cpa_review = true.
- 4900 Other Income (Business) (income). Subs: Interest Income, Gain on Sale of Assets, Other Income. Tax lines blank, needs_cpa_review = true.
- 4999 Uncategorized Income (Business) (income). Catch-all, should trend to zero.
- 1920 Business Real Estate (asset). Subs: Land (not depreciable), Buildings, Improvements.
- 1985 Accumulated Amortization (asset, is_contra = true, stored negative). Pairs with 1980 and 8100.
Business subs / updates:
- 1200 Brokerage: add all business entity types; add sub "Business Investment Account" (business only).
- 1860: add sub "Loans to Owners" (partnership, s_corp, c_corp).
- 2850: rename root to "Taxes Payable"; rename 2850.1 to "Sales Tax Payable"; add sub "Income Tax Payable" (partnership, s_corp, c_corp).
- 2950: add partnership to root; add sub "Due to Partners" (partnership).
- 6000: add sub "Business Gifts". Note: "Deduction limited to $25 per recipient per year."
- 6150: add sub "Equipment Rental". Sch C Line 20a, 1120-S Line 11.
- 7050: add sub "Penalties & Fines", deductible_pct = 0.
- Update 1970 note: pairs with 1920 Buildings and Improvements (not Land) and 1950.
Personal (entity personal):
- 7900: Bonuses & Commissions
- 7930: Realized Capital Gains
- 7960: Social Security
- 7970: Pension & Annuity; Alimony / Child Support Received; Gifts Received
- 9940: Life Insurance; Disability Insurance; Child Support / Alimony Paid; Legal Fees
- 9900: Umbrella Insurance
- 2200: Buy Now Pay Later
- 1250: SEP IRA; Solo 401(k); 403(b)
- 9970: rename root to "Taxes & Fees"; add Credit Card Interest; Loan Interest; Bank Fees; Late Fees
- 9990 Rental Property Expenses (new personal root). Subs: Mortgage Interest, Property Tax, Insurance, Repairs, Property Management, Utilities, HOA, Supplies. Personal tax lines blank, needs_cpa_review = true. Visible in the library only when the profile has an account from the 1400.2 Rental Property template, OR has 7920 Rental Income, OR has an "I own rental property" setting on. Never match on text.

=== PHASE 5: Notes, formatting, consistency ===
5.1 Fix stale note references:
1970: 9200 -> 8000 | 5100: 8900 -> 6800 | 5350: 8450 -> 6450 | 6200: personal utilities 6100 -> 9900 | 6300: personal entertainment 7000 -> 9950 | 6350: personal insurance 6400 -> 9930/9940 | 6500: personal travel 6900 -> 9950 | 6550: personal vehicle 6300 -> 9920 | 6650: personal education 6700 -> 9940 | 9920: 8550 -> 6550 | 9950: 8300/8500 -> 6300/6500 | 6400: 8450 -> 6450 | 7920: remove "and business".
5.2 9999.1: keep tier 'default'; set icon HelpCircle, color #9ca3af.
5.3 7970 note: "Income that doesn't fit another category, such as prizes, jury duty pay, or one-time payments."
5.4 4800 account_type: 'Income' (stays contra). 1500.2 icon: Gem.
5.5 Remove em dashes from 6300.1 to 6300.4 display names (use colons or parentheses).
5.6 Remove hardcoded rates, limits, and years from display names and notes (6550 mileage rate, 8000 Section 179 limit, etc.). Propose a tax_rates table keyed by year and effective date; don't build it.
5.7 6450 note: "1099-NEC required for payments of $2,000 or more in 2026 and later (previously $600)."
5.8 6300.4 note: "Nondeductible starting 2026 under TCJA Section 274(o). OBBBA added narrow exceptions only."
5.9 D3 (gray sub-account colors): PENDING. Do not apply.

=== PHASE 6: vehiclesAndLoans.js ===
Stop generating random account numbers (1800-1899, 2500-2599). Create user vehicles as children (parent_id) of 1500 and auto loans as children of 2250 using activate_template_account with p_parent_account_id. Don't touch existing user records.

=== PHASE 8: Documentation ===
Write docs/coa-source-of-truth-v5.md from the live DB: number ranges, root counts by section and entity type, equity table by entity, catch-alls, contra accounts (1970, 1985, 3550, 4800), bridge accounts, posting rule (parent user accounts can take transactions; roots never), tax line columns and the v_account_tax_lines fallback, delete-vs-retire rule, changelog from v4.

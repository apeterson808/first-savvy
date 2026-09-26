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

## Phase 3: TBD

Phase 3 content has not been defined yet.

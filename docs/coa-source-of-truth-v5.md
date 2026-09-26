# Chart of Accounts — Source of Truth v5

**Date:** 2026-09-26

---

## Overview

This document is the **live database state** of the chart of accounts as of 2026-09-26. It is generated directly from three database queries against the production database:

1. **`chart_of_accounts`** — root account definitions (103 root accounts)
2. **`account_templates`** — sub-account templates linked to each root (265 templates)
3. **`v_account_tax_lines`** — tax line mappings per template, including deductible percentages and CPA review flags (265 rows)

Every root account and every template is listed below, grouped by section, with its full metadata. Where tax line mappings exist (non-null `tax_line_*` fields), they are included. Where `deductible_pct` is not null, it is included. This is the authoritative reference for the chart of accounts structure.

### Summary

| Metric | Count |
|---|---|
| **Total root accounts** | 103 |
| **Total templates** | 265 |
| **Total tax line rows** | 265 |
| **Tax lines with non-null mapping** | 63 |
| **Tax lines with non-null deductible_pct** | 5 |
| **Tax lines with needs_cpa_review=true** | 28 |

| Section | Root Accounts | Templates |
|---|---|---|
| Assets | 20 | 44 |
| Liabilities | 12 | 22 |
| Equity | 11 | 13 |
| Income | 16 | 30 |
| Expenses | 38 | 150 |
| Cost of Goods Sold | 6 | 6 |
| **Total** | **103** | **265** |

---

## Assets

_20 root accounts, 44 templates_

### 1920 — Business Real Estate

| Field | Value |
|---|---|
| **account_number** | 1920 |
| **display_name** | Business Real Estate |
| **account_type** | Fixed Asset |
| **sub_type** | Business Real Estate |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Root category — ROLLUP ONLY. Business real estate owned by the entity. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Land | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Not depreciable. |  |  |  |  |  |  | false |
| 2 | Buildings | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Depreciable over 39 years (commercial) or 27.5 years (residential). |  |  |  |  |  |  | false |
| 3 | Improvements | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Depreciable improvements to land or buildings. |  |  |  |  |  |  | false |

---

### 1985 — Accumulated Amortization

| Field | Value |
|---|---|
| **account_number** | 1985 |
| **display_name** | Accumulated Amortization |
| **account_type** | Intangible Asset |
| **sub_type** | Accumulated Amortization |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | CONTRA-ASSET: Store as negative value. Pairs with 1980 (Intangible Assets) and 8100 (Amortization Expense). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Accumulated Amortization | library | sole_prop|partnership|s_corp|c_corp | current |  |  | CONTRA-ASSET: Store as negative value. Pairs with 1980 and 8100. |  |  |  |  |  |  | false |

---

### 1000 — Cash on Hand

| Field | Value |
|---|---|
| **account_number** | 1000 |
| **display_name** | Cash on Hand |
| **account_type** | Cash |
| **sub_type** | Cash on Hand |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1000 |
| **notes** | Liquid on-hand cash, Venmo/Apple Pay float, petty cash. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Cash / Petty Cash | library | personal|sole_prop|partnership|s_corp|c_corp | current | Wallet | #AACC96 |  |  |  |  |  |  |  | false |

---

### 1100 — Checking

| Field | Value |
|---|---|
| **account_number** | 1100 |
| **display_name** | Checking |
| **account_type** | Bank Account |
| **sub_type** | Checking |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1100 |
| **notes** | Personal or business checking. Entity type drives the seeded display name. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Checking | library | personal|sole_prop|partnership|s_corp|c_corp | current | Wallet | #52A5CE |  |  |  |  |  |  |  | false |
| 2 | Joint Checking | library | personal | current | Wallet | #52A5CE |  |  |  |  |  |  |  | false |
| 3 | Secondary Checking | library | personal|sole_prop|partnership|s_corp|c_corp | current | Wallet | #52A5CE |  |  |  |  |  |  |  | false |

---

### 1150 — Savings

| Field | Value |
|---|---|
| **account_number** | 1150 |
| **display_name** | Savings |
| **account_type** | Bank Account |
| **sub_type** | Savings |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1150 |
| **notes** | Personal or business savings. Includes HYSA and tax reserve accounts. |

**Templates (4):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Savings | library | personal|sole_prop|partnership|s_corp|c_corp | current | PiggyBank | #B8CEE8 |  |  |  |  |  |  |  | false |
| 2 | Business Tax Reserve | library | sole_prop|partnership|s_corp|c_corp | current | PiggyBank | #B8CEE8 | Reserve account for quarterly estimated taxes. |  |  |  |  |  |  | false |
| 3 | Emergency Fund | library | personal | current | PiggyBank | #B8CEE8 |  |  |  |  |  |  |  | false |
| 4 | Vacation Fund | library | personal | current | PiggyBank | #B8CEE8 |  |  |  |  |  |  |  | false |

---

### 1200 — Brokerage

| Field | Value |
|---|---|
| **account_number** | 1200 |
| **display_name** | Brokerage |
| **account_type** | Investment Account |
| **sub_type** | Brokerage |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1200 |
| **notes** | Taxable investment accounts. Stocks, ETFs, index funds. Capital gains taxable. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Brokerage | library | personal | current | TrendingUp | #AACC96 |  |  |  |  |  |  |  | false |
| 2 | Secondary Brokerage | library | personal | current | TrendingUp | #AACC96 |  |  |  |  |  |  |  | false |
| 3 | Business Investment Account | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | false |

---

### 1250 — Retirement

| Field | Value |
|---|---|
| **account_number** | 1250 |
| **display_name** | Retirement |
| **account_type** | Investment Account |
| **sub_type** | Retirement |
| **entity_types** | personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1250 |
| **notes** | 401(k), IRA, Roth IRA. Tax-advantaged long-term hold; limited early withdrawal. |

**Templates (6):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 401(k) | library | personal | current | Briefcase | #25533F |  |  |  |  |  |  |  | false |
| 3 | Roth IRA | library | personal | current | Briefcase | #25533F |  |  |  |  |  |  |  | false |
| 4 | Traditional IRA | library | personal | current | Briefcase | #25533F |  |  |  |  |  |  |  | false |
| 5 | SEP IRA | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 6 | Solo 401(k) | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 7 | 403(b) | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 1260 — Education & Health Savings

| Field | Value |
|---|---|
| **account_number** | 1260 |
| **display_name** | Education & Health Savings |
| **account_type** | Investment Account |
| **sub_type** | Education & Health Savings |
| **entity_types** | personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1260 |
| **notes** | HSA, FSA, 529 education plans. Different tax treatment from retirement accounts. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | HSA | library | personal | current | PiggyBank | #D3B6D3 |  |  |  |  |  |  |  | false |
| 2 | 529 Education Plan | library | personal | current | PiggyBank | #D3B6D3 |  |  |  |  |  |  |  | false |
| 3 | FSA | library | personal | current | PiggyBank | #D3B6D3 |  |  |  |  |  |  |  | false |

---

### 1270 — Digital Assets

| Field | Value |
|---|---|
| **account_number** | 1270 |
| **display_name** | Digital Assets |
| **account_type** | Investment Account |
| **sub_type** | Digital Assets |
| **entity_types** | personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1270 |
| **notes** | Crypto and digital assets. Taxed per coin lot; separate from brokerage. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Crypto Portfolio | library | personal | current | Bitcoin | #EFCE7B |  |  |  |  |  |  |  | false |

---

### 1400 — Real Estate

| Field | Value |
|---|---|
| **account_number** | 1400 |
| **display_name** | Real Estate |
| **account_type** | Fixed Asset |
| **sub_type** | Real Estate |
| **entity_types** | personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1400 |
| **notes** | Fair market value of personal primary and secondary homes and land. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Residence | library | personal | current | Home | #25533F |  |  |  |  |  |  |  | false |
| 2 | Rental Property | library | personal | current | Home | #25533F |  |  |  |  |  |  |  | false |
| 3 | Vacation Home | library | personal | current | Home | #25533F |  |  |  |  |  |  |  | false |

---

### 1500 — Vehicle & Valuables

| Field | Value |
|---|---|
| **account_number** | 1500 |
| **display_name** | Vehicle & Valuables |
| **account_type** | Fixed Asset |
| **sub_type** | Vehicle & Valuables |
| **entity_types** | personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1500 |
| **notes** | Blue book value of personal vehicles. Collectibles, jewelry, and art at insured value. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Vehicle | library | personal | current | Car | #876029 |  |  |  |  |  |  |  | false |
| 2 | Collectibles & Jewelry | library | personal | current | Gem | #876029 |  |  |  |  |  |  |  | false |
| 3 | Secondary Vehicle | library | personal | current | Car | #876029 |  |  |  |  |  |  |  | false |

---

### 1800 — Undeposited Funds

| Field | Value |
|---|---|
| **account_number** | 1800 |
| **display_name** | Undeposited Funds |
| **account_type** | Current Asset |
| **sub_type** | Undeposited Funds |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1800 |
| **notes** | In-transit funds from Stripe, Square, or PayPal before bank settlement. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Undeposited Funds | library | sole_prop|partnership|s_corp|c_corp | current | Wallet | #52A5CE |  |  |  |  |  |  |  | false |

---

### 1850 — Accounts Receivable

| Field | Value |
|---|---|
| **account_number** | 1850 |
| **display_name** | Accounts Receivable |
| **account_type** | Accounts Receivable |
| **sub_type** | Accounts Receivable |
| **entity_types** | sole_prop|partnership|s_corp|c_corp|personal |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1850 |
| **notes** | Outstanding customer invoices issued but not yet collected. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Accounts Receivable | library | sole_prop|partnership|s_corp|c_corp | current | FileText | #52A5CE |  |  |  |  |  |  |  | false |
| 2 | Reimbursable Expenses | library | personal | current |  |  | Work or business expenses paid personally that will be reimbursed. |  |  |  |  |  |  | false |
| 3 | Loans to Family & Friends | library | personal | current |  |  | Money lent to family or friends. Track repayment terms. |  |  |  |  |  |  | false |

---

### 1860 — Notes Receivable

| Field | Value |
|---|---|
| **account_number** | 1860 |
| **display_name** | Notes Receivable |
| **account_type** | Other Asset |
| **sub_type** | Notes Receivable |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1860 |
| **notes** | Formal promissory notes owed to the business. Short and long term. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Notes Receivable | library | sole_prop|partnership|s_corp|c_corp | current | FileText | #52A5CE |  |  |  |  |  |  |  | false |
| 2 | Loans to Owners | library | partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | false |

---

### 1900 — Inventory

| Field | Value |
|---|---|
| **account_number** | 1900 |
| **display_name** | Inventory |
| **account_type** | Current Asset |
| **sub_type** | Inventory |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1900 |
| **notes** | Raw goods and finished items held for sale. Use FIFO or weighted average cost. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Product Inventory | library | sole_prop|partnership|s_corp|c_corp | current | Package | #D3B6D3 |  |  |  |  |  |  |  | false |

---

### 1950 — Equipment

| Field | Value |
|---|---|
| **account_number** | 1950 |
| **display_name** | Equipment |
| **account_type** | Fixed Asset |
| **sub_type** | Equipment |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1950 |
| **notes** | Depreciable machinery, computers, furniture, and business vehicles. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Business Equipment | library | sole_prop|partnership|s_corp|c_corp | current | Wrench | #876029 |  |  |  |  |  |  |  | false |
| 2 | Vehicles (Business) | library | sole_prop|partnership|s_corp|c_corp | current | Wrench | #876029 |  |  |  |  |  |  |  | false |

---

### 1960 — Prepaid Expenses

| Field | Value |
|---|---|
| **account_number** | 1960 |
| **display_name** | Prepaid Expenses |
| **account_type** | Current Asset |
| **sub_type** | Prepaid Expenses |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1960 |
| **notes** | Insurance, rent, or subscriptions paid in advance. Amortize over the benefit period. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Prepaid Expenses | library | sole_prop|partnership|s_corp|c_corp | current | Calendar | #52A5CE |  |  |  |  |  |  |  | false |

---

### 1965 — Security Deposits

| Field | Value |
|---|---|
| **account_number** | 1965 |
| **display_name** | Security Deposits |
| **account_type** | Other Asset |
| **sub_type** | Security Deposits |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1965 |
| **notes** | Lease deposits and utility deposits held as assets until returned. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Security Deposits | library | sole_prop|partnership|s_corp|c_corp | current | Shield | #52A5CE |  |  |  |  |  |  |  | false |

---

### 1970 — Accumulated Depreciation

| Field | Value |
|---|---|
| **account_number** | 1970 |
| **display_name** | Accumulated Depreciation |
| **account_type** | Fixed Asset |
| **sub_type** | Accumulated Depreciation |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1970 |
| **notes** | CONTRA-ASSET: Store as negative value; auto-subtracts from Equipment (1950) for net book value. Pairs with 1920 Buildings and Improvements (not Land) and 1950. Depreciation expense posts to 8000. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Accumulated Depreciation | library | sole_prop|partnership|s_corp|c_corp | current | TrendingDown | #9ca3af | CONTRA-ASSET: Store as negative value; auto-subtracts from Equipment (1950) for net book value. Pairs with 1920 Buildings and Improvements (not Land) and 1950. Depreciation expense posts to 8000. |  |  |  |  |  |  | false |

---

### 1980 — Intangible Assets

| Field | Value |
|---|---|
| **account_number** | 1980 |
| **display_name** | Intangible Assets |
| **account_type** | Other Asset |
| **sub_type** | Intangible Assets |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | asset |
| **is_bridge** | false |
| **is_custodial_eligible** | true |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 1980 |
| **notes** | Patents, trademarks, domain names, goodwill, and acquired software licenses. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Intangible Assets | library | sole_prop|partnership|s_corp|c_corp | current | Sparkles | #D3B6D3 |  |  |  |  |  |  |  | false |

---

## Liabilities

_12 root accounts, 22 templates_

### 2000 — Credit Card

| Field | Value |
|---|---|
| **account_number** | 2000 |
| **display_name** | Credit Card |
| **account_type** | Credit Card |
| **sub_type** | Credit Card |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2000 |
| **notes** | Personal or business credit card balances. Entity type drives the seeded display name. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Credit Card | library | personal | current | CreditCard | #6D1F42 |  |  |  |  |  |  |  | false |
| 2 | Business Credit Card | library | sole_prop|partnership|s_corp|c_corp | current | CreditCard | #6D1F42 |  |  |  |  |  |  |  | false |
| 3 | Secondary Credit Card | library | personal|sole_prop|partnership|s_corp|c_corp | current | CreditCard | #6D1F42 |  |  |  |  |  |  |  | false |

---

### 2100 — Mortgage

| Field | Value |
|---|---|
| **account_number** | 2100 |
| **display_name** | Mortgage |
| **account_type** | Long-Term Liability |
| **sub_type** | Mortgage |
| **entity_types** | personal |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2100 |
| **notes** | Principal balances owed on consumer real estate. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Primary Mortgage | library | personal | current | Home | #6D1F42 |  |  |  |  |  |  |  | false |
| 2 | Second Mortgage / HELOC | library | personal | current | Home | #6D1F42 |  |  |  |  |  |  |  | false |

---

### 2200 — Personal Loan

| Field | Value |
|---|---|
| **account_number** | 2200 |
| **display_name** | Personal Loan |
| **account_type** | Long-Term Liability |
| **sub_type** | Personal Loan |
| **entity_types** | personal |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2200 |
| **notes** | Student debt, consumer signature loans, and medical payment plans. |

**Templates (5):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Personal Loan | library | personal | current | DollarSign | #876029 |  |  |  |  |  |  |  | false |
| 2 | Medical Payment Plan | library | personal | current | DollarSign | #876029 |  |  |  |  |  |  |  | false |
| 3 | Student Loan | library | personal | current | DollarSign | #876029 |  |  |  |  |  |  |  | false |
| 4 | Loans from Family & Friends | library | personal | current |  |  | Informal loans from family or friends. Track repayment terms and interest if applicable. |  |  |  |  |  |  | false |
| 5 | Buy Now Pay Later | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 2250 — Auto Loan

| Field | Value |
|---|---|
| **account_number** | 2250 |
| **display_name** | Auto Loan |
| **account_type** | Long-Term Liability |
| **sub_type** | Auto Loan |
| **entity_types** | personal |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2250 |
| **notes** | Debt tied to consumer personal vehicles. Match to asset at 1500. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Auto Loan | library | personal | current | Car | #876029 |  |  |  |  |  |  |  | false |

---

### 2750 — Payroll Liabilities

| Field | Value |
|---|---|
| **account_number** | 2750 |
| **display_name** | Payroll Liabilities |
| **account_type** | Current Liability |
| **sub_type** | Payroll Liabilities |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2750 |
| **notes** | Wages earned but not yet paid. Employee benefits withheld awaiting remittance. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Payroll Liabilities | library | sole_prop|partnership|s_corp|c_corp | current | Calculator | #C0392B |  |  |  |  |  |  |  | false |

---

### 2760 — Deferred Revenue

| Field | Value |
|---|---|
| **account_number** | 2760 |
| **display_name** | Deferred Revenue |
| **account_type** | Current Liability |
| **sub_type** | Deferred Revenue |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2760 |
| **notes** | Cash received before services or goods are delivered to the customer. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Deferred Revenue | library | sole_prop|partnership|s_corp|c_corp | current | Receipt | #C0392B |  |  |  |  |  |  |  | false |

---

### 2770 — Accrued Liabilities

| Field | Value |
|---|---|
| **account_number** | 2770 |
| **display_name** | Accrued Liabilities |
| **account_type** | Current Liability |
| **sub_type** | Accrued Liabilities |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2770 |
| **notes** | Expenses incurred but not yet billed or paid (accrued interest, accrued wages, etc.). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Accrued Liabilities | library | sole_prop|partnership|s_corp|c_corp | current | Clock | #C0392B |  |  |  |  |  |  |  | false |

---

### 2800 — Accounts Payable

| Field | Value |
|---|---|
| **account_number** | 2800 |
| **display_name** | Accounts Payable |
| **account_type** | Accounts Payable |
| **sub_type** | Accounts Payable |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2800 |
| **notes** | Outstanding vendor bills received but not yet paid. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Accounts Payable | library | sole_prop|partnership|s_corp|c_corp | current | FileText | #C0392B |  |  |  |  |  |  |  | false |

---

### 2850 — Taxes Payable

| Field | Value |
|---|---|
| **account_number** | 2850 |
| **display_name** | Taxes Payable |
| **account_type** | Current Liability |
| **sub_type** | Taxes Payable |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2850 |
| **notes** | Sales tax collected from customers and owed to the government. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Sales Tax Payable | library | sole_prop|partnership|s_corp|c_corp | current | Percent | #C0392B |  |  |  |  |  |  |  | false |
| 2 | Income Tax Payable | library | partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | false |

---

### 2860 — Notes Payable

| Field | Value |
|---|---|
| **account_number** | 2860 |
| **display_name** | Notes Payable |
| **account_type** | Long-Term Liability |
| **sub_type** | Notes Payable |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2860 |
| **notes** | Formal promissory notes owed by the business. SBA loans, equipment notes. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Notes Payable | library | sole_prop|partnership|s_corp|c_corp | current | FileText | #C0392B |  |  |  |  |  |  |  | false |
| 2 | SBA Loan | library | sole_prop|partnership|s_corp|c_corp | current | CreditCard | #C0392B | Small Business Administration loan payable. |  |  |  |  |  |  | false |

---

### 2900 — Line of Credit

| Field | Value |
|---|---|
| **account_number** | 2900 |
| **display_name** | Line of Credit |
| **account_type** | Long-Term Liability |
| **sub_type** | Line of Credit |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2900 |
| **notes** | Commercial lines of credit, term loans, and revolving credit facilities. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Line of Credit | library | sole_prop|partnership|s_corp|c_corp | current | CreditCard | #C0392B |  |  |  |  |  |  |  | false |

---

### 2950 — Due to Officer / Shareholder

| Field | Value |
|---|---|
| **account_number** | 2950 |
| **display_name** | Due to Officer / Shareholder |
| **account_type** | Current Liability |
| **sub_type** | Due to Officer / Shareholder |
| **entity_types** | partnership|s_corp|c_corp |
| **status** | current |
| **section** | liability |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | true |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 2950 |
| **notes** | Short-term loans from officers or shareholders to the company. Must be documented. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Due to Officer / Shareholder | library | s_corp|c_corp | current | Handshake | #C0392B |  |  |  |  |  |  |  | false |
| 2 | Due to Partners | library | partnership | current |  |  |  |  |  |  |  |  |  | false |

---

## Equity

_11 root accounts, 13 templates_

### 3000 — Opening Balance

| Field | Value |
|---|---|
| **account_number** | 3000 |
| **display_name** | Opening Balance |
| **account_type** | Equity |
| **sub_type** | Opening Balance |
| **entity_types** | personal|sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3000 |
| **notes** | Used to offset existing balances when first setting up accounts. Zero out after onboarding. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Opening Balance Equity | library | personal|sole_prop|partnership|s_corp|c_corp | current | TrendingUp | #25533F |  |  |  |  |  |  |  | false |

---

### 3100 — Owner's Equity

| Field | Value |
|---|---|
| **account_number** | 3100 |
| **display_name** | Owner's Equity |
| **account_type** | Equity |
| **sub_type** | Owner's Equity |
| **entity_types** | personal |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3100 |
| **notes** | Manual adjustments to personal net worth. For one-time corrections and valuation updates. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Net Worth Adjustments | library | personal | current | Users | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3200 — Owner's Capital

| Field | Value |
|---|---|
| **account_number** | 3200 |
| **display_name** | Owner's Capital |
| **account_type** | Equity |
| **sub_type** | Owner's Capital |
| **entity_types** | sole_prop |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3200 |
| **notes** | Owner's investment and drawing account for sole proprietors and single-member LLCs. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Owner's Capital | library | sole_prop | current | TrendingUp | #AFAB23 |  |  |  |  |  |  |  | false |

---

### 3300 — Partners' Capital

| Field | Value |
|---|---|
| **account_number** | 3300 |
| **display_name** | Partners' Capital |
| **account_type** | Equity |
| **sub_type** | Partners' Capital |
| **entity_types** | partnership |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3300 |
| **notes** | Capital accounts tracking each partner's contributions, draws, and share of earnings. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Partners' Capital | library | partnership | current | Users | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3400 — Common Stock

| Field | Value |
|---|---|
| **account_number** | 3400 |
| **display_name** | Common Stock |
| **account_type** | Equity |
| **sub_type** | Common Stock |
| **entity_types** | s_corp|c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3400 |
| **notes** | Par value of shares issued by the corporation. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Common Stock | library | s_corp|c_corp | current | Briefcase | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3450 — Additional Paid-in Capital

| Field | Value |
|---|---|
| **account_number** | 3450 |
| **display_name** | Additional Paid-in Capital |
| **account_type** | Equity |
| **sub_type** | Additional Paid-in Capital |
| **entity_types** | s_corp|c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3450 |
| **notes** | Amount shareholders paid above par value when shares were issued (APIC). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Additional Paid-in Capital | library | s_corp|c_corp | current | Briefcase | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3500 — Retained Earnings

| Field | Value |
|---|---|
| **account_number** | 3500 |
| **display_name** | Retained Earnings |
| **account_type** | Equity |
| **sub_type** | Retained Earnings |
| **entity_types** | s_corp|c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3500 |
| **notes** | Cumulative net profit retained in the business. S-corps also track AAA sub-account. Sole props and partnerships close profit to 3200 and 3300 respectively. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Retained Earnings | library | s_corp|c_corp | current | LineChart | #6B40B8 |  |  |  |  |  |  |  | false |
| 2 | Accumulated Adjustments Account (AAA) | library | s_corp | current | LineChart | #6B40B8 | S-corp only: tracks accumulated adjustments for shareholder tax basis. |  |  |  |  |  |  | false |

---

### 3550 — Treasury Stock

| Field | Value |
|---|---|
| **account_number** | 3550 |
| **display_name** | Treasury Stock |
| **account_type** | Equity |
| **sub_type** | Treasury Stock |
| **entity_types** | c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3550 |
| **notes** | CONTRA-EQUITY: Store as negative value; reduces total equity. Shares repurchased by the company. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Treasury Stock | library | c_corp | current | TrendingDown | #9ca3af |  |  |  |  |  |  |  | false |

---

### 3600 — Dividends Declared

| Field | Value |
|---|---|
| **account_number** | 3600 |
| **display_name** | Dividends Declared |
| **account_type** | Equity |
| **sub_type** | Dividends Declared |
| **entity_types** | c_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3600 |
| **notes** | Dividends declared to shareholders. Reduces retained earnings at declaration date. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Dividends Declared | library | c_corp | current | Gift | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3700 — Owner Capital Contributions

| Field | Value |
|---|---|
| **account_number** | 3700 |
| **display_name** | Owner Capital Contributions |
| **account_type** | Equity |
| **sub_type** | Owner Capital Contributions |
| **entity_types** | personal|sole_prop|partnership|s_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | true |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3700 |
| **notes** | BRIDGE: Records money moved from personal into business. Not income. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Owner Capital Contributions | library | personal|sole_prop|partnership|s_corp | current | HandCoins | #6B40B8 |  |  |  |  |  |  |  | false |

---

### 3800 — Owner Draw & Distributions

| Field | Value |
|---|---|
| **account_number** | 3800 |
| **display_name** | Owner Draw & Distributions |
| **account_type** | Equity |
| **sub_type** | Owner Draw & Distributions |
| **entity_types** | personal|sole_prop|partnership|s_corp |
| **status** | current |
| **section** | equity |
| **is_bridge** | true |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 3800 |
| **notes** | BRIDGE: Records money moved from business back to personal. Not an expense. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Owner Draw & Distributions | library | personal|sole_prop|partnership | current | Wallet | #6B40B8 |  |  |  |  |  |  |  | false |
| 2 | Shareholder Distributions | library | s_corp | current |  |  | Distributions to shareholders. Reduces AAA (3500.2). Not an expense. |  |  |  |  |  |  | false |

---

## Income

_16 root accounts, 30 templates_

### 4650 — Rental Income

| Field | Value |
|---|---|
| **account_number** | 4650 |
| **display_name** | Rental Income |
| **account_type** | Business Income |
| **sub_type** | Rental Income |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Rental income from business property. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Rental Income | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | true |

---

### 4900 — Other Income

| Field | Value |
|---|---|
| **account_number** | 4900 |
| **display_name** | Other Income |
| **account_type** | Business Income |
| **sub_type** | Other Income |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Root category — ROLLUP ONLY. Other business income not covered elsewhere. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Interest Income | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | true |
| 2 | Gain on Sale of Assets | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | true |
| 3 | Other Income | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | true |

---

### 4999 — Uncategorized Income

| Field | Value |
|---|---|
| **account_number** | 4999 |
| **display_name** | Uncategorized Income |
| **account_type** | Business Income |
| **sub_type** | Uncategorized Income |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Catch-all for unmapped business income. Should trend to zero. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Uncategorized Income | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  |  |  |  |  |  |  | false |

---

### 4700 — Product Sales

| Field | Value |
|---|---|
| **account_number** | 4700 |
| **display_name** | Product Sales |
| **account_type** | Income |
| **sub_type** | Product Sales |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 4700 |
| **notes** | Gross revenue from product sales before returns or discounts. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Product Sales | library | sole_prop|partnership|s_corp|c_corp | current | Package | #1A7A50 |  | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |

---

### 4750 — Service Revenue

| Field | Value |
|---|---|
| **account_number** | 4750 |
| **display_name** | Service Revenue |
| **account_type** | Income |
| **sub_type** | Service Revenue |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 4750 |
| **notes** | Gross revenue from services rendered. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Service Revenue | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #1A7A50 |  | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |

---

### 4800 — Contra Revenue

| Field | Value |
|---|---|
| **account_number** | 4800 |
| **display_name** | Contra Revenue |
| **account_type** | Income |
| **sub_type** | Contra Revenue |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 4800 |
| **notes** | CONTRA-REVENUE: Store as negative value; auto-subtracts from gross revenue to show net revenue. Returns, refunds, discounts. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Returns & Refunds | library | sole_prop|partnership|s_corp|c_corp | current | TrendingDown | #9ca3af |  | Schedule C: Line 2 | Form 1120-S: Line 1b |  |  |  |  | false |
| 2 | Discounts | library | sole_prop|partnership|s_corp|c_corp | current | TrendingDown | #9ca3af |  | Schedule C: Line 2 | Form 1120-S: Line 1b |  |  |  |  | false |

---

### 4850 — Subscription Revenue

| Field | Value |
|---|---|
| **account_number** | 4850 |
| **display_name** | Subscription Revenue |
| **account_type** | Income |
| **sub_type** | Subscription Revenue |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 4850 |
| **notes** | MRR/ARR tracking for subscription and membership businesses. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Subscription Revenue | library | sole_prop|partnership|s_corp|c_corp | current | Repeat | #1A7A50 |  | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |

---

### 7900 — Employment Income

| Field | Value |
|---|---|
| **account_number** | 7900 |
| **display_name** | Employment Income |
| **account_type** | Personal Income |
| **sub_type** | Employment Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7900 |
| **notes** | W-2 wages and salary. Active earned income. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | W-2 Salary | library | personal | current | Briefcase | #AACC96 |  |  |  |  |  |  |  | false |
| 2 | Part-Time Wages | library | personal | current | Briefcase | #AACC96 |  |  |  |  |  |  |  | false |
| 3 | Bonuses & Commissions | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 7910 — Self-Employment Income

| Field | Value |
|---|---|
| **account_number** | 7910 |
| **display_name** | Self-Employment Income |
| **account_type** | Personal Income |
| **sub_type** | Self-Employment Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7910 |
| **notes** | Freelance, gig work, and 1099-NEC income not tied to a formal business profile. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Freelance Income | library | personal | current | Briefcase | #1A7A50 |  |  |  |  |  |  |  | false |
| 2 | Gig Income (Rideshare / Delivery) | library | personal | current | Briefcase | #1A7A50 |  |  |  |  |  |  |  | false |

---

### 7920 — Rental Income

| Field | Value |
|---|---|
| **account_number** | 7920 |
| **display_name** | Rental Income |
| **account_type** | Personal Income |
| **sub_type** | Rental Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7920 |
| **notes** | Residential, commercial, and short-term rental income. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Rental Income | library | personal | current | Home | #1A7A50 |  |  |  |  |  |  |  | false |
| 2 | Short-Term Rental (Airbnb / VRBO) | library | personal | current | Home | #1A7A50 |  |  |  |  |  |  |  | false |

---

### 7930 — Investment Income

| Field | Value |
|---|---|
| **account_number** | 7930 |
| **display_name** | Investment Income |
| **account_type** | Personal Income |
| **sub_type** | Investment Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7930 |
| **notes** | Dividends, capital gain distributions, and DRIP income from brokerage accounts. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Dividends | library | personal | current | LineChart | #AACC96 |  |  |  |  |  |  |  | false |
| 2 | Capital Gains Distributions | library | personal | current | LineChart | #AACC96 |  |  |  |  |  |  |  | false |
| 3 | Realized Capital Gains | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 7940 — Interest Income

| Field | Value |
|---|---|
| **account_number** | 7940 |
| **display_name** | Interest Income |
| **account_type** | Personal Income |
| **sub_type** | Interest Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7940 |
| **notes** | Interest earned on savings, money market accounts, and bonds (1099-INT). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Interest Income | library | personal | current | TrendingUp | #1A7A50 |  |  |  |  |  |  |  | false |

---

### 7950 — Royalties & Affiliates

| Field | Value |
|---|---|
| **account_number** | 7950 |
| **display_name** | Royalties & Affiliates |
| **account_type** | Personal Income |
| **sub_type** | Royalties & Affiliates |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7950 |
| **notes** | Passive royalty streams, affiliate marketing commissions, and licensing fees. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Royalties | library | personal | current | BookOpen | #1A7A50 |  |  |  |  |  |  |  | false |
| 2 | Affiliate Income | library | personal | current | BookOpen | #1A7A50 |  |  |  |  |  |  |  | false |

---

### 7960 — Government Benefits

| Field | Value |
|---|---|
| **account_number** | 7960 |
| **display_name** | Government Benefits |
| **account_type** | Personal Income |
| **sub_type** | Government Benefits |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7960 |
| **notes** | Social Security, unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Government Benefits | library | personal | current | Landmark | #1A7A50 | Social Security, unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income. |  |  |  |  |  |  | false |
| 2 | Social Security | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 7970 — Other Miscellaneous Income

| Field | Value |
|---|---|
| **account_number** | 7970 |
| **display_name** | Other Miscellaneous Income |
| **account_type** | Personal Income |
| **sub_type** | Other Miscellaneous Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7970 |
| **notes** | Income that doesn't fit another category, such as prizes, jury duty pay, or one-time payments. |

**Templates (4):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Other Miscellaneous Income | library | personal | current | CircleDollarSign | #1A7A50 | Income that doesn't fit another category, such as prizes, jury duty pay, or one-time payments. |  |  |  |  |  |  | false |
| 2 | Pension & Annuity | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 3 | Alimony / Child Support Received | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 4 | Gifts Received | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 7999 — Uncategorized Income

| Field | Value |
|---|---|
| **account_number** | 7999 |
| **display_name** | Uncategorized Income |
| **account_type** | Personal Income |
| **sub_type** | Uncategorized Income |
| **entity_types** | personal |
| **status** | current |
| **section** | income |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7999 |
| **notes** | Catch-all for income that cannot be categorized. Monitor as a data quality metric; should stay near zero. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Uncategorized Income | library | personal | current | HelpCircle | #9ca3af |  |  |  |  |  |  |  | false |

---

## Expenses

_38 root accounts, 150 templates_

### 7100 — Commissions & Fees

| Field | Value |
|---|---|
| **account_number** | 7100 |
| **display_name** | Commissions & Fees |
| **account_type** | Expense |
| **sub_type** | Commissions & Fees |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Root category — ROLLUP ONLY. Referral fees, broker splits, and sales commissions paid. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Commissions & Fees | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Referral fees, broker splits, and sales commissions paid. | Schedule C: Line 10 | Form 1120-S: Line 20 | Form 1065: Line 10 | Form 1120: Line 20 |  |  | true |

---

### 7250 — Rental Property Expenses

| Field | Value |
|---|---|
| **account_number** | 7250 |
| **display_name** | Rental Property Expenses |
| **account_type** | Expense |
| **sub_type** | Rental Property Expenses |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Root category — ROLLUP ONLY. Operating expenses for rental property. |

**Templates (8):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Property Management | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Property management fees. |  |  |  |  |  |  | true |
| 2 | Repairs | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Repairs and maintenance for rental property. |  |  |  |  |  |  | true |
| 3 | Insurance | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Insurance for rental property. |  |  |  |  |  |  | true |
| 4 | Property Taxes | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Property taxes for rental property. |  |  |  |  |  |  | true |
| 5 | Mortgage Interest | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Mortgage interest for rental property. |  |  |  |  |  |  | true |
| 6 | HOA | library | sole_prop|partnership|s_corp|c_corp | current |  |  | HOA fees for rental property. |  |  |  |  |  |  | true |
| 7 | Utilities | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Utilities for rental property. |  |  |  |  |  |  | true |
| 8 | Supplies | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Supplies for rental property. |  |  |  |  |  |  | true |

---

### 9990 — Rental Property Expenses

| Field | Value |
|---|---|
| **account_number** | 9990 |
| **display_name** | Rental Property Expenses |
| **account_type** | Personal Expense |
| **sub_type** | Rental Property Expenses |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 0 |
| **notes** | Root category — ROLLUP ONLY. Operating expenses for personal rental property. |

**Templates (8):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Mortgage Interest | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 2 | Property Tax | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 3 | Insurance | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 4 | Repairs | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 5 | Property Management | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 6 | Utilities | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 7 | HOA | library | personal | current |  |  |  |  |  |  |  |  |  | true |
| 8 | Supplies | library | personal | current |  |  |  |  |  |  |  |  |  | true |

---

### 6000 — Marketing & Advertising

| Field | Value |
|---|---|
| **account_number** | 6000 |
| **display_name** | Marketing & Advertising |
| **account_type** | Expense |
| **sub_type** | Marketing & Advertising |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6000 |
| **notes** | Root category — ROLLUP ONLY. Paid ads (Google, Meta), content creation, SEO, PR, and promotional materials. |

**Templates (5):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Advertising | library | sole_prop|partnership|s_corp|c_corp | current | Sparkles | #E63950 |  | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 2 | Content Creation | library | sole_prop|partnership|s_corp|c_corp | current | Camera | #E63950 |  | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 3 | SEO & Marketing Tools | library | sole_prop|partnership|s_corp|c_corp | current | Sparkles | #555F70 | Tools used mainly for marketing (SEO, email marketing, social scheduling). General business software goes to 6050. | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 4 | Sponsorships & Influencers | library | sole_prop|partnership|s_corp|c_corp | current | Sparkles | #555F70 |  | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 5 | Business Gifts | library | sole_prop|partnership|s_corp|c_corp | current |  |  | Deduction limited to $25 per recipient per year. | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |

---

### 6050 — Software & Subscriptions

| Field | Value |
|---|---|
| **account_number** | 6050 |
| **display_name** | Software & Subscriptions |
| **account_type** | Expense |
| **sub_type** | Software & Subscriptions |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6050 |
| **notes** | Root category — ROLLUP ONLY. SaaS tools, cloud software, and recurring tech subscriptions. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Software & Subscriptions | library | sole_prop|partnership|s_corp|c_corp | current | Package | #3B82F6 | General business software and SaaS. Marketing tools go to 6000.3. Usage-based hosting that directly delivers your product goes to 5400. | Schedule C: Line 22 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6100 — Office & Supplies

| Field | Value |
|---|---|
| **account_number** | 6100 |
| **display_name** | Office & Supplies |
| **account_type** | Expense |
| **sub_type** | Office & Supplies |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6100 |
| **notes** | Root category — ROLLUP ONLY. Paper, printing, office materials, and small equipment under capitalization threshold. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Office Supplies | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #64748B |  | Schedule C: Line 18 | Form 1120-S: Line 20 |  |  |  |  | false |
| 2 | Printing & Postage | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #555F70 |  | Schedule C: Line 18 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6150 — Rent & Facilities

| Field | Value |
|---|---|
| **account_number** | 6150 |
| **display_name** | Rent & Facilities |
| **account_type** | Expense |
| **sub_type** | Rent & Facilities |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6150 |
| **notes** | Root category — ROLLUP ONLY. Commercial office or studio lease. Separate from home office deduction. |

**Templates (4):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Rent | library | sole_prop|partnership|s_corp|c_corp | current | Home | #52A5CE |  | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 2 | Co-Working Space | library | sole_prop|partnership|s_corp|c_corp | current | Home | #555F70 |  | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 3 | Parking & Storage | library | sole_prop|partnership|s_corp|c_corp | current | Home | #555F70 |  | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 4 | Equipment Rental | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  | Schedule C: Line 20a | Form 1120-S: Line 11 |  |  |  |  | true |

---

### 6200 — Utilities (Business)

| Field | Value |
|---|---|
| **account_number** | 6200 |
| **display_name** | Utilities (Business) |
| **account_type** | Expense |
| **sub_type** | Utilities (Business) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6200 |
| **notes** | Root category — ROLLUP ONLY. Electric, gas, water, and internet for the business location. Personal utilities post to 9900. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Utilities | library | sole_prop|partnership|s_corp|c_corp | current | Lightbulb | #EFCE7B | Electric, gas, water, and trash for the business location. Internet and phone have their own accounts. | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |
| 2 | Business Internet | library | sole_prop|partnership|s_corp|c_corp | current | Lightbulb | #555F70 |  | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |
| 3 | Business Phone | library | sole_prop|partnership|s_corp|c_corp | current | Lightbulb | #555F70 |  | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6250 — Legal & Professional

| Field | Value |
|---|---|
| **account_number** | 6250 |
| **display_name** | Legal & Professional |
| **account_type** | Expense |
| **sub_type** | Legal & Professional |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6250 |
| **notes** | Root category — ROLLUP ONLY. Attorney fees, CPA/bookkeeper, consulting, and other professional services. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Legal & Professional Fees | library | sole_prop|partnership|s_corp|c_corp | current | Scale | #6B40B8 |  | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |
| 2 | Accounting & Bookkeeping | library | sole_prop|partnership|s_corp|c_corp | current | Calculator | #6B40B8 |  | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |
| 3 | Consulting Fees | library | sole_prop|partnership|s_corp|c_corp | current | Scale | #555F70 |  | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6300 — Meals & Entertainment

| Field | Value |
|---|---|
| **account_number** | 6300 |
| **display_name** | Meals & Entertainment |
| **account_type** | Expense |
| **sub_type** | Meals & Entertainment |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6300 |
| **notes** | Root category — ROLLUP ONLY. Business meals and entertainment. Client meals 50% deductible; client entertainment 0% deductible; employer on-premises meals 0% deductible under TCJA Section 274(o), effective 2026. Personal entertainment posts to 9950. |

**Templates (4):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Business Meals: Client | library | sole_prop|partnership|s_corp|c_corp | current | Utensils | #EF6F3C | Client meals are 50% deductible. Retain receipts and document business purpose and attendees. | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 50 | false |
| 2 | Client Entertainment | library | sole_prop|partnership|s_corp|c_corp | current | PartyPopper | #EF6F3C | Entertainment is 0% deductible. Track separately for accurate P&L reporting. | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 0 | false |
| 3 | Company Events & Parties | library | sole_prop|partnership|s_corp|c_corp | current | Utensils | #555F70 | Holiday parties and team events open to all employees are 100% deductible. | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 100 | false |
| 4 | Employer Meals: On-Premises | library | sole_prop|partnership|s_corp|c_corp | current | Utensils | #555F70 | Nondeductible starting 2026 under TCJA Section 274(o). OBBBA added narrow exceptions only. | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 0 | false |

---

### 6350 — Insurance (Business)

| Field | Value |
|---|---|
| **account_number** | 6350 |
| **display_name** | Insurance (Business) |
| **account_type** | Expense |
| **sub_type** | Insurance (Business) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6350 |
| **notes** | Root category — ROLLUP ONLY. General liability, E&O, workers comp, business property, and cyber liability insurance. Personal insurance posts to 9930/9940. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Business Insurance | library | sole_prop|partnership|s_corp|c_corp | current | Shield | #2D8B5A | General liability, E&O, workers comp, and business property insurance. | Schedule C: Line 15 | Form 1120-S: Line 20 |  |  |  |  | false |
| 2 | Cyber Liability Insurance | library | sole_prop|partnership|s_corp|c_corp | current | Shield | #555F70 |  | Schedule C: Line 15 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6400 — Payroll

| Field | Value |
|---|---|
| **account_number** | 6400 |
| **display_name** | Payroll |
| **account_type** | Expense |
| **sub_type** | Payroll |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6400 |
| **notes** | Root category — ROLLUP ONLY. W-2 wages and employer payroll taxes. Distinct from owner draws (3800) and contractors (6450). |

**Templates (5):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Salaries & Wages | library | sole_prop|partnership|s_corp|c_corp | current | Users | #25633F |  | Schedule C: Line 26 | Form 1120-S: Line 8 | Form 1065: Line 9 | Form 1120: Line 13 |  |  | true |
| 2 | Employer Payroll Taxes | library | sole_prop|partnership|s_corp|c_corp | current | Users | #25633F |  | Schedule C: Line 23 | Form 1120-S: Line 12 | Form 1065: Line 14 | Form 1120: Line 17 |  |  | true |
| 3 | Employee Benefits | library | sole_prop|partnership|s_corp|c_corp | current | Users | #555F70 |  | Schedule C: Line 14 | Form 1120-S: Line 18 | Form 1065: Line 19 | Form 1120: Line 24 |  |  | true |
| 4 | Officer Compensation | library | s_corp|c_corp | current | Users | #52A5CE | Compensation paid to corporate officers. For S-corps, this goes on Form 1120-S Line 7. | Schedule C: Line 26 | Form 1120-S: Line 7 |  | Form 1120: Line 12 |  |  | true |
| 5 | Employer Retirement Contributions | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #52A5CE | Employer contributions to retirement plans (SEP, SIMPLE, 401(k) match). Schedule C: Line 19, Form 1120-S: Line 17. | Schedule C: Line 19 | Form 1120-S: Line 17 | Form 1065: Line 18 | Form 1120: Line 23 |  |  | true |

---

### 6450 — Contractors

| Field | Value |
|---|---|
| **account_number** | 6450 |
| **display_name** | Contractors |
| **account_type** | Expense |
| **sub_type** | Contractors |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6450 |
| **notes** | Root category — ROLLUP ONLY. 1099-NEC payments to independent contractors. Requires annual 1099 filing for payments over $600. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Independent Contractors | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #B07A1A | 1099-NEC required for payments of $2,000 or more in 2026 and later (previously $600). | Schedule C: Line 11 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6500 — Business Travel

| Field | Value |
|---|---|
| **account_number** | 6500 |
| **display_name** | Business Travel |
| **account_type** | Expense |
| **sub_type** | Business Travel |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6500 |
| **notes** | Root category — ROLLUP ONLY. Airfare, hotels, and rental cars for business travel. Document business purpose for each trip. Personal travel posts to 9950. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Business Travel | library | sole_prop|partnership|s_corp|c_corp | current | Plane | #2D9BDB | Airfare, hotels, rental cars for business. Document business purpose for each trip. | Schedule C: Line 24a | Form 1120-S: Line 20 |  |  |  |  | false |
| 2 | Conference & Events | library | sole_prop|partnership|s_corp|c_corp | current | Plane | #555F70 |  | Schedule C: Line 24a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6550 — Vehicle & Auto

| Field | Value |
|---|---|
| **account_number** | 6550 |
| **display_name** | Vehicle & Auto |
| **account_type** | Expense |
| **sub_type** | Vehicle & Auto |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6550 |
| **notes** | Root category — ROLLUP ONLY. Business vehicle: fuel, insurance, maintenance, and lease. Track actual vs. standard mileage. Personal vehicle posts to 9920. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Vehicle Expenses | library | sole_prop|partnership|s_corp|c_corp | current | Car | #876029 | Business vehicle expenses. Track actual vs. standard mileage. | Schedule C: Line 9 | Form 1120-S: Line 20 |  |  |  |  | false |
| 3 | Vehicle Lease (Line 20a) | library | sole_prop|partnership|s_corp|c_corp | current | Car | #555F70 | Business vehicle lease payments. Report on Schedule C Line 20a. | Schedule C: Line 9 | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6600 — Repairs & Maintenance

| Field | Value |
|---|---|
| **account_number** | 6600 |
| **display_name** | Repairs & Maintenance |
| **account_type** | Expense |
| **sub_type** | Repairs & Maintenance |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6600 |
| **notes** | Root category — ROLLUP ONLY. Repairs and upkeep of business property and equipment that do not extend useful life. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Repairs & Maintenance | library | sole_prop|partnership|s_corp|c_corp | current | Wrench | #92400E |  | Schedule C: Line 21 | Form 1120-S: Line 9 (Repairs and maintenance) |  |  |  |  | false |

---

### 6650 — Education & Training

| Field | Value |
|---|---|
| **account_number** | 6650 |
| **display_name** | Education & Training |
| **account_type** | Expense |
| **sub_type** | Education & Training |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6650 |
| **notes** | Root category — ROLLUP ONLY. Employee training, professional development, certifications, and business courses. Personal education posts to 9940. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Education & Training | library | sole_prop|partnership|s_corp|c_corp | current | GraduationCap | #D3B6D3 |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6700 — Dues & Memberships

| Field | Value |
|---|---|
| **account_number** | 6700 |
| **display_name** | Dues & Memberships |
| **account_type** | Expense |
| **sub_type** | Dues & Memberships |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6700 |
| **notes** | Root category — ROLLUP ONLY. Professional association dues, industry memberships, and chamber of commerce fees. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Dues & Memberships | library | sole_prop|partnership|s_corp|c_corp | current | Users | #475569 |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6750 — Interest (Business)

| Field | Value |
|---|---|
| **account_number** | 6750 |
| **display_name** | Interest (Business) |
| **account_type** | Expense |
| **sub_type** | Interest (Business) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6750 |
| **notes** | Root category — ROLLUP ONLY. Interest paid on business loans and lines of credit (2900, 2860). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Interest Expense | library | sole_prop|partnership|s_corp|c_corp | current | Percent | #C0392B |  | Schedule C: Line 16b | Form 1120-S: Line 13 |  |  |  |  | false |

---

### 6800 — Bank Fees

| Field | Value |
|---|---|
| **account_number** | 6800 |
| **display_name** | Bank Fees |
| **account_type** | Expense |
| **sub_type** | Bank Fees |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6800 |
| **notes** | Root category — ROLLUP ONLY. Account maintenance fees and merchant fees NOT tied to a specific sale (see 5100 for sale-specific). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Bank Fees | library | sole_prop|partnership|s_corp|c_corp | current | DollarSign | #64748B |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6850 — Research & Development

| Field | Value |
|---|---|
| **account_number** | 6850 |
| **display_name** | Research & Development |
| **account_type** | Expense |
| **sub_type** | Research & Development |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6850 |
| **notes** | Root category — ROLLUP ONLY. Product R&D, prototype testing, and technology development. Enables R&D tax credit capture. Domestic R&D expensing rules are set in the tax_rates table. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Research & Development | library | sole_prop|partnership|s_corp|c_corp | current | Lightbulb | #0EA5E9 |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 6900 — Bad Debt

| Field | Value |
|---|---|
| **account_number** | 6900 |
| **display_name** | Bad Debt |
| **account_type** | Expense |
| **sub_type** | Bad Debt |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6900 |
| **notes** | Root category — ROLLUP ONLY. Write-offs of uncollectible A/R balances (1850). Document specific invoices written off. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Bad Debt Expense | library | sole_prop|partnership|s_corp|c_corp | current | Calculator | #876029 |  | Schedule C: Line 27a (Part V) | Form 1120-S: Line 10 |  |  |  |  | false |

---

### 6950 — Recruiting

| Field | Value |
|---|---|
| **account_number** | 6950 |
| **display_name** | Recruiting |
| **account_type** | Expense |
| **sub_type** | Recruiting |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 6950 |
| **notes** | Root category — ROLLUP ONLY. Job posting fees, recruiting agency fees, background checks, and hiring-related costs. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Recruiting & Hiring | library | sole_prop|partnership|s_corp|c_corp | current | UserPlus | #16A34A |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 7000 — Charitable Contributions

| Field | Value |
|---|---|
| **account_number** | 7000 |
| **display_name** | Charitable Contributions |
| **account_type** | Expense |
| **sub_type** | Charitable Contributions |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7000 |
| **notes** | Root category — ROLLUP ONLY. Business charitable donations. Deductibility varies by entity type; consult tax advisor. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Charitable Contributions | library | sole_prop|partnership|s_corp|c_corp | current | HandHeart | #DB2777 |  | Schedule A: Itemized Deductions (not Schedule C) | Form 1120-S: Schedule K, Line 12a |  |  |  |  | false |

---

### 7050 — Business Taxes & Licenses

| Field | Value |
|---|---|
| **account_number** | 7050 |
| **display_name** | Business Taxes & Licenses |
| **account_type** | Expense |
| **sub_type** | Business Taxes & Licenses |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 7050 |
| **notes** | Root category — ROLLUP ONLY. Business license fees, franchise taxes, and entity-level tax payments. |

**Templates (3):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Business Taxes & Licenses | library | sole_prop|partnership|s_corp|c_corp | current | Landmark | #B91C1C |  | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  |  | false |
| 2 | State Pass-Through Entity Tax (PTET) | library | partnership|s_corp | current | Landmark | #555F70 | State-level entity tax election (SALT cap workaround). Available in 30+ states. Paid at entity level; reduces each owner's K-1 income. Consult CPA before electing. | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  |  | false |
| 3 | Penalties & Fines | library | sole_prop|partnership|s_corp|c_corp | current |  |  |  | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  | 0 | true |

---

### 8000 — Depreciation

| Field | Value |
|---|---|
| **account_number** | 8000 |
| **display_name** | Depreciation |
| **account_type** | Other Expense |
| **sub_type** | Depreciation |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 8000 |
| **notes** | Non-cash periodic expense for fixed asset wear. Pairs with Accumulated Depreciation (1970). Bonus depreciation and Section 179 limits are set in the tax_rates table. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Depreciation Expense | library | sole_prop|partnership|s_corp|c_corp | current | TrendingDown | #64748B |  | Schedule C: Line 13 (Depreciation & Section 179) | Form 1120-S: Line 14 |  |  |  |  | false |

---

### 8100 — Amortization

| Field | Value |
|---|---|
| **account_number** | 8100 |
| **display_name** | Amortization |
| **account_type** | Other Expense |
| **sub_type** | Amortization |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 8100 |
| **notes** | Periodic expense for intangible assets (1980) spread over their useful life. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Amortization Expense | library | sole_prop|partnership|s_corp|c_corp | current | Repeat | #64748B |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 8200 — Home Office Expense

| Field | Value |
|---|---|
| **account_number** | 8200 |
| **display_name** | Home Office Expense |
| **account_type** | Other Expense |
| **sub_type** | Home Office Expense |
| **entity_types** | sole_prop |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 8200 |
| **notes** | Sole proprietors only. Corporations reimburse owners through an accountable plan; partners use unreimbursed partner expenses. |

**Templates (2):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Home Office | library | sole_prop | current | Home | #52A5CE | Use IRS simplified method or actual expense method. Document square footage. Simplified method rate and max are set in the tax_rates table. | Schedule C: Line 30 (Form 8829) | Form 1120-S: Line 17 (Other deductions) |  |  |  |  | false |
| 2 | Home Office - Actual Expense | library | sole_prop | current | Home | #555F70 | Tracks prorated utilities, mortgage interest, insurance for home office deduction. | Schedule C: Line 30 (Form 8829) | Form 1120-S: Line 17 (Other deductions) |  |  |  |  | false |

---

### 8999 — Uncategorized Expense

| Field | Value |
|---|---|
| **account_number** | 8999 |
| **display_name** | Uncategorized Expense |
| **account_type** | Other Expense |
| **sub_type** | Other |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 8999 |
| **notes** | Catch-all for expenses that cannot be auto-categorized. Monitor balance as a data quality metric. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Uncategorized Expense | library | sole_prop|partnership|s_corp|c_corp | current | HelpCircle | #9ca3af |  | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |

---

### 9900 — Housing & Utilities

| Field | Value |
|---|---|
| **account_number** | 9900 |
| **display_name** | Housing & Utilities |
| **account_type** | Personal Expense |
| **sub_type** | Housing & Utilities |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Home |
| **default_color** | #25533F |
| **sort_order** | 9900 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Rent; Mortgage; Property Tax; Homeowners Insurance; Renters Insurance; Home Maintenance; HOA Fees; Home Improvement; Lawn & Garden; Electric; Gas; Water & Trash; Phone; Internet. |

**Templates (15):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Rent | library | personal | current | Home | #25533F | Monthly rent payment. |  |  |  |  |  |  | false |
| 2 | Mortgage Interest & Escrow | library | personal | current | Home | #25533F | Mortgage interest, escrow payments (property tax, insurance). Principal portion is a transfer to the liability account. |  |  |  |  |  |  | false |
| 3 | Property Tax | library | personal | current | Receipt | #25533F | Property tax payments. |  |  |  |  |  |  | false |
| 4 | Homeowners Insurance | library | personal | current | Shield | #25533F | Home insurance premiums. |  |  |  |  |  |  | false |
| 5 | Renters Insurance | library | personal | current | Shield | #25533F | Renters insurance premiums. |  |  |  |  |  |  | false |
| 6 | Home Maintenance | library | personal | current | Wrench | #25533F | Repairs and upkeep. |  |  |  |  |  |  | false |
| 7 | HOA Fees | library | personal | current | Building | #25533F | Homeowners association dues. |  |  |  |  |  |  | false |
| 8 | Home Improvement | library | personal | current | PaintRoller | #25533F | Renovations and upgrades. Capital improvements add to your home's cost basis (1400) rather than being spending. |  |  |  |  |  |  | false |
| 9 | Lawn & Garden | library | personal | current | Trees | #25533F | Landscaping, gardening, yard supplies. |  |  |  |  |  |  | false |
| 10 | Electric | library | personal | current | Zap | #25533F | Electricity bill. |  |  |  |  |  |  | false |
| 11 | Gas | library | personal | current | Flame | #25533F | Natural gas bill. |  |  |  |  |  |  | false |
| 12 | Water & Trash | library | personal | current | Droplet | #25533F | Water, sewer, and trash collection. |  |  |  |  |  |  | false |
| 13 | Phone | library | personal | current | Phone | #25533F | Mobile phone bill. |  |  |  |  |  |  | false |
| 14 | Internet | library | personal | current | Wifi | #25533F | Internet and broadband. |  |  |  |  |  |  | false |
| 16 | Umbrella Insurance | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 9910 — Food & Drink

| Field | Value |
|---|---|
| **account_number** | 9910 |
| **display_name** | Food & Drink |
| **account_type** | Personal Expense |
| **sub_type** | Food & Drink |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Utensils |
| **default_color** | #EF6F3C |
| **sort_order** | 9910 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Groceries; Snacks & Convenience; Dining Out; Fast Food; Coffee; Bars & Drinks; Alcohol; Meal Delivery. |

**Templates (8):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Groceries | library | personal | current | ShoppingCart | #EF6F3C | Supermarket and grocery store purchases. |  |  |  |  |  |  | false |
| 2 | Snacks & Convenience | library | personal | current | Apple | #EF6F3C | Convenience stores and gas station snacks. |  |  |  |  |  |  | false |
| 3 | Dining Out | library | personal | current | Utensils | #EF6F3C | Restaurants and sit-down meals. |  |  |  |  |  |  | false |
| 4 | Fast Food | library | personal | current | Pizza | #EF6F3C | Fast food and takeout. |  |  |  |  |  |  | false |
| 5 | Coffee | library | personal | current | Coffee | #EF6F3C | Coffee shops and cafes. |  |  |  |  |  |  | false |
| 6 | Bars & Drinks | library | personal | current | Wine | #EF6F3C | Bars, pubs, and nightlife. |  |  |  |  |  |  | false |
| 7 | Alcohol | library | personal | current | Beer | #EF6F3C | Liquor store and alcohol purchases. |  |  |  |  |  |  | false |
| 8 | Meal Delivery | library | personal | current | Bike | #EF6F3C | Meal kits and food delivery services. |  |  |  |  |  |  | false |

---

### 9920 — Transportation

| Field | Value |
|---|---|
| **account_number** | 9920 |
| **display_name** | Transportation |
| **account_type** | Personal Expense |
| **sub_type** | Transportation |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Car |
| **default_color** | #876029 |
| **sort_order** | 9920 |
| **notes** | Root category — ROLLUP ONLY. Personal transportation. Sub-accounts: Gas & Fuel; Auto Insurance; Auto Loan Payment; Auto Maintenance; Registration & DMV; Rideshare; Public Transit; Parking; Tolls; Bike & Scooter. Business vehicle expenses post to 6550. |

**Templates (10):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Gas & Fuel | library | personal | current | Fuel | #876029 | Gasoline and fuel purchases. |  |  |  |  |  |  | false |
| 2 | Auto Insurance | library | personal | current | Shield | #876029 | Car insurance premiums. |  |  |  |  |  |  | false |
| 3 | Auto Loan Interest | library | personal | current | CreditCard | #876029 | Interest portion of auto loan payment. Principal portion is a transfer to the liability account. |  |  |  |  |  |  | false |
| 4 | Auto Maintenance | library | personal | current | Wrench | #876029 | Oil changes, repairs, tires. |  |  |  |  |  |  | false |
| 5 | Registration & DMV | library | personal | current | FileText | #876029 | Registration and DMV fees. |  |  |  |  |  |  | false |
| 6 | Rideshare | library | personal | current | Car | #876029 | Uber, Lyft, and taxi rides. |  |  |  |  |  |  | false |
| 7 | Public Transit | library | personal | current | Bus | #876029 | Bus, subway, train, and ferry. |  |  |  |  |  |  | false |
| 8 | Parking | library | personal | current | Circle | #876029 | Parking fees and garages. |  |  |  |  |  |  | false |
| 9 | Tolls | library | personal | current | Receipt | #876029 | Highway and bridge tolls. |  |  |  |  |  |  | false |
| 10 | Bike & Scooter | library | personal | current | Bike | #876029 | Bicycle and e-scooter sharing. |  |  |  |  |  |  | false |

---

### 9930 — Health & Wellness

| Field | Value |
|---|---|
| **account_number** | 9930 |
| **display_name** | Health & Wellness |
| **account_type** | Personal Expense |
| **sub_type** | Health & Wellness |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Heart |
| **default_color** | #FF7BAC |
| **sort_order** | 9930 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Health Insurance; Medical & Doctor; Dental; Vision; Pharmacy; Therapy & Mental Health; Chiropractor & Alternative; Fitness & Gym. |

**Templates (8):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Health Insurance | library | personal | current | Shield | #FF7BAC | Health insurance premiums. |  |  |  |  |  |  | false |
| 2 | Medical & Doctor | library | personal | current | Stethoscope | #FF7BAC | Doctor visits, copays, and medical procedures. |  |  |  |  |  |  | false |
| 3 | Dental | library | personal | current | Tooth | #FF7BAC | Dental care and procedures. |  |  |  |  |  |  | false |
| 4 | Vision | library | personal | current | Glasses | #FF7BAC | Eye exams, glasses, and contacts. |  |  |  |  |  |  | false |
| 5 | Pharmacy | library | personal | current | Pill | #FF7BAC | Prescriptions and over-the-counter medicine. |  |  |  |  |  |  | false |
| 6 | Therapy & Mental Health | library | personal | current | Heart | #FF7BAC | Therapy, counseling, and mental health services. |  |  |  |  |  |  | false |
| 7 | Chiropractor & Alternative | library | personal | current | Activity | #FF7BAC | Chiropractic, acupuncture, and alternative medicine. |  |  |  |  |  |  | false |
| 8 | Fitness & Gym | library | personal | current | Dumbbell | #FF7BAC | Gym memberships and fitness classes. |  |  |  |  |  |  | false |

---

### 9940 — Family & Lifestyle

| Field | Value |
|---|---|
| **account_number** | 9940 |
| **display_name** | Family & Lifestyle |
| **account_type** | Personal Expense |
| **sub_type** | Family & Lifestyle |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Baby |
| **default_color** | #52A5CE |
| **sort_order** | 9940 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Childcare; Kids; Allowances; Education; School Supplies; Pet Care; Pet Insurance; Vet Bills; Personal Care; Wellness & Spa; Hair & Salon; Clothing; Shoes & Accessories; Electronics; Home Goods. |

**Templates (19):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Childcare | library | personal | current | Baby | #52A5CE | Daycare, after-school, and babysitting. |  |  |  |  |  |  | false |
| 2 | Kids | library | personal | current | Baby | #52A5CE | Kids activities and general expenses. |  |  |  |  |  |  | false |
| 3 | Allowances | library | personal | current | Wallet | #52A5CE | Kids allowance and pocket money. |  |  |  |  |  |  | false |
| 4 | Education | library | personal | current | GraduationCap | #52A5CE | Tuition and education costs. |  |  |  |  |  |  | false |
| 5 | School Supplies | library | personal | current | Book | #52A5CE | School supplies and materials. |  |  |  |  |  |  | false |
| 6 | Pet Care | library | personal | current | PawPrint | #52A5CE | Pet food, grooming, and supplies. |  |  |  |  |  |  | false |
| 7 | Pet Insurance | library | personal | current | Shield | #52A5CE | Pet insurance premiums. |  |  |  |  |  |  | false |
| 8 | Vet Bills | library | personal | current | PawPrint | #52A5CE | Veterinary visits and procedures. |  |  |  |  |  |  | false |
| 10 | Spa & Massage | library | personal | current | Flower2 | #52A5CE | Spa, massage, and wellness services. |  |  |  |  |  |  | false |
| 11 | Personal Care & Salon | library | personal | current | Scissors | #52A5CE | Haircuts, styling, nails, barber, salon services, and personal grooming. |  |  |  |  |  |  | false |
| 12 | Clothing | library | personal | current | Shirt | #52A5CE | Clothing and apparel. |  |  |  |  |  |  | false |
| 13 | Shoes & Accessories | library | personal | current | Watch | #52A5CE | Shoes, bags, and accessories. |  |  |  |  |  |  | false |
| 14 | Electronics | library | personal | current | Laptop | #52A5CE | Phones, computers, and gadgets. |  |  |  |  |  |  | false |
| 15 | Home Goods | library | personal | current | Sofa | #52A5CE | Household items, kitchenware, and decor. |  |  |  |  |  |  | false |
| 16 | Shopping | library | personal | current | ShoppingBag | #52A5CE |  |  |  |  |  |  |  | false |
| 17 | Life Insurance | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 18 | Disability Insurance | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 19 | Child Support / Alimony Paid | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 20 | Legal Fees | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 9950 — Entertainment & Travel

| Field | Value |
|---|---|
| **account_number** | 9950 |
| **display_name** | Entertainment & Travel |
| **account_type** | Personal Expense |
| **sub_type** | Entertainment & Travel |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Sparkles |
| **default_color** | #6D1F42 |
| **sort_order** | 9950 |
| **notes** | Root category — ROLLUP ONLY. Personal entertainment and travel. Sub-accounts: Entertainment; Events & Concerts; Streaming; Subscriptions; Travel; Hotels; Hobbies; Recreation; Gaming; Books; Digital Media; Outdoor & Camping. Business meals & entertainment post to 6300; business travel posts to 6500. |

**Templates (12):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Entertainment | library | personal | current | Sparkles | #6D1F42 | Movies, amusement parks, and other outings. Concerts and ticketed events go to Events & Concerts. |  |  |  |  |  |  | false |
| 2 | Events & Concerts | library | personal | current | Ticket | #6D1F42 | Concert and event tickets. |  |  |  |  |  |  | false |
| 3 | Streaming | library | personal | current | Tv | #6D1F42 | Video and music streaming services. |  |  |  |  |  |  | false |
| 4 | Subscriptions | library | personal | current | Package | #6D1F42 | Recurring app, membership, and service subscriptions that aren't streaming. |  |  |  |  |  |  | false |
| 5 | Travel | library | personal | current | Plane | #6D1F42 | Flights and vacation transportation. |  |  |  |  |  |  | false |
| 6 | Hotels | library | personal | current | Hotel | #6D1F42 | Hotel and accommodation expenses. |  |  |  |  |  |  | false |
| 7 | Hobbies | library | personal | current | Star | #6D1F42 | Hobby supplies and activities. |  |  |  |  |  |  | false |
| 8 | Recreation | library | personal | current | Mountain | #6D1F42 | Sports and recreational activities. |  |  |  |  |  |  | false |
| 9 | Gaming | library | personal | current | Gamepad | #6D1F42 | Video games, consoles, and in-game purchases. |  |  |  |  |  |  | false |
| 10 | Books | library | personal | current | Book | #6D1F42 | Books, audiobooks, and magazines. |  |  |  |  |  |  | false |
| 11 | Digital Media | library | personal | current | Headphones | #6D1F42 | One-time purchases of digital movies, music, books, and downloads. |  |  |  |  |  |  | false |
| 12 | Outdoor & Camping | library | personal | current | Tent | #6D1F42 | Camping, hiking, and outdoor gear. |  |  |  |  |  |  | false |

---

### 9960 — Giving

| Field | Value |
|---|---|
| **account_number** | 9960 |
| **display_name** | Giving |
| **account_type** | Personal Expense |
| **sub_type** | Giving |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Gift |
| **default_color** | #8BA888 |
| **sort_order** | 9960 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Gifts; Charitable Donations; Religious Giving; Tips & Gratuities. |

**Templates (4):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Gifts | library | personal | current | Gift | #8BA888 | Birthday, holiday, and personal gifts. |  |  |  |  |  |  | false |
| 2 | Charitable Donations | library | personal | current | HandHeart | #8BA888 | Donations to charities and nonprofits. |  |  |  |  |  |  | false |
| 3 | Religious Giving | library | personal | current | HandHeart | #8BA888 | Tithes, offerings, and religious contributions. |  |  |  |  |  |  | false |
| 4 | Tips & Gratuities | library | personal | current | CircleDollarSign | #8BA888 | Tips for services and gratuities. |  |  |  |  |  |  | false |

---

### 9970 — Taxes & Fees

| Field | Value |
|---|---|
| **account_number** | 9970 |
| **display_name** | Taxes & Fees |
| **account_type** | Personal Expense |
| **sub_type** | Taxes & Fees |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** | Landmark |
| **default_color** | #7B8A8E |
| **sort_order** | 9970 |
| **notes** | Root category — ROLLUP ONLY. Sub-accounts: Income Taxes. |

**Templates (5):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Income Taxes | library | personal | current | Landmark | #7B8A8E | Federal, state, and quarterly estimated tax payments. |  |  |  |  |  |  | false |
| 2 | Credit Card Interest | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 3 | Loan Interest | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 4 | Bank Fees | library | personal | current |  |  |  |  |  |  |  |  |  | false |
| 5 | Late Fees | library | personal | current |  |  |  |  |  |  |  |  |  | false |

---

### 9999 — Other Expense

| Field | Value |
|---|---|
| **account_number** | 9999 |
| **display_name** | Other Expense |
| **account_type** | Personal Expense |
| **sub_type** | Other Expense |
| **entity_types** | personal |
| **status** | current |
| **section** | expense |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 9999 |
| **notes** | Catch-all for personal expenses that cannot be auto-categorized. Monitor balance as a data quality metric. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Uncategorized Expense | default | personal | current | HelpCircle | #9ca3af | Catch-all for personal expenses that cannot be auto-categorized. |  |  |  |  |  |  | false |

---

## Cost of Goods Sold

_6 root accounts, 6 templates_

### 5000 — Materials

| Field | Value |
|---|---|
| **account_number** | 5000 |
| **display_name** | Materials |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Materials |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5000 |
| **notes** | Raw materials, components, and finished goods purchased for resale. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Materials | library | sole_prop|partnership|s_corp|c_corp | current | Package | #B07A1A |  | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

### 5100 — Merchant Fees (COGS)

| Field | Value |
|---|---|
| **account_number** | 5100 |
| **display_name** | Merchant Fees (COGS) |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Merchant Fees (COGS) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5100 |
| **notes** | Payment processing fees tied directly to a specific sale. Distinct from OPEX bank fees (6800). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Payment Processing Fees | library | sole_prop|partnership|s_corp|c_corp | current | CreditCard | #C0392B |  | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

### 5200 — Fulfillment

| Field | Value |
|---|---|
| **account_number** | 5200 |
| **display_name** | Fulfillment |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Fulfillment |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5200 |
| **notes** | Shipping, packaging, and warehousing costs directly tied to fulfilling orders. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Shipping & Fulfillment | library | sole_prop|partnership|s_corp|c_corp | current | Truck | #3B82F6 |  | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

### 5300 — Direct Labor

| Field | Value |
|---|---|
| **account_number** | 5300 |
| **display_name** | Direct Labor |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Direct Labor |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5300 |
| **notes** | Wages paid to workers directly involved in producing goods or delivering services. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Direct Labor | library | sole_prop|partnership|s_corp|c_corp | current | Users | #25633F |  | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

### 5350 — Subcontractors (COGS)

| Field | Value |
|---|---|
| **account_number** | 5350 |
| **display_name** | Subcontractors (COGS) |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Subcontractors (COGS) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5350 |
| **notes** | Project subcontractors whose cost is directly tied to revenue delivery. Distinct from OPEX contractors (6450). |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Subcontractors | library | sole_prop|partnership|s_corp|c_corp | current | Briefcase | #876029 |  | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

### 5400 — Hosting & Cloud (COGS)

| Field | Value |
|---|---|
| **account_number** | 5400 |
| **display_name** | Hosting & Cloud (COGS) |
| **account_type** | Cost of Goods Sold |
| **sub_type** | Hosting & Cloud (COGS) |
| **entity_types** | sole_prop|partnership|s_corp|c_corp |
| **status** | current |
| **section** | cogs |
| **is_bridge** | false |
| **is_custodial_eligible** | false |
| **is_register_account** | false |
| **default_icon** |  |
| **default_color** |  |
| **sort_order** | 5400 |
| **notes** | Infrastructure costs that scale with usage and directly support product delivery. |

**Templates (1):**

| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Hosting & Cloud | library | sole_prop|partnership|s_corp|c_corp | current | Cloud | #0EA5E9 | Hosting and cloud costs that scale with usage and directly deliver your product. Flat-fee internal tools go to 6050. | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |

---

## Appendix: Tax Line Mapping Reference

The following accounts have non-null tax line mappings:

| account_number | sub_order | display_name | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |
|---|---|---|---|---|---|---|---|---|---|
| 4650 | 1 | Rental Income |  |  |  |  |  |  | true |
| 4700 | 1 | Product Sales | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |
| 4750 | 1 | Service Revenue | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |
| 4800 | 1 | Returns & Refunds | Schedule C: Line 2 | Form 1120-S: Line 1b |  |  |  |  | false |
| 4800 | 2 | Discounts | Schedule C: Line 2 | Form 1120-S: Line 1b |  |  |  |  | false |
| 4850 | 1 | Subscription Revenue | Schedule C: Line 1 | Form 1120-S: Line 1a |  |  |  |  | false |
| 4900 | 1 | Interest Income |  |  |  |  |  |  | true |
| 4900 | 2 | Gain on Sale of Assets |  |  |  |  |  |  | true |
| 4900 | 3 | Other Income |  |  |  |  |  |  | true |
| 5000 | 1 | Materials | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 5100 | 1 | Payment Processing Fees | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 5200 | 1 | Shipping & Fulfillment | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 5300 | 1 | Direct Labor | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 5350 | 1 | Subcontractors | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 5400 | 1 | Hosting & Cloud | Schedule C: Line 4 | Form 1120-S: Line 2 |  |  |  |  | false |
| 6000 | 1 | Advertising | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 6000 | 2 | Content Creation | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 6000 | 3 | SEO & Marketing Tools | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 6000 | 4 | Sponsorships & Influencers | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 6000 | 5 | Business Gifts | Schedule C: Line 8 | Form 1120-S: Line 16 |  |  |  |  | false |
| 6050 | 1 | Software & Subscriptions | Schedule C: Line 22 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6100 | 1 | Office Supplies | Schedule C: Line 18 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6100 | 2 | Printing & Postage | Schedule C: Line 18 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6150 | 1 | Rent | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 6150 | 2 | Co-Working Space | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 6150 | 3 | Parking & Storage | Schedule C: Line 20b | Form 1120-S: Line 11 |  |  |  |  | false |
| 6150 | 4 | Equipment Rental | Schedule C: Line 20a | Form 1120-S: Line 11 |  |  |  |  | true |
| 6200 | 1 | Utilities | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6200 | 2 | Business Internet | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6200 | 3 | Business Phone | Schedule C: Line 25 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6250 | 1 | Legal & Professional Fees | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6250 | 2 | Accounting & Bookkeeping | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6250 | 3 | Consulting Fees | Schedule C: Line 17 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6300 | 1 | Business Meals: Client | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 50 | false |
| 6300 | 2 | Client Entertainment | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 0 | false |
| 6300 | 3 | Company Events & Parties | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 100 | false |
| 6300 | 4 | Employer Meals: On-Premises | Schedule C: Line 24b | Form 1120-S: Line 20 |  |  |  | 0 | false |
| 6350 | 1 | Business Insurance | Schedule C: Line 15 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6350 | 2 | Cyber Liability Insurance | Schedule C: Line 15 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6400 | 1 | Salaries & Wages | Schedule C: Line 26 | Form 1120-S: Line 8 | Form 1065: Line 9 | Form 1120: Line 13 |  |  | true |
| 6400 | 2 | Employer Payroll Taxes | Schedule C: Line 23 | Form 1120-S: Line 12 | Form 1065: Line 14 | Form 1120: Line 17 |  |  | true |
| 6400 | 3 | Employee Benefits | Schedule C: Line 14 | Form 1120-S: Line 18 | Form 1065: Line 19 | Form 1120: Line 24 |  |  | true |
| 6400 | 4 | Officer Compensation | Schedule C: Line 26 | Form 1120-S: Line 7 |  | Form 1120: Line 12 |  |  | true |
| 6400 | 5 | Employer Retirement Contributions | Schedule C: Line 19 | Form 1120-S: Line 17 | Form 1065: Line 18 | Form 1120: Line 23 |  |  | true |
| 6450 | 1 | Independent Contractors | Schedule C: Line 11 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6500 | 1 | Business Travel | Schedule C: Line 24a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6500 | 2 | Conference & Events | Schedule C: Line 24a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6550 | 1 | Vehicle Expenses | Schedule C: Line 9 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6550 | 3 | Vehicle Lease (Line 20a) | Schedule C: Line 9 | Form 1120-S: Line 20 |  |  |  |  | false |
| 6600 | 1 | Repairs & Maintenance | Schedule C: Line 21 | Form 1120-S: Line 9 (Repairs and maintenance) |  |  |  |  | false |
| 6650 | 1 | Education & Training | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6700 | 1 | Dues & Memberships | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6750 | 1 | Interest Expense | Schedule C: Line 16b | Form 1120-S: Line 13 |  |  |  |  | false |
| 6800 | 1 | Bank Fees | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6850 | 1 | Research & Development | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 6900 | 1 | Bad Debt Expense | Schedule C: Line 27a (Part V) | Form 1120-S: Line 10 |  |  |  |  | false |
| 6950 | 1 | Recruiting & Hiring | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 7000 | 1 | Charitable Contributions | Schedule A: Itemized Deductions (not Schedule C) | Form 1120-S: Schedule K, Line 12a |  |  |  |  | false |
| 7050 | 1 | Business Taxes & Licenses | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  |  | false |
| 7050 | 2 | State Pass-Through Entity Tax (PTET) | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  |  | false |
| 7050 | 3 | Penalties & Fines | Schedule C: Line 23 | Form 1120-S: Line 12 |  |  |  | 0 | true |
| 7100 | 1 | Commissions & Fees | Schedule C: Line 10 | Form 1120-S: Line 20 | Form 1065: Line 10 | Form 1120: Line 20 |  |  | true |
| 7250 | 1 | Property Management |  |  |  |  |  |  | true |
| 7250 | 2 | Repairs |  |  |  |  |  |  | true |
| 7250 | 3 | Insurance |  |  |  |  |  |  | true |
| 7250 | 4 | Property Taxes |  |  |  |  |  |  | true |
| 7250 | 5 | Mortgage Interest |  |  |  |  |  |  | true |
| 7250 | 6 | HOA |  |  |  |  |  |  | true |
| 7250 | 7 | Utilities |  |  |  |  |  |  | true |
| 7250 | 8 | Supplies |  |  |  |  |  |  | true |
| 8000 | 1 | Depreciation Expense | Schedule C: Line 13 (Depreciation & Section 179) | Form 1120-S: Line 14 |  |  |  |  | false |
| 8100 | 1 | Amortization Expense | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 8200 | 1 | Home Office | Schedule C: Line 30 (Form 8829) | Form 1120-S: Line 17 (Other deductions) |  |  |  |  | false |
| 8200 | 2 | Home Office - Actual Expense | Schedule C: Line 30 (Form 8829) | Form 1120-S: Line 17 (Other deductions) |  |  |  |  | false |
| 8999 | 1 | Uncategorized Expense | Schedule C: Line 27a | Form 1120-S: Line 20 |  |  |  |  | false |
| 9990 | 1 | Mortgage Interest |  |  |  |  |  |  | true |
| 9990 | 2 | Property Tax |  |  |  |  |  |  | true |
| 9990 | 3 | Insurance |  |  |  |  |  |  | true |
| 9990 | 4 | Repairs |  |  |  |  |  |  | true |
| 9990 | 5 | Property Management |  |  |  |  |  |  | true |
| 9990 | 6 | Utilities |  |  |  |  |  |  | true |
| 9990 | 7 | HOA |  |  |  |  |  |  | true |
| 9990 | 8 | Supplies |  |  |  |  |  |  | true |

---

*Generated from live database queries on 2026-09-26.*

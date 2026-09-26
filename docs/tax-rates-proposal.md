# Tax Rates Table Proposal

## Problem

Several account notes hardcode IRS rates, limits, and thresholds that change annually:

- **6550** — Standard mileage rate (70 cents/mile for 2025)
- **8000** — Section 179 limit ($2.56M for 2026), bonus depreciation percentage
- **8200.1** — Home office simplified method ($5/sq ft, max 300 sq ft)
- **6850** — R&D expensing vs amortization rules
- **6450** — 1099-NEC filing threshold ($600, changing to $2,000 in 2026)
- **6300** — Meals deductible percentages (50%, 0%, 100%)

These values go stale when the IRS updates them. Notes now reference "the tax_rates table" but no such table exists yet.

## Proposal

### Table: `tax_rates`

```sql
CREATE TABLE tax_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_year int NOT NULL,
  rate_key text NOT NULL,
  rate_label text NOT NULL,
  numeric_value numeric,
  text_value text,
  effective_date date,
  expiry_date date,
  source text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (tax_year, rate_key)
);
```

### Columns

| Column | Purpose |
|---|---|
| `tax_year` | IRS tax year the rate applies to (e.g. 2025, 2026) |
| `rate_key` | Stable machine key (e.g. `standard_mileage_rate`, `section_179_limit`, `home_office_simplified_rate`, `home_office_simplified_max_sqft`, `bonus_depreciation_pct`, `rd_domestic_expensing`, `f1099_nec_threshold`, `meals_client_deductible_pct`, `meals_entertainment_deductible_pct`, `meals_employer_on_premises_deductible_pct`, `meals_company_event_deductible_pct`) |
| `rate_label` | Human-readable label for display (e.g. "Standard Mileage Rate", "Section 179 Limit") |
| `numeric_value` | For numeric rates (70, 2.56, 5, 300, 50, 0, 100) |
| `text_value` | For non-numeric rules (e.g. "full expensing", "amortize over 5 years") |
| `effective_date` | When the rate takes effect |
| `expiry_date` | When the rate expires (null = still active) |
| `source` | Citation (e.g. "IRS Rev. Proc. 2024-45", "OBBBA Section 1091", "TCJA Section 274(o)") |

### RLS

Read-only for all authenticated users. Only admins can insert/update. No user-specific rates.

### Seeded keys (2025 and 2026)

| rate_key | 2025 | 2026 | source |
|---|---|---|---|
| `standard_mileage_rate` | 70 (cents) | TBD | IRS Rev. Proc. |
| `section_179_limit` | 1.22M | 2.56M | IRS inflation adjustment |
| `bonus_depreciation_pct` | 40 | 0 | TCJA phase-out |
| `home_office_simplified_rate` | 5 | 5 | IRS |
| `home_office_simplified_max_sqft` | 300 | 300 | IRS |
| `rd_domestic_expensing` | amortize over 5 years | full expensing | OBBBA Section 1091 |
| `f1099_nec_threshold` | 600 | 2000 | OBBBA |
| `meals_client_deductible_pct` | 50 | 50 | TCJA |
| `meals_entertainment_deductible_pct` | 0 | 0 | TCJA |
| `meals_employer_on_premises_deductible_pct` | 50 | 0 | TCJA Section 274(o), effective 2026 |
| `meals_company_event_deductible_pct` | 100 | 100 | TCJA |

### Usage

1. **Notes rendering**: When displaying account notes, replace "the tax_rates table" references with the current year's value from the table, formatted as a label (e.g. "Standard Mileage Rate: 70¢/mile (2025)").

2. **Deductible percentages**: The `deductible_pct` column on `account_templates` already stores the static percentage. The tax_rates table would let us show the year-specific rate alongside it, and flag when the template value is out of date.

3. **Admin panel**: A "Tax Rates" tab in the admin panel would let an admin add new year rates as IRS publishes them, without touching migrations or notes.

4. **1099 threshold**: The 6450 note would render the current threshold from the table instead of hardcoding "$600" or "$2,000".

### Not built yet

This is a proposal only. No table, no seeding, no UI. Build after Phase 6 and Phase 8 are complete.

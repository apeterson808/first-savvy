-- Phase 5 follow-up F1: Remove remaining hardcoded rates, limits, and years from notes

-- 8000 root: remove Section 179 limit and bonus depreciation year reference
UPDATE chart_of_accounts SET notes = 'Non-cash periodic expense for fixed asset wear. Pairs with Accumulated Depreciation (1970). Bonus depreciation and Section 179 limits are set in the tax_rates table.', updated_at = now()
WHERE account_number = 8000;

-- 6850 root: remove "OBBBA 2026 — TCJA amortization reversed"
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Product R&D, prototype testing, and technology development. Enables R&D tax credit capture. Domestic R&D expensing rules are set in the tax_rates table.', updated_at = now()
WHERE account_number = 6850;

-- 8200.1 template: remove "$5/sq ft, max 300 sq ft"
UPDATE account_templates SET notes = 'Use IRS simplified method or actual expense method. Document square footage. Simplified method rate and max are set in the tax_rates table.', updated_at = now()
WHERE account_number = 8200 AND sub_order = 1;

-- 6300 root: fix attribution — on-premises employer meals 0% is TCJA Section 274(o), not OBBBA
UPDATE chart_of_accounts SET notes = 'Root category — ROLLUP ONLY. Business meals and entertainment. Client meals 50% deductible; client entertainment 0% deductible; employer on-premises meals 0% deductible under TCJA Section 274(o), effective 2026. Personal entertainment posts to 9950.', updated_at = now()
WHERE account_number = 6300;

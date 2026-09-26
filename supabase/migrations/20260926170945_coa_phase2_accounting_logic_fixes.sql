-- Phase 2: Accounting Logic Fixes
-- System tables only (chart_of_accounts, account_templates). Never modify real user records.

-- 2.1 Rename 9900.2 "Mortgage" to "Mortgage Interest & Escrow"
UPDATE account_templates
  SET default_display_name = 'Mortgage Interest & Escrow',
      notes = 'Mortgage interest, escrow payments (property tax, insurance). Principal portion is a transfer to the liability account.',
      updated_at = now()
  WHERE account_number = 9900 AND sub_order = 2;

-- 2.1 Rename 9920.3 "Auto Loan Payment" to "Auto Loan Interest"
UPDATE account_templates
  SET default_display_name = 'Auto Loan Interest',
      notes = 'Interest portion of auto loan payment. Principal portion is a transfer to the liability account.',
      updated_at = now()
  WHERE account_number = 9920 AND sub_order = 3;

-- 2.2 Remove "tax refunds" from 7960.1 note. Add tax refund guidance.
UPDATE account_templates
  SET notes = 'Social Security, unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income.',
      updated_at = now()
  WHERE account_number = 7960 AND sub_order = 1;

UPDATE chart_of_accounts
  SET notes = 'Social Security, unemployment, disability, and stimulus payments. Tax refunds post as a negative amount against 9970, not as income.',
      updated_at = now()
  WHERE account_number = 7960;

-- 2.3 Create new personal sub under 2200 Personal Loan: "Loans from Family & Friends"
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes)
VALUES (2200, 4, 'library', 'Loans from Family & Friends', ARRAY['personal'], 'current',
  'Informal loans from family or friends. Track repayment terms and interest if applicable.');

-- 2.3 Remove personal from 2800 (root and subs)
UPDATE chart_of_accounts
  SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp'],
      updated_at = now()
  WHERE account_number = 2800;

UPDATE account_templates
  SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp'],
      updated_at = now()
  WHERE account_number = 2800 AND sub_order = 1;

-- 2.3 Add personal to 1850 root entity_types
UPDATE chart_of_accounts
  SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp', 'personal'],
      updated_at = now()
  WHERE account_number = 1850;

-- 2.3 Add personal subs under 1850: "Reimbursable Expenses" (sub_order 2) and "Loans to Family & Friends" (sub_order 3)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes)
VALUES
  (1850, 2, 'library', 'Reimbursable Expenses', ARRAY['personal'], 'current',
   'Work or business expenses paid personally that will be reimbursed.'),
  (1850, 3, 'library', 'Loans to Family & Friends', ARRAY['personal'], 'current',
   'Money lent to family or friends. Track repayment terms.');

-- 2.4 Remove c_corp from 3700 (root and subs)
UPDATE chart_of_accounts
  SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp'],
      updated_at = now()
  WHERE account_number = 3700;

UPDATE account_templates
  SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp'],
      updated_at = now()
  WHERE account_number = 3700 AND sub_order = 1;

-- 2.4 Remove c_corp from 3800 (root)
UPDATE chart_of_accounts
  SET entity_types = ARRAY['personal', 'sole_prop', 'partnership', 's_corp'],
      updated_at = now()
  WHERE account_number = 3800;

-- 2.4 Restrict 3800.1 "Owner Draw & Distributions" to personal, sole_prop, partnership
UPDATE account_templates
  SET entity_types = ARRAY['personal', 'sole_prop', 'partnership'],
      updated_at = now()
  WHERE account_number = 3800 AND sub_order = 1;

-- 2.4 Create s_corp-only sub under 3800: "Shareholder Distributions"
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, status, notes)
VALUES (3800, 2, 'library', 'Shareholder Distributions', ARRAY['s_corp'], 'current',
  'Distributions to shareholders. Reduces AAA (3500.2). Not an expense.');

-- 2.5 Restrict 8200 Home Office (root and subs) to sole_prop only
UPDATE chart_of_accounts
  SET entity_types = ARRAY['sole_prop'],
      notes = 'Sole proprietors only. Corporations reimburse owners through an accountable plan; partners use unreimbursed partner expenses.',
      updated_at = now()
  WHERE account_number = 8200;

UPDATE account_templates
  SET entity_types = ARRAY['sole_prop'],
      updated_at = now()
  WHERE account_number = 8200;

-- 2.6 Restrict 7050.2 PTET to partnership and s_corp only
UPDATE account_templates
  SET entity_types = ARRAY['partnership', 's_corp'],
      updated_at = now()
  WHERE account_number = 7050 AND sub_order = 2;

-- 2.7 Remove sole_prop and partnership from 3500 (root and subs)
UPDATE chart_of_accounts
  SET entity_types = ARRAY['s_corp', 'c_corp'],
      notes = 'Cumulative net profit retained in the business. S-corps also track AAA sub-account. Sole props and partnerships close profit to 3200 and 3300 respectively.',
      updated_at = now()
  WHERE account_number = 3500;

UPDATE account_templates
  SET entity_types = ARRAY['s_corp', 'c_corp'],
      updated_at = now()
  WHERE account_number = 3500 AND sub_order = 1;

-- 2.8 Add note to 9900.8 Home Improvement
UPDATE account_templates
  SET notes = 'Renovations and upgrades. Capital improvements add to your home''s cost basis (1400) rather than being spending.',
      updated_at = now()
  WHERE account_number = 9900 AND sub_order = 8;

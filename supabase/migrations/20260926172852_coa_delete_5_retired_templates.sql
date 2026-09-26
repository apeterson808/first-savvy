-- Permanently delete 5 retired templates that have no user accounts or transactions referencing them.
-- No FK constraints point at account_templates, so no cascade risk.
-- Leave sub_order gaps as-is (do not renumber).
-- Keep status='retired' mechanism in place for future use.

DELETE FROM account_templates
WHERE id IN (
  '45a8311c-aecc-49e5-9229-2cfdc9b23cba',  -- 1250.1 Retirement Account
  'd2d60f86-cd24-4dbb-8a13-42c38d06d190',  -- 2900.2 SBA Loan
  '459f02c4-f4dc-4479-864a-7b54f2a8fe1a',  -- 6550.2 Mileage Log
  '7ac8d4b0-3b75-4727-aa72-37d9634ea610',  -- 9900.15 Utilities
  '82aeb388-ecec-46d5-8af2-aee852764ac9'   -- 9940.9 Personal Care
);

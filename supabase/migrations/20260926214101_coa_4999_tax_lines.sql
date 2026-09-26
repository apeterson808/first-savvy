-- 4999 root: set all four business tax lines
UPDATE chart_of_accounts SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 6',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 5',
  tax_line_mapping_partnership = 'Form 1065: Line 7',
  tax_line_mapping_c_corp = 'Form 1120: Line 10'
WHERE account_number = 4999;

-- 4999.1 sub: set all four business tax lines
UPDATE account_templates SET
  tax_line_mapping_sole_prop = 'Schedule C: Line 6',
  tax_line_mapping_s_corp = 'Form 1120-S: Line 5',
  tax_line_mapping_partnership = 'Form 1065: Line 7',
  tax_line_mapping_c_corp = 'Form 1120: Line 10'
WHERE account_number = 4999 AND sub_order = 1;
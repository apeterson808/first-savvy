-- Remove all CPA review flags
UPDATE chart_of_accounts SET needs_cpa_review = false WHERE needs_cpa_review = true;
UPDATE account_templates SET needs_cpa_review = false WHERE needs_cpa_review = true;

-- Convert all recommended accounts to current status
UPDATE chart_of_accounts SET status = 'current' WHERE status = 'recommended';

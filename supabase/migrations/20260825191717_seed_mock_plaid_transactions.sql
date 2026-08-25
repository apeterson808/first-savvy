-- Seed mock transactions for Andrew Peterson (profile 761b9597-16b7-454d-9a64-861b60cffe13)
-- Simulates data imported via Plaid for: Personal Checking, Personal Savings, Personal Credit Card
-- All transactions are 'pending' so the user can practice categorizing them.

DO $$
DECLARE
  v_user_id uuid := '63ce77df-c1b4-41c5-938c-10ffb5b14c8c';
  v_profile_id uuid := '761b9597-16b7-454d-9a64-861b60cffe13';
  v_checking_id uuid := 'cc413f10-aa86-4b87-97fc-a2292f0d9163';
  v_savings_id uuid := '6d6cfd27-7362-4ab8-af76-0d816ed6260c';
  v_credit_card_id uuid := '2edeec94-6f6e-47c3-83e7-0f3a5e5bd31a';
  v_t1_checking uuid;
  v_t1_savings uuid;
  v_t2_checking uuid;
  v_t2_savings uuid;
  v_cc_pay_checking uuid;
  v_cc_pay_cc uuid;
BEGIN
  -- Update account balances and metadata to simulate Plaid connection
  UPDATE user_chart_of_accounts SET
    current_balance = 8420.55,
    available_balance = 8420.55,
    bank_balance = 8420.55,
    institution_name = 'Chase',
    account_number_last4 = '4821',
    official_name = 'CHASE TOTAL CHECKING',
    last_sync_date = now(),
    last_synced_at = now(),
    routing_number = '021000021'
  WHERE id = v_checking_id;

  UPDATE user_chart_of_accounts SET
    current_balance = 25800.00,
    available_balance = 25800.00,
    bank_balance = 25800.00,
    institution_name = 'Chase',
    account_number_last4 = '6730',
    official_name = 'CHASE SAVINGS',
    last_sync_date = now(),
    last_synced_at = now(),
    routing_number = '021000021'
  WHERE id = v_savings_id;

  UPDATE user_chart_of_accounts SET
    current_balance = -1847.32,
    available_balance = -1847.32,
    bank_balance = -1847.32,
    institution_name = 'Chase',
    account_number_last4 = '9156',
    official_name = 'CHASE SAPPHIRE PREFERRED',
    credit_limit = 15000.00,
    last_sync_date = now(),
    last_synced_at = now()
  WHERE id = v_credit_card_id;

  -- ===== LAST MONTH (July 2026) =====

  INSERT INTO transactions (id, date, description, amount, type, status, source, bank_account_id, profile_id, user_id, include_in_reports, original_description, fitid, cleared_status)
  VALUES
    (gen_random_uuid(), '2026-07-03', 'PAYROLL ACME CORP DIRECT DEP', 3250.00, 'income', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'PAYROLL ACME CORP DIRECT DEP', '2026070301', 'cleared'),
    (gen_random_uuid(), '2026-07-17', 'PAYROLL ACME CORP DIRECT DEP', 3250.00, 'income', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'PAYROLL ACME CORP DIRECT DEP', '2026071701', 'cleared'),
    (gen_random_uuid(), '2026-07-02', 'RENT PAYMENT LAKESHIRE APTS', 1850.00, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'RENT PAYMENT LAKESHIRE APTS', '2026070201', 'cleared'),
    (gen_random_uuid(), '2026-07-05', 'VENMO CASHOUT PAYOUT', 120.00, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'VENMO CASHOUT PAYOUT', '2026070501', 'cleared'),
    (gen_random_uuid(), '2026-07-06', 'WHOLE FOODS MARKET STORE 104', 87.43, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'WHOLE FOODS MARKET STORE 104', '2026070601', 'cleared'),
    (gen_random_uuid(), '2026-07-08', 'SHELL OIL 5734 GAS STATION', 52.18, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'SHELL OIL 5734 GAS STATION', '2026070801', 'cleared'),
    (gen_random_uuid(), '2026-07-10', 'NETFLIX MONTHLY SUBSCRIPTION', 15.49, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'NETFLIX MONTHLY SUBSCRIPTION', '2026071001', 'cleared'),
    (gen_random_uuid(), '2026-07-12', 'CITY OF SPRINGFIELD UTILITIES', 142.67, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CITY OF SPRINGFIELD UTILITIES', '2026071201', 'cleared'),
    (gen_random_uuid(), '2026-07-14', 'TRADER JOES STORE 389', 63.22, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TRADER JOES STORE 389', '2026071401', 'cleared'),
    (gen_random_uuid(), '2026-07-15', 'COMCAST XFINITY INTERNET', 89.99, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'COMCAST XFINITY INTERNET', '2026071501', 'cleared'),
    (gen_random_uuid(), '2026-07-18', 'TARGET STORE 01542', 34.97, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TARGET STORE 01542', '2026071801', 'cleared'),
    (gen_random_uuid(), '2026-07-20', 'CHIPOTLE 2235', 14.85, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CHIPOTLE 2235', '2026072001', 'cleared'),
    (gen_random_uuid(), '2026-07-22', 'CVS PHARMACY 04821', 28.34, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CVS PHARMACY 04821', '2026072201', 'cleared'),
    (gen_random_uuid(), '2026-07-25', 'STATE FARM INSURANCE AUTO', 147.00, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'STATE FARM INSURANCE AUTO', '2026072501', 'cleared'),
    (gen_random_uuid(), '2026-07-28', 'AMAZON.COM 3AMZ8 DIGITAL', 23.99, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'AMAZON.COM 3AMZ8 DIGITAL', '2026072801', 'cleared'),
    (gen_random_uuid(), '2026-07-04', 'STARBUCKS STORE 1245', 6.75, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'STARBUCKS STORE 1245', '2026070401', 'cleared'),
    (gen_random_uuid(), '2026-07-06', 'UBER TRIP HELP.UBER.COM', 18.40, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'UBER TRIP HELP.UBER.COM', '2026070602', 'cleared'),
    (gen_random_uuid(), '2026-07-09', 'CHEESECAKE FACTORY 204', 67.83, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'CHEESECAKE FACTORY 204', '2026070901', 'cleared'),
    (gen_random_uuid(), '2026-07-11', 'APPLE.COM/BILL ITUNES', 9.99, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'APPLE.COM/BILL ITUNES', '2026071101', 'cleared'),
    (gen_random_uuid(), '2026-07-13', 'DELTA AIR LINES 0067', 312.00, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'DELTA AIR LINES 0067', '2026071301', 'cleared'),
    (gen_random_uuid(), '2026-07-16', 'HOME DEPOT 2841', 89.44, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'HOME DEPOT 2841', '2026071601', 'cleared'),
    (gen_random_uuid(), '2026-07-19', 'DOORDASH ORDER', 24.53, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'DOORDASH ORDER', '2026071901', 'cleared'),
    (gen_random_uuid(), '2026-07-23', 'SPOTIFY USA PREMIUM', 10.99, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'SPOTIFY USA PREMIUM', '2026072301', 'cleared'),
    (gen_random_uuid(), '2026-07-27', 'COSTCO WHSE 00482', 156.73, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'COSTCO WHSE 00482', '2026072701', 'cleared'),
    (gen_random_uuid(), '2026-07-31', 'INTEREST PAID CHASE SAVINGS', 32.15, 'income', 'pending', 'api', v_savings_id, v_profile_id, v_user_id, true, 'INTEREST PAID CHASE SAVINGS', '2026073101', 'cleared');

  -- Transfer: Checking -> Savings (July 15)
  v_t1_checking := gen_random_uuid();
  v_t1_savings := gen_random_uuid();

  INSERT INTO transactions (id, date, description, amount, type, status, source, bank_account_id, profile_id, user_id, include_in_reports, original_description, fitid, cleared_status, is_transfer_pair)
  VALUES
    (v_t1_checking, '2026-07-15', 'TRANSFER TO SAVINGS', 500.00, 'transfer', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TRANSFER TO SAVINGS', '2026071502', 'cleared', true),
    (v_t1_savings, '2026-07-15', 'TRANSFER FROM CHECKING', 500.00, 'transfer', 'pending', 'api', v_savings_id, v_profile_id, v_user_id, true, 'TRANSFER FROM CHECKING', '2026071503', 'cleared', true);

  UPDATE transactions SET paired_transfer_id = v_t1_savings WHERE id = v_t1_checking;
  UPDATE transactions SET paired_transfer_id = v_t1_checking WHERE id = v_t1_savings;

  -- Credit card payment (July 28)
  v_cc_pay_checking := gen_random_uuid();
  v_cc_pay_cc := gen_random_uuid();

  INSERT INTO transactions (id, date, description, amount, type, status, source, bank_account_id, profile_id, user_id, include_in_reports, original_description, fitid, cleared_status, is_transfer_pair)
  VALUES
    (v_cc_pay_checking, '2026-07-28', 'CHASE CREDIT CARD PAYMENT', 1200.00, 'credit_card_payment', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CHASE CREDIT CARD PAYMENT', '2026072802', 'cleared', true),
    (v_cc_pay_cc, '2026-07-28', 'PAYMENT RECEIVED FROM CHECKING', 1200.00, 'credit_card_payment', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'PAYMENT RECEIVED FROM CHECKING', '2026072803', 'cleared', true);

  UPDATE transactions SET paired_transfer_id = v_cc_pay_cc WHERE id = v_cc_pay_checking;
  UPDATE transactions SET paired_transfer_id = v_cc_pay_checking WHERE id = v_cc_pay_cc;

  -- ===== THIS MONTH (August 2026) =====

  INSERT INTO transactions (id, date, description, amount, type, status, source, bank_account_id, profile_id, user_id, include_in_reports, original_description, fitid, cleared_status)
  VALUES
    (gen_random_uuid(), '2026-08-01', 'PAYROLL ACME CORP DIRECT DEP', 3250.00, 'income', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'PAYROLL ACME CORP DIRECT DEP', '2026080101', 'cleared'),
    (gen_random_uuid(), '2026-08-15', 'PAYROLL ACME CORP DIRECT DEP', 3250.00, 'income', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'PAYROLL ACME CORP DIRECT DEP', '2026081501', 'cleared'),
    (gen_random_uuid(), '2026-08-10', 'PAYPAL TRANSFER FREELANCE', 450.00, 'income', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'PAYPAL TRANSFER FREELANCE', '2026081001', 'cleared'),
    (gen_random_uuid(), '2026-08-02', 'RENT PAYMENT LAKESHIRE APTS', 1850.00, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'RENT PAYMENT LAKESHIRE APTS', '2026080201', 'cleared'),
    (gen_random_uuid(), '2026-08-04', 'WHOLE FOODS MARKET STORE 104', 94.12, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'WHOLE FOODS MARKET STORE 104', '2026080401', 'cleared'),
    (gen_random_uuid(), '2026-08-06', 'SHELL OIL 5734 GAS STATION', 48.65, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'SHELL OIL 5734 GAS STATION', '2026080601', 'cleared'),
    (gen_random_uuid(), '2026-08-07', 'NETFLIX MONTHLY SUBSCRIPTION', 15.49, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'NETFLIX MONTHLY SUBSCRIPTION', '2026080701', 'cleared'),
    (gen_random_uuid(), '2026-08-09', 'CITY OF SPRINGFIELD UTILITIES', 138.44, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CITY OF SPRINGFIELD UTILITIES', '2026080901', 'cleared'),
    (gen_random_uuid(), '2026-08-11', 'COMCAST XFINITY INTERNET', 89.99, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'COMCAST XFINITY INTERNET', '2026081101', 'cleared'),
    (gen_random_uuid(), '2026-08-12', 'TRADER JOES STORE 389', 71.08, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TRADER JOES STORE 389', '2026081201', 'cleared'),
    (gen_random_uuid(), '2026-08-14', 'TARGET STORE 01542', 42.53, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TARGET STORE 01542', '2026081401', 'cleared'),
    (gen_random_uuid(), '2026-08-16', 'CHIPOTLE 2235', 16.42, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CHIPOTLE 2235', '2026081601', 'uncleared'),
    (gen_random_uuid(), '2026-08-18', 'CVS PHARMACY 04821', 22.17, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'CVS PHARMACY 04821', '2026081801', 'uncleared'),
    (gen_random_uuid(), '2026-08-20', 'STATE FARM INSURANCE AUTO', 147.00, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'STATE FARM INSURANCE AUTO', '2026082001', 'uncleared'),
    (gen_random_uuid(), '2026-08-22', 'AMAZON.COM 3AMZ8 DIGITAL', 31.49, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'AMAZON.COM 3AMZ8 DIGITAL', '2026082201', 'uncleared'),
    (gen_random_uuid(), '2026-08-24', 'WALMART SUPERCENTER 00482', 58.71, 'expense', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'WALMART SUPERCENTER 00482', '2026082401', 'uncleared'),
    (gen_random_uuid(), '2026-08-03', 'STARBUCKS STORE 1245', 7.15, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'STARBUCKS STORE 1245', '2026080301', 'cleared'),
    (gen_random_uuid(), '2026-08-05', 'UBER TRIP HELP.UBER.COM', 22.30, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'UBER TRIP HELP.UBER.COM', '2026080501', 'cleared'),
    (gen_random_uuid(), '2026-08-08', 'CHEESECAKE FACTORY 204', 54.28, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'CHEESECAKE FACTORY 204', '2026080801', 'cleared'),
    (gen_random_uuid(), '2026-08-10', 'APPLE.COM/BILL ITUNES', 9.99, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'APPLE.COM/BILL ITUNES', '2026081002', 'cleared'),
    (gen_random_uuid(), '2026-08-13', 'AIRBNB STAY 4 NIGHTS', 487.00, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'AIRBNB STAY 4 NIGHTS', '2026081301', 'cleared'),
    (gen_random_uuid(), '2026-08-15', 'HOME DEPOT 2841', 67.22, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'HOME DEPOT 2841', '2026081502', 'cleared'),
    (gen_random_uuid(), '2026-08-17', 'DOORDASH ORDER', 31.87, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'DOORDASH ORDER', '2026081701', 'uncleared'),
    (gen_random_uuid(), '2026-08-19', 'SPOTIFY USA PREMIUM', 10.99, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'SPOTIFY USA PREMIUM', '2026081901', 'uncleared'),
    (gen_random_uuid(), '2026-08-21', 'PETSMART 0142', 43.88, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'PETSMART 0142', '2026082101', 'uncleared'),
    (gen_random_uuid(), '2026-08-23', 'COSTCO WHSE 00482', 198.45, 'expense', 'pending', 'api', v_credit_card_id, v_profile_id, v_user_id, true, 'COSTCO WHSE 00482', '2026082301', 'uncleared'),
    (gen_random_uuid(), '2026-08-24', 'INTEREST PAID CHASE SAVINGS', 34.82, 'income', 'pending', 'api', v_savings_id, v_profile_id, v_user_id, true, 'INTEREST PAID CHASE SAVINGS', '2026082402', 'cleared');

  -- Transfer: Checking -> Savings (August 15)
  v_t2_checking := gen_random_uuid();
  v_t2_savings := gen_random_uuid();

  INSERT INTO transactions (id, date, description, amount, type, status, source, bank_account_id, profile_id, user_id, include_in_reports, original_description, fitid, cleared_status, is_transfer_pair)
  VALUES
    (v_t2_checking, '2026-08-15', 'TRANSFER TO SAVINGS', 750.00, 'transfer', 'pending', 'api', v_checking_id, v_profile_id, v_user_id, true, 'TRANSFER TO SAVINGS', '2026081502', 'cleared', true),
    (v_t2_savings, '2026-08-15', 'TRANSFER FROM CHECKING', 750.00, 'transfer', 'pending', 'api', v_savings_id, v_profile_id, v_user_id, true, 'TRANSFER FROM CHECKING', '2026081503', 'cleared', true);

  UPDATE transactions SET paired_transfer_id = v_t2_savings WHERE id = v_t2_checking;
  UPDATE transactions SET paired_transfer_id = v_t2_checking WHERE id = v_t2_savings;

  -- Create opening balance journal entries for the three funded accounts
  PERFORM create_opening_balance_journal_entry(
    v_profile_id, v_user_id, v_checking_id, 8420.55, '2026-07-01', 'Personal Checking', 'asset'
  );
  PERFORM create_opening_balance_journal_entry(
    v_profile_id, v_user_id, v_savings_id, 25800.00, '2026-07-01', 'Personal Savings', 'asset'
  );
  PERFORM create_opening_balance_journal_entry(
    v_profile_id, v_user_id, v_credit_card_id, -1847.32, '2026-07-01', 'Personal Credit Cards', 'liability'
  );

END $;
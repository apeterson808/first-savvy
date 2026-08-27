/*
# Add expanded library templates for personal and business accounts

1. New account_templates added (all tier = 'library'):
   Personal Assets:
   - 1150: High-Yield Savings (personal), Home Down Payment Fund (personal)
   - 1250: SEP IRA (personal, sole_prop), SIMPLE IRA (personal, sole_prop)
   - 1270: Bitcoin (personal), Ethereum (personal)

   Personal Liabilities:
   - 2250: RV / Boat Loan (personal)

   Personal Expenses:
   - 6500: Prescriptions (personal)
   - 6600: Elder Care (personal)
   - 6700: Online Courses & Certifications (personal)
   - 6900: Flights (personal), Hotels & Lodging (personal)
   - 7000: Books & Reading (personal), Gaming (personal)
   - 7100: Pet Food (personal), Vet Bills (personal)
   - 7300: Religious / Church Giving (personal)
   - 7400: Quarterly Estimated Taxes (personal, sole_prop)

   Business Expenses:
   - 8050: Domain & Hosting (sole_prop, partnership, s_corp, c_corp)
   - 8150: Home Office Deduction (sole_prop)
   - 8200: Phone & Internet (Business) (sole_prop, partnership, s_corp, c_corp)
   - 8350: Workers Comp (sole_prop, partnership, s_corp, c_corp),
           Health Insurance (Business) (sole_prop, partnership, s_corp, c_corp)
   - 8400: 401(k) Match / Employer Contributions (partnership, s_corp, c_corp)
   - 8500: Ground Transportation (sole_prop, partnership, s_corp, c_corp)
   - 8550: Vehicle Fuel (sole_prop, partnership, s_corp, c_corp),
           Vehicle Maintenance (sole_prop, partnership, s_corp, c_corp)
   - 8650: Books & Publications (sole_prop, partnership, s_corp, c_corp),
           Conference & Event Registration (sole_prop, partnership, s_corp, c_corp)
   - 8700: Trade Association Dues (sole_prop, partnership, s_corp, c_corp)
   - 8850: Credit Card Interest (Business) (sole_prop, partnership, s_corp, c_corp)

2. Security
   - No RLS or policy changes — only data inserts to existing table.
*/

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes)
VALUES
  -- Personal Assets: 1150 Savings
  (1150, 10, 'library', 'High-Yield Savings', ARRAY['personal'], 'High-yield savings account, typically online banks offering above-average APY.'),
  (1150, 11, 'library', 'Home Down Payment Fund', ARRAY['personal'], 'Earmarked savings for a future home purchase.'),

  -- Personal Assets: 1250 Retirement
  (1250, 10, 'library', 'SEP IRA', ARRAY['personal','sole_prop'], 'Simplified Employee Pension IRA for self-employed and small business owners.'),
  (1250, 11, 'library', 'SIMPLE IRA', ARRAY['personal','sole_prop'], 'Savings Incentive Match Plan for Employees — common for small businesses.'),

  -- Personal Assets: 1270 Crypto
  (1270, 10, 'library', 'Bitcoin', ARRAY['personal'], 'Bitcoin holdings tracked as a separate balance.'),
  (1270, 11, 'library', 'Ethereum', ARRAY['personal'], 'Ethereum holdings tracked as a separate balance.'),

  -- Personal Liabilities: 2250
  (2250, 10, 'library', 'RV / Boat Loan', ARRAY['personal'], 'Loan for an RV, boat, or other recreational vehicle.'),

  -- Personal Expenses: 6500 Health
  (6500, 10, 'library', 'Prescriptions', ARRAY['personal'], 'Pharmacy and prescription medication costs.'),

  -- Personal Expenses: 6600 Family
  (6600, 10, 'library', 'Elder Care', ARRAY['personal'], 'Adult day care, in-home care, or assisted living expenses.'),

  -- Personal Expenses: 6700 Education
  (6700, 10, 'library', 'Online Courses & Certifications', ARRAY['personal'], 'Online learning platforms, professional certifications, and course fees.'),

  -- Personal Expenses: 6900 Travel
  (6900, 10, 'library', 'Flights', ARRAY['personal'], 'Airfare and flight bookings.'),
  (6900, 11, 'library', 'Hotels & Lodging', ARRAY['personal'], 'Hotels, rentals, and other lodging costs.'),

  -- Personal Expenses: 7000 Entertainment
  (7000, 10, 'library', 'Books & Reading', ARRAY['personal'], 'Books, e-books, audiobooks, and reading subscriptions.'),
  (7000, 11, 'library', 'Gaming', ARRAY['personal'], 'Video games, in-game purchases, and gaming subscriptions.'),

  -- Personal Expenses: 7100 Pets
  (7100, 10, 'library', 'Pet Food', ARRAY['personal'], 'Routine pet food and supplies.'),
  (7100, 11, 'library', 'Vet Bills', ARRAY['personal'], 'Veterinary visits, treatments, and medical costs for pets.'),

  -- Personal Expenses: 7300 Charitable
  (7300, 10, 'library', 'Religious / Church Giving', ARRAY['personal'], 'Tithes, offerings, and religious organization donations.'),

  -- Personal Expenses: 7400 Taxes
  (7400, 10, 'library', 'Quarterly Estimated Taxes', ARRAY['personal','sole_prop'], 'Quarterly estimated tax payments for freelancers and self-employed.'),

  -- Business Expenses: 8050 Software
  (8050, 10, 'library', 'Domain & Hosting', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Domain registration, web hosting, and CDN costs.'),

  -- Business Expenses: 8150 Office
  (8150, 10, 'library', 'Home Office Deduction', ARRAY['sole_prop'], 'Home office deduction for Schedule C filers — dedicated workspace portion.'),

  -- Business Expenses: 8200 Utilities
  (8200, 10, 'library', 'Phone & Internet (Business)', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Business portion of phone and internet bills.'),

  -- Business Expenses: 8350 Insurance
  (8350, 10, 'library', 'Workers Comp', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Workers compensation insurance premiums.'),
  (8350, 11, 'library', 'Health Insurance (Business)', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Business-paid health insurance premiums, including Schedule C deduction.'),

  -- Business Expenses: 8400 Payroll
  (8400, 10, 'library', '401(k) Match / Employer Contributions', ARRAY['partnership','s_corp','c_corp'], 'Employer matching and profit-sharing contributions to employee retirement plans.'),

  -- Business Expenses: 8500 Travel
  (8500, 10, 'library', 'Ground Transportation', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Uber, Lyft, taxi, train, and other ground transport on business trips.'),

  -- Business Expenses: 8550 Vehicle
  (8550, 10, 'library', 'Vehicle Fuel', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Fuel costs for business-use vehicles when tracking actual expenses.'),
  (8550, 11, 'library', 'Vehicle Maintenance', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Repairs, oil changes, tires, and maintenance for business-use vehicles.'),

  -- Business Expenses: 8650 Education
  (8650, 10, 'library', 'Books & Publications', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Professional books, trade publications, and reference materials.'),
  (8650, 11, 'library', 'Conference & Event Registration', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Conference, trade show, and professional event registration fees.'),

  -- Business Expenses: 8700 Dues
  (8700, 10, 'library', 'Trade Association Dues', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Membership dues for trade and professional associations.'),

  -- Business Expenses: 8850 Interest
  (8850, 10, 'library', 'Credit Card Interest (Business)', ARRAY['sole_prop','partnership','s_corp','c_corp'], 'Interest charges on business credit cards.')
ON CONFLICT DO NOTHING;

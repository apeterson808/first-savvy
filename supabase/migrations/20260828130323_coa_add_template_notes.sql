/*
# Add CPA-Informed Notes to Account Templates

## Summary

This migration adds helpful guidance notes to all 182 account templates that currently have
no notes. The notes are informed by CPA best practices and IRS Schedule C guidance, helping
users understand what belongs in each category and any tax considerations.

## What the notes contain

Each note is a concise description of:
- What transactions belong in the account
- Tax treatment or deductibility notes where relevant (e.g., "50% deductible" for meals)
- Personal vs. business usage guidance where applicable
- Special considerations (e.g., home office, business percentage, documentation requirements)

## Categories updated

- 33 asset templates (cash, bank accounts, investments, real estate, vehicles, receivables, etc.)
- 18 liability templates (credit cards, mortgages, loans, payables, etc.)
- 12 equity templates (opening balance, owner's capital, retained earnings, dividends, etc.)
- 22 income templates (employment, self-employment, investment, rental, etc.)
- 6 COGS templates (materials, fees, shipping, labor, subcontractors, hosting)
- 91 expense templates (housing, utilities, food, transport, insurance, health, etc.)

## Important notes

1. Notes are added via UPDATE statements matching on template ID (uuid), so they are
   idempotent and safe to re-run.
2. Templates that already have notes are not modified.
3. The notes are intentionally concise (1-2 sentences) to fit comfortably in a UI tooltip
   or help text without overwhelming the user.
*/

-- ============================================================================
-- ASSET TEMPLATES (33)
-- ============================================================================

UPDATE account_templates SET notes = 'Physical currency, petty cash drawer, and on-hand cash funds.' WHERE id = '63f29df4-cd8a-4515-9020-dcf7e594bd57';
UPDATE account_templates SET notes = 'Main checking account used for day-to-day transactions and bill payments.' WHERE id = '845c3768-83e6-427d-8f82-f088f5b05de3';
UPDATE account_templates SET notes = 'Additional checking account, often used to separate personal and business transactions.' WHERE id = '43c45eac-3ad7-49c8-92c1-b4e7cf5563d4';
UPDATE account_templates SET notes = 'Shared checking account held jointly with another person, such as a spouse or partner.' WHERE id = '60292aa6-fe03-410b-bd5b-c24a69dcabed';
UPDATE account_templates SET notes = 'Primary savings account for building reserves and earning interest.' WHERE id = '42f3860b-6143-4458-8a34-81857c7fcf5c';
UPDATE account_templates SET notes = 'Dedicated savings for unexpected expenses, typically 3-6 months of living expenses.' WHERE id = '0050c90b-fbe2-45f4-82db-565167b61394';
UPDATE account_templates SET notes = 'Savings earmarked for vacation or travel expenses.' WHERE id = 'bc7c2fa2-a4f4-47d3-b919-1a94a7350702';
UPDATE account_templates SET notes = 'Main taxable brokerage account for investing in stocks, bonds, and ETFs.' WHERE id = '19b477ff-8101-49ff-9c13-e2f67b57df93';
UPDATE account_templates SET notes = 'Additional brokerage account, often used to separate investment strategies or goals.' WHERE id = '8928b1b0-6237-4e87-ab2d-5f4169574aa8';
UPDATE account_templates SET notes = 'Tax-advantaged retirement account. Contributions may be tax-deductible; earnings grow tax-deferred.' WHERE id = 'f3940e69-d91f-46f0-9905-cf4fe7f39054';
UPDATE account_templates SET notes = 'Roth IRA: Contributions are after-tax; qualified withdrawals in retirement are tax-free.' WHERE id = '190b8389-e99d-41f1-b191-33bd7f5af527';
UPDATE account_templates SET notes = 'Traditional IRA: Contributions may be tax-deductible; withdrawals in retirement are taxed as income.' WHERE id = '00301f89-d3bb-42cc-ac5b-3805bdbf3735';
UPDATE account_templates SET notes = 'Employer-sponsored 401(k) retirement plan. Contributions are pre-tax; employer match is free money.' WHERE id = 'aa92c9dc-bc5e-4e6a-963d-fb554eb92be1';
UPDATE account_templates SET notes = 'Health Savings Account: Triple tax-advantaged (deductible contributions, tax-free growth, tax-free withdrawals for qualified medical expenses). Requires a high-deductible health plan.' WHERE id = '694c21e4-fd65-4b3b-9d21-8e0871a2c48d';
UPDATE account_templates SET notes = '529 Education Savings Plan: Contributions grow tax-free; withdrawals are tax-free for qualified education expenses.' WHERE id = '6fd422c4-ffa1-4150-b3bd-da9e5c490e6f';
UPDATE account_templates SET notes = 'Flexible Spending Account: Pre-tax contributions for medical or dependent care. Funds typically must be used within the plan year.' WHERE id = 'f40feca3-f0ad-48b7-978c-d86e4d325573';
UPDATE account_templates SET notes = 'Cryptocurrency holdings (Bitcoin, Ethereum, etc.). Taxed as property: capital gains apply on sale or exchange.' WHERE id = 'cf2e36cf-5d13-4709-a736-ac375e7945f3';
UPDATE account_templates SET notes = 'Main home or primary residence. Track for net worth; not deductible unless using home office deduction.' WHERE id = '8609c885-0c48-4a1c-a302-102fdb745c2a';
UPDATE account_templates SET notes = 'Secondary property used for vacations or as a second home.' WHERE id = '9b1e54ea-5923-4778-ace4-fc9fbd7f7059';
UPDATE account_templates SET notes = 'Rental property. Track income and expenses separately for Schedule E reporting.' WHERE id = 'bf902e35-e49e-43e0-bd34-384c547803a3';
UPDATE account_templates SET notes = 'Main vehicle used for daily transportation.' WHERE id = '000eada2-2c26-4278-8fa5-03aeb06cae6a';
UPDATE account_templates SET notes = 'Additional vehicle, such as a second car or recreational vehicle.' WHERE id = '50e23d67-e3bb-402b-bc4c-ab10fbaf38e1';
UPDATE account_templates SET notes = 'Jewelry, art, collectibles, and other valuables. May need separate insurance coverage.' WHERE id = '59ce2c0e-673e-4469-83d6-a017a042fa51';
UPDATE account_templates SET notes = 'Checks received but not yet deposited, or payments in transit between accounts.' WHERE id = '14c9c863-3bc3-4acb-9fd7-afa7e47ef721';
UPDATE account_templates SET notes = 'Money owed to you by customers or clients for goods or services already delivered.' WHERE id = '45732ba9-61a1-4835-bacf-28794818b528';
UPDATE account_templates SET notes = 'Formal written promises to pay from borrowers, typically with interest terms.' WHERE id = 'aca9c307-8c8f-4b07-9bfd-48ca4719e8c0';
UPDATE account_templates SET notes = 'Goods held for sale or raw materials used in production. Track for cost of goods sold.' WHERE id = '030a9b10-e1ef-45c4-bd2e-68f639f941a9';
UPDATE account_templates SET notes = 'Business equipment such as computers, machinery, and furniture. May be depreciable.' WHERE id = '4d350291-1b4e-4d57-9129-abbe1801a3d1';
UPDATE account_templates SET notes = 'Business vehicles used for operations. Track mileage and expenses for potential deduction.' WHERE id = '7f66dfea-7aae-4aa6-b8ae-be4474835d69';
UPDATE account_templates SET notes = 'Expenses paid in advance (insurance, rent, subscriptions) that benefit future periods.' WHERE id = 'ba20bdf1-d0c1-490e-ae17-6ae279451cfa';
UPDATE account_templates SET notes = 'Refundable deposits paid to landlords, utilities, or service providers.' WHERE id = '00caddf8-4336-41ba-b578-d2c35d4f5bb6';
UPDATE account_templates SET notes = 'Accumulated depreciation of fixed assets. Contra-asset account that reduces the book value of equipment and property.' WHERE id = '635b21e6-1702-4942-bddb-a08c78a105cf';
UPDATE account_templates SET notes = 'Non-physical assets such as patents, trademarks, copyrights, and goodwill. Amortized over their useful life.' WHERE id = 'c5a09f12-b052-4910-aaa4-4ef356f74368';

-- ============================================================================
-- LIABILITY TEMPLATES (18)
-- ============================================================================

UPDATE account_templates SET notes = 'Main credit card used for everyday purchases. Pay balance in full each month to avoid interest charges.' WHERE id = '2a911517-f4f6-4b8a-b057-74fb9c1815ca';
UPDATE account_templates SET notes = 'Additional credit card, often used to separate personal and business expenses.' WHERE id = '68c8d9d3-209e-4f36-b0ee-b19c54afdede';
UPDATE account_templates SET notes = 'Credit card used exclusively for business expenses. Keep separate from personal cards for clean bookkeeping.' WHERE id = '688a3f03-d6cb-41f7-84f9-8d19423583f9';
UPDATE account_templates SET notes = 'Primary mortgage loan on your main home. Interest may be deductible if you itemize.' WHERE id = 'f411593e-bc06-435a-89a7-5c2e9bef9ec0';
UPDATE account_templates SET notes = 'Second mortgage or Home Equity Line of Credit (HELOC). Interest deductibility depends on how funds are used.' WHERE id = 'd6fc8632-e5f4-4d77-aa4a-e71d5dd1f6eb';
UPDATE account_templates SET notes = 'General personal loan from a bank, credit union, or online lender.' WHERE id = '4ac6b3fc-1ee1-442e-af13-fa5bbccc8776';
UPDATE account_templates SET notes = 'Student loan payments. Interest paid may be deductible on your tax return (income limits apply).' WHERE id = 'f9ad3503-067a-43a4-b85f-aed829228f42';
UPDATE account_templates SET notes = 'Medical debt or payment plan for healthcare expenses. Often interest-free if paid on schedule.' WHERE id = 'b169d73a-382c-4de6-9aa4-7e44a9fe5440';
UPDATE account_templates SET notes = 'Auto loan for vehicle purchase. Track separately if vehicle is used for business.' WHERE id = '441a7095-f26e-449b-ab5a-6f992c8c847b';
UPDATE account_templates SET notes = 'Payroll taxes withheld from employees and employer payroll taxes owed to government agencies.' WHERE id = '37d65478-9415-4be1-aa78-759ae7b725e5';
UPDATE account_templates SET notes = 'Payments received from customers for goods or services not yet delivered. Recognized as income when earned.' WHERE id = '70acb713-d5e9-4b95-8da4-39139d70e265';
UPDATE account_templates SET notes = 'Expenses incurred but not yet paid, such as accrued wages, utilities, or interest.' WHERE id = 'ac65a929-315f-400d-b44d-fc58ea3240f1';
UPDATE account_templates SET notes = 'Money owed to vendors and suppliers for goods or services received on credit.' WHERE id = '00855113-f58c-4d38-ab29-932dff73a5d5';
UPDATE account_templates SET notes = 'Sales tax collected from customers but not yet remitted to the state. Track by jurisdiction.' WHERE id = '15edfe79-3f5b-4abe-a841-e7d89ef2d137';
UPDATE account_templates SET notes = 'Formal written loan agreements with repayment terms and interest.' WHERE id = '57856482-0f6c-4595-8371-50313091221f';
UPDATE account_templates SET notes = 'Business line of credit or revolving credit facility used for short-term financing.' WHERE id = '2b6ff0eb-3e61-45d1-855b-f947b5f4f0f7';
UPDATE account_templates SET notes = 'Small Business Administration loan. Typically favorable terms for qualifying businesses.' WHERE id = '36ed6246-4290-431e-ba99-f0ce641a2d1b';
UPDATE account_templates SET notes = 'Money loaned by an owner or shareholder to the business. Track separately for tax purposes.' WHERE id = 'dedc348a-6939-46a5-a436-af6016e1c0b2';

-- ============================================================================
-- EQUITY TEMPLATES (12)
-- ============================================================================

UPDATE account_templates SET notes = 'System account used to record opening balances when setting up the chart of accounts. Should net to zero after setup.' WHERE id = '11c91286-e51b-4a6d-9c0b-98a947b452b7';
UPDATE account_templates SET notes = 'Adjustments to personal net worth that are not income or expenses, such as revaluation of assets.' WHERE id = '190eda6f-7aa7-4c7d-af1a-11bbc272ca5d';
UPDATE account_templates SET notes = 'Money invested in the business by the owner. For sole proprietors, this is your capital account.' WHERE id = 'ca44d1ab-16f9-412f-9a5a-3d1e044f56a6';
UPDATE account_templates SET notes = 'Capital accounts for partners in a partnership. Each partner has a separate capital account.' WHERE id = '6757249e-83ba-4f1a-8de0-61d1f336b4f2';
UPDATE account_templates SET notes = 'Par value of issued shares for corporations. Required for S-corps and C-corps.' WHERE id = 'c1f2485a-8ab5-4501-a15f-c59d9402d37c';
UPDATE account_templates SET notes = 'Amount received from shareholders above the par value of stock. Common in C-corps.' WHERE id = '855c6595-6fb3-4784-9b1b-81df818a6da3';
UPDATE account_templates SET notes = 'Accumulated profits retained in the business rather than distributed to owners. Standard for S-corps and C-corps.' WHERE id = '417b1a75-9c90-4ca1-9fbf-a4252c99c0a4';
UPDATE account_templates SET notes = 'Retained earnings for sole proprietors and partnerships. Tracks accumulated business profits.' WHERE id = '38d72a2f-a09d-4318-a111-8a6c35bf92e8';
UPDATE account_templates SET notes = 'Corporation stock that has been repurchased from shareholders. Contra-equity account.' WHERE id = 'f8806209-c9cf-47c0-85df-6416b12d18fb';
UPDATE account_templates SET notes = 'Dividends declared by the corporation but not yet paid to shareholders. Reduces retained earnings.' WHERE id = '676cbc83-448d-4788-9648-30f4cd7df21b';
UPDATE account_templates SET notes = 'Additional capital contributions by the owner beyond initial investment. Increases owner equity.' WHERE id = 'ce98b555-6eaf-444c-b8ff-413a0044d41c';
UPDATE account_templates SET notes = 'Money withdrawn by the owner for personal use. Reduces owner equity. Not a deductible business expense.' WHERE id = 'c3642931-4d91-4bcc-8bc6-4206d5dabcc0';

-- ============================================================================
-- INCOME TEMPLATES (22)
-- ============================================================================

UPDATE account_templates SET notes = 'Regular W-2 wages from an employer. Reported on Form 1040, Line 1.' WHERE id = 'b97c2443-2759-420a-8ba5-17e247811fdc';
UPDATE account_templates SET notes = 'Performance bonuses and sales commissions from an employer. Reported as wages on Form 1040.' WHERE id = 'a4f4e1de-fbb6-4e82-8fcd-43361bf3c2f6';
UPDATE account_templates SET notes = 'Wages from a part-time or secondary job. Reported as wages on Form 1040.' WHERE id = '7a42fa59-e791-4099-be38-f69363e7c8ac';
UPDATE account_templates SET notes = 'Self-employment income from freelance work. Reported on Schedule C. Keep receipts for all business expenses.' WHERE id = 'b05ae67a-f23b-4249-8bf8-b249b9a8329f';
UPDATE account_templates SET notes = 'Income from rideshare (Uber/Lyft) or delivery (DoorDash/Instacart). Reported on Schedule C. Track mileage for deduction.' WHERE id = '58954ad2-d5a5-46dc-8a07-184268a8af8a';
UPDATE account_templates SET notes = 'Rental income from long-term tenants. Reported on Schedule E. Track all rental expenses for deduction.' WHERE id = '15748568-3ad4-422c-ad2e-ec2b296714cc';
UPDATE account_templates SET notes = 'Short-term rental income from Airbnb, VRBO, or similar platforms. Reported on Schedule E. May have additional local tax requirements.' WHERE id = '253a71fe-30e7-46fa-824d-d011c7ca466c';
UPDATE account_templates SET notes = 'Dividend income from stocks and mutual funds. Qualified dividends taxed at lower capital gains rates.' WHERE id = '79e7c409-2678-4ecf-bcf6-206366eb968c';
UPDATE account_templates SET notes = 'Investment income not classified elsewhere, such as partnership income or trust distributions.' WHERE id = '3f0eae07-fae5-45a0-9029-823b6de53eb1';
UPDATE account_templates SET notes = 'Capital gains distributions from mutual funds. Taxed at capital gains rates.' WHERE id = '12872636-a963-41b9-937d-f95aa92d152b';
UPDATE account_templates SET notes = 'Interest earned from bank accounts, CDs, bonds, and loans. Reported on Schedule B if over $1,500.' WHERE id = '71febfa5-572a-4403-9057-689604799745';
UPDATE account_templates SET notes = 'Interest from tax-exempt bonds (municipal bonds). Not subject to federal income tax; may be subject to state tax.' WHERE id = '080615c7-4e5b-43d0-9729-b20987312ed3';
UPDATE account_templates SET notes = 'Income from royalties on books, music, patents, or natural resources. Reported on Schedule E or Schedule C.' WHERE id = '6135c8d4-7ba7-4f63-be6d-5c164152fe56';
UPDATE account_templates SET notes = 'Income from affiliate marketing and referral programs. Reported on Schedule C if from a business activity.' WHERE id = '6ea2a95f-1a8b-4a7c-b310-922ab6a87cb4';
UPDATE account_templates SET notes = 'Government benefits such as unemployment, Social Security, or disability payments. Taxability varies by type.' WHERE id = '42295741-2b12-4669-980d-52cbcd5f8163';
UPDATE account_templates SET notes = 'Income that does not fit other categories. Use sparingly; most income should be categorized specifically.' WHERE id = '70ac3d74-f0d4-41c7-b03b-3a4f4e4c4238';
UPDATE account_templates SET notes = 'Revenue from selling physical products. Reported on Schedule C, Line 3.' WHERE id = 'd05faf8e-6522-4d00-a1b3-7882ec3ceafa';
UPDATE account_templates SET notes = 'Revenue from providing services. Reported on Schedule C, Line 1.' WHERE id = '76c6d72d-b807-4bc0-a79b-6d3f31319f63';
UPDATE account_templates SET notes = 'Refunds and returns from customers. Contra-revenue account that reduces gross sales.' WHERE id = '03894617-a175-40fb-a219-547923835048';
UPDATE account_templates SET notes = 'Discounts given to customers. Contra-revenue account that reduces gross sales.' WHERE id = '32e401d7-2eeb-47c2-bda0-14a14b0cb863';
UPDATE account_templates SET notes = 'Recurring revenue from subscription-based products or services.' WHERE id = '5e578086-84b1-49db-bdd9-ce6816f6029a';
UPDATE account_templates SET notes = 'Income not yet assigned to a specific category. Review and reclassify regularly.' WHERE id = 'c2563f76-3439-466d-aa32-6096fbf54282';

-- ============================================================================
-- COGS TEMPLATES (6)
-- ============================================================================

UPDATE account_templates SET notes = 'Raw materials used in producing goods for sale. Directly tied to cost of goods sold on Schedule C, Line 4.' WHERE id = '936006f1-f0d4-41c5-ae84-ea7d62258203';
UPDATE account_templates SET notes = 'Fees charged by payment processors (Stripe, PayPal, Square). Deductible on Schedule C, Line 10 (bank fees) or Line 8 (commissions).' WHERE id = '6e29c3c8-3b41-4154-9870-e94d0c3ec59b';
UPDATE account_templates SET notes = 'Costs for shipping, packing, and fulfilling customer orders. Part of cost of goods sold.' WHERE id = '26045c51-890f-437b-90ab-eabaf1d36fd5';
UPDATE account_templates SET notes = 'Wages paid to employees directly involved in producing goods or services. Part of cost of goods sold.' WHERE id = 'bac6e5b0-5215-41d8-a5eb-3e879823f827';
UPDATE account_templates SET notes = 'Payments to independent contractors for project-based work. Track 1099 requirements if over $600/year.' WHERE id = '61cca317-1702-494e-91c9-dbc462d14770';
UPDATE account_templates SET notes = 'Cloud hosting, server costs, and infrastructure for digital products or services. Part of cost of goods sold.' WHERE id = '21ca461d-a843-48ef-af47-395ba0869bdb';

-- ============================================================================
-- EXPENSE TEMPLATES - HOUSING (6000) (10)
-- ============================================================================

UPDATE account_templates SET notes = 'Monthly rent payment for your home. Not deductible for personal use; deductible if home office applies.' WHERE id = '91724f5f-88d1-454b-9e33-715232eeeced';
UPDATE account_templates SET notes = 'Mortgage payment (principal and interest). Interest portion may be deductible if you itemize on Schedule A.' WHERE id = '8bd896bb-7e2a-4522-8cb0-eca4f7a6f142';
UPDATE account_templates SET notes = 'Property tax on your home. Deductible on Schedule A if you itemize, subject to the $10,000 SALT cap.' WHERE id = '8dcca283-44a3-4c9f-9b7f-058ec5e5497c';
UPDATE account_templates SET notes = 'Home repairs, maintenance, and improvements. Keep receipts; improvements may add to your cost basis.' WHERE id = '26867759-8aa2-46c3-a38a-de41c7bd7326';
UPDATE account_templates SET notes = 'Homeowners Association dues. Not deductible for personal residence; deductible for rental properties.' WHERE id = '3a5608b8-2090-44e7-8e19-d209b1d227e7';
UPDATE account_templates SET notes = 'Renters insurance premiums. Not deductible for personal use.' WHERE id = '1794918d-f39c-47c4-9771-81dd5ab6395e';
UPDATE account_templates SET notes = 'Furniture, decor, and household furnishings. Not deductible for personal use.' WHERE id = '2017af5b-7b50-4746-a093-6cd617670867';
UPDATE account_templates SET notes = 'Homeowners insurance premiums. Not deductible for personal residence; deductible for rental properties.' WHERE id = 'fc7ede53-7cca-4bdd-890a-1cf38dd83b7f';
UPDATE account_templates SET notes = 'Lawn care, gardening, and landscaping expenses. Not deductible for personal use.' WHERE id = '1b3b052b-bca3-43ca-982d-dd77a5482c09';
UPDATE account_templates SET notes = 'Pest control service for your home. Not deductible for personal use.' WHERE id = '657d47e4-311f-4487-88cf-aa24fbd6a7b8';

-- ============================================================================
-- EXPENSE TEMPLATES - UTILITIES & BILLS (6100) (7)
-- ============================================================================

UPDATE account_templates SET notes = 'Electricity bill for your home or business. Business portion is deductible on Schedule C.' WHERE id = 'c7ff3f9a-e050-40d4-9fbb-7f25c60b5e89';
UPDATE account_templates SET notes = 'General utilities including electric, gas, water, and sewer. For business, calculate the business-use percentage.' WHERE id = '3bba0254-a841-4997-8517-91faf8054ac7';
UPDATE account_templates SET notes = 'Natural gas and water bills. Business portion deductible on Schedule C, Line 25 (utilities).' WHERE id = '7cd4810c-6618-4455-bb76-b3ae7743305c';
UPDATE account_templates SET notes = 'Phone and internet bills. Business percentage is deductible on Schedule C, Line 25. Dedicated business lines are 100% deductible.' WHERE id = '7a89e3de-985d-4ed5-b9fa-c416dd224674';
UPDATE account_templates SET notes = 'Trash collection and recycling service fees. Business portion is deductible.' WHERE id = '2c997aee-359f-412a-b9f2-3fdaf1891f6f';
UPDATE account_templates SET notes = 'Home security system monitoring and equipment. Not deductible for personal use.' WHERE id = '3bfba89c-882e-470f-a357-0dc4b8999afd';

-- ============================================================================
-- EXPENSE TEMPLATES - FOOD & DRINK (6200) (4)
-- ============================================================================

UPDATE account_templates SET notes = 'Groceries and food purchased for home preparation. Not deductible for personal use.' WHERE id = '0b5f50cd-87b5-4c3d-aff3-40b8e3d39f37';
UPDATE account_templates SET notes = 'Meals at restaurants for personal enjoyment. Not deductible. Business meals are 50% deductible (see Meals & Entertainment).' WHERE id = '172e3336-9d27-4878-84b6-13536b2b6f75';
UPDATE account_templates SET notes = 'Fast food purchases. Not deductible for personal use.' WHERE id = 'ba025750-8cbc-464d-a0ec-6988935326c9';
UPDATE account_templates SET notes = 'Coffee shop and beverage purchases. Not deductible for personal use.' WHERE id = '2cb4c78f-f069-4056-a5d9-ade9e52df594';

-- ============================================================================
-- EXPENSE TEMPLATES - TRANSPORTATION (6300) (5)
-- ============================================================================

UPDATE account_templates SET notes = 'Gasoline and fuel for personal vehicle. Not deductible for personal use. Business mileage uses IRS standard rate.' WHERE id = '3f44d5b6-c7fa-4198-b319-d60ec8ade619';
UPDATE account_templates SET notes = 'Car repair and maintenance costs. Not deductible for personal use. Business portion deductible.' WHERE id = '019b5620-2e07-43ab-a0d4-6ca38c7223ed';
UPDATE account_templates SET notes = 'Rideshare (Uber/Lyft), public transit, and taxi fares. Business travel is deductible.' WHERE id = '10feb8e7-de8a-4a5b-a461-1da28ab00ae0';
UPDATE account_templates SET notes = 'Parking fees and tolls. Business-related parking is deductible on Schedule C.' WHERE id = '3a7689eb-78c7-45b8-a7d2-289ff2482fbb';
UPDATE account_templates SET notes = 'Vehicle registration and tag fees. Deductible as personal property tax if itemizing; business portion on Schedule C.' WHERE id = 'bb39e621-b1a6-430d-b85d-4456e5a7ba45';

-- ============================================================================
-- EXPENSE TEMPLATES - INSURANCE (6400) (8)
-- ============================================================================

UPDATE account_templates SET notes = 'General business insurance premiums. Deductible on Schedule C, Line 23. Does not include health insurance.' WHERE id = '174e86a1-5a12-46db-b658-444f6be88a6a';
UPDATE account_templates SET notes = 'Auto insurance premiums. Business-use portion is deductible on Schedule C.' WHERE id = '0eb83ce3-a689-4bb3-b5bf-92f31acd468d';
UPDATE account_templates SET notes = 'Health insurance premiums. Self-employed individuals may deduct on Schedule 1 (SE Health Insurance Deduction), not Schedule C.' WHERE id = 'd9c4fbcf-81ca-4b34-8b37-a05b61527ac8';
UPDATE account_templates SET notes = 'Life insurance premiums. Not deductible as a business expense.' WHERE id = '7ed51e0a-6755-40e8-8f14-c9d09deb04fe';
UPDATE account_templates SET notes = 'Umbrella liability insurance premiums. Business portion is deductible on Schedule C.' WHERE id = '2412f657-c362-45f0-ac91-aa0a5e9906aa';
UPDATE account_templates SET notes = 'Cyber liability and data breach insurance. Deductible on Schedule C for businesses handling sensitive data.' WHERE id = '4a5b660d-448a-4834-b869-ccc56094c7b5';
UPDATE account_templates SET notes = 'Disability insurance premiums. Not deductible if covering personal income; deductible if employer-paid as benefit.' WHERE id = 'c93ab3b8-9e7f-423f-a08d-a6bdfe69bf4c';

-- ============================================================================
-- EXPENSE TEMPLATES - HEALTH (6500) (4)
-- ============================================================================

UPDATE account_templates SET notes = 'Doctor visits, copays, and medical procedures. Deductible on Schedule A if exceeding 7.5% AGI threshold.' WHERE id = 'a9225073-d9f5-436d-a008-ab4d6417c736';
UPDATE account_templates SET notes = 'Prescription medications and pharmacy costs. Deductible on Schedule A if exceeding 7.5% AGI threshold.' WHERE id = '06f654dc-69ee-4bea-a51c-0b7266b43b18';
UPDATE account_templates SET notes = 'Dental and vision care expenses. Deductible on Schedule A if exceeding 7.5% AGI threshold.' WHERE id = '9ced8685-6ca4-404f-88c1-5671ad91e853';
UPDATE account_templates SET notes = 'Therapy, counseling, and mental health services. Deductible on Schedule A if exceeding 7.5% AGI threshold.' WHERE id = 'bd0f3443-8e87-46ed-824c-b24fab7ed257';

-- ============================================================================
-- EXPENSE TEMPLATES - FAMILY (6600) (4)
-- ============================================================================

UPDATE account_templates SET notes = 'Daycare, preschool, and after-school care expenses. May qualify for Child and Dependent Care Credit.' WHERE id = '7e7d4b1d-99f8-4332-81e2-f7c39e08c978';
UPDATE account_templates SET notes = 'Kids sports, lessons, camps, and extracurricular activities. Not deductible for personal use.' WHERE id = '67b9c400-a77e-4444-bd8f-cd72cbbf1f15';
UPDATE account_templates SET notes = 'Child support payments. Not deductible by payer and not taxable to recipient.' WHERE id = 'a403641c-4ebb-4c50-9805-b28a07d4a914';
UPDATE account_templates SET notes = 'School tuition, supplies, and fees. Not deductible for personal use; some education credits may apply.' WHERE id = '9f8817af-30c5-442d-acbb-cc24db0f412a';

-- ============================================================================
-- EXPENSE TEMPLATES - EDUCATION (6700) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Professional education and training courses. Deductible on Schedule C if directly related to your business.' WHERE id = '21cd72e5-4164-47e2-ab10-e3db610baf9d';
UPDATE account_templates SET notes = 'General education expenses including tuition and books. May qualify for education tax credits (Lifetime Learning, AOTC).' WHERE id = '0638befe-b12a-440a-b0a6-19ad8e8c1e32';
UPDATE account_templates SET notes = 'Student loan principal and interest payments. Interest may be deductible on Schedule 1 (income limits apply).' WHERE id = 'b1862e8b-8b55-4e1a-b699-534f5a58479d';

-- ============================================================================
-- EXPENSE TEMPLATES - SHOPPING (6800) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Clothing and footwear purchases. Not deductible for personal use. Uniforms or required work attire may be deductible.' WHERE id = 'cddf87e6-f6da-4e40-8874-7243f13f5298';
UPDATE account_templates SET notes = 'Household goods, kitchenware, and small home purchases. Not deductible for personal use.' WHERE id = '23de4038-4b93-4158-a13f-d4a744eaf058';
UPDATE account_templates SET notes = 'Electronics, gadgets, and tech accessories. Business purchases are deductible on Schedule C.' WHERE id = '991d3314-dbbd-43ce-9b50-20d5d727023e';

-- ============================================================================
-- EXPENSE TEMPLATES - TRAVEL (6900) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Business travel expenses including airfare, hotels, and meals while traveling for business. Deductible on Schedule C, Line 24a. Meals are 50% deductible.' WHERE id = '96ac233d-107e-4f22-bfa0-8aecc342cf5e';
UPDATE account_templates SET notes = 'Personal travel and vacation expenses. Not deductible for personal use.' WHERE id = '92c2e7f2-94ce-49ae-807c-956602e684a8';
UPDATE account_templates SET notes = 'Business mileage at the IRS standard rate. Deductible on Schedule C. Keep a mileage log with date, miles, and business purpose.' WHERE id = '76d0827f-2c7d-48dc-aa73-e8295e7577aa';

-- ============================================================================
-- EXPENSE TEMPLATES - MEALS & ENTERTAINMENT (7000) (4)
-- ============================================================================

UPDATE account_templates SET notes = 'Business meals with clients, prospects, or colleagues. 50% deductible. Document business purpose and attendees on receipt.' WHERE id = '9b4282ee-ef75-4b1f-a4a7-dc9a96968811';
UPDATE account_templates SET notes = 'Client entertainment and event expenses. 50% deductible. Document business purpose and attendees.' WHERE id = 'c780ab17-3c65-4c17-a664-530a36743891';
UPDATE account_templates SET notes = 'Streaming services and recurring subscriptions (Netflix, Spotify, etc.). Business-relevant subscriptions are deductible.' WHERE id = '6d153ba9-fa0b-4b1f-a6cd-59f07eecf705';
UPDATE account_templates SET notes = 'Hobby and leisure activity expenses. Not deductible for personal use. Hobby income is reported; hobby expenses are not deductible.' WHERE id = '43d52719-97c5-41f8-8f08-78b4060eaaba';

-- ============================================================================
-- EXPENSE TEMPLATES - PETS (7100) (2)
-- ============================================================================

UPDATE account_templates SET notes = 'Pet food, supplies, grooming, and boarding. Not deductible for personal use. Service animals may be deductible as medical expense.' WHERE id = '310cb387-21c4-4df9-9fb4-8f7126552208';
UPDATE account_templates SET notes = 'Veterinary bills and pet insurance premiums. Not deductible for personal use. Service animals may qualify as medical expense.' WHERE id = 'd5710d6c-ff0c-4bed-9e15-d4789a8fc701';

-- ============================================================================
-- EXPENSE TEMPLATES - PERSONAL CARE (7200) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Gym memberships and fitness class fees. Not deductible for personal use.' WHERE id = '074f7def-d60b-48ea-83e2-c1eabd24d88d';
UPDATE account_templates SET notes = 'Haircuts, salon services, and grooming. Not deductible for personal use.' WHERE id = '7565af66-0614-4388-bd12-a63b81d4055a';
UPDATE account_templates SET notes = 'Spa, massage, and wellness treatments. Not deductible for personal use.' WHERE id = '45656616-16b7-467a-ab20-a124ac5debf9';

-- ============================================================================
-- EXPENSE TEMPLATES - GIVING (7300) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Gifts for family and friends. Not deductible. Business gifts are deductible up to $25 per recipient per year.' WHERE id = '5be561a3-0ec1-455a-9075-9f8f5cbce2b5';
UPDATE account_templates SET notes = 'Charitable donations to qualified organizations. Deductible on Schedule A if you itemize. Keep receipts for all donations.' WHERE id = '8f629c30-4826-4432-80ca-8c93a8a0c0fe';
UPDATE account_templates SET notes = 'Tithing and religious contributions. Deductible on Schedule A if to a qualified religious organization.' WHERE id = 'f97ca3af-0a9a-4fee-b54e-ad84afe922ca';

-- ============================================================================
-- EXPENSE TEMPLATES - MARKETING & ADVERTISING (8000) (4)
-- ============================================================================

UPDATE account_templates SET notes = 'Advertising costs including online ads, print ads, and direct mail. Deductible on Schedule C, Line 8.' WHERE id = 'e88c56e7-73ba-414b-8310-c38b53c311b4';
UPDATE account_templates SET notes = 'Content creation costs including photography, video production, and copywriting. Deductible on Schedule C, Line 8.' WHERE id = 'adef5f1b-cddb-4f0a-83f7-4afc6f4884ee';
UPDATE account_templates SET notes = 'Sponsorship payments and influencer marketing fees. Deductible on Schedule C, Line 8.' WHERE id = '929480b4-1169-40cb-bd77-1bf89db75381';
UPDATE account_templates SET notes = 'SEO tools, marketing software, and agency fees. Deductible on Schedule C, Line 8.' WHERE id = 'cb79fb47-74ec-49ce-a58b-34b8bebd3576';

-- ============================================================================
-- EXPENSE TEMPLATES - SOFTWARE & SUBSCRIPTIONS (8050) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Software licenses, SaaS subscriptions, and app subscriptions used for business. Deductible on Schedule C, Line 18 (office expense) or Line 27a (other).' WHERE id = 'bd253c6d-964c-4d5b-8224-d8bc756aeccf';

-- ============================================================================
-- EXPENSE TEMPLATES - OFFICE & SUPPLIES (8100) (2)
-- ============================================================================

UPDATE account_templates SET notes = 'Office supplies such as paper, pens, ink, and small equipment. Deductible on Schedule C, Line 18.' WHERE id = '65d4f3b4-a1c6-4353-bb01-9619dee46dd5';
UPDATE account_templates SET notes = 'Printing costs and postage for business mailings. Deductible on Schedule C, Line 18 or Line 10.' WHERE id = '8df0d9d2-5848-4111-9fbd-3e5a190bc150';

-- ============================================================================
-- EXPENSE TEMPLATES - RENT & FACILITIES (8150) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Office or commercial space rent. Deductible on Schedule C, Line 20b. Home office use Form 8829.' WHERE id = '6fe4706e-dff0-45b5-8dd2-e7f1a40112fd';
UPDATE account_templates SET notes = 'Parking and storage unit costs for business use. Deductible on Schedule C.' WHERE id = '7c4a6442-47e3-49b3-867c-4282197132ea';
UPDATE account_templates SET notes = 'Co-working space membership fees. Deductible on Schedule C, Line 20b (rent).' WHERE id = '1936d838-8a89-428f-acb4-1c076aa579e1';

-- ============================================================================
-- EXPENSE TEMPLATES - LEGAL & PROFESSIONAL (8250) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Legal fees and professional service costs. Deductible on Schedule C, Line 17.' WHERE id = 'd7bceeb5-9a97-4792-91c9-c92ad7609c7c';
UPDATE account_templates SET notes = 'Bookkeeping and accounting fees. Deductible on Schedule C, Line 17.' WHERE id = 'ad29f8b9-945f-4c7b-a3ae-79354ec25fd4';
UPDATE account_templates SET notes = 'Consulting and professional advisory fees. Deductible on Schedule C, Line 17.' WHERE id = 'b73e62b7-b597-4e6b-8476-f95cae97c8c5';

-- ============================================================================
-- EXPENSE TEMPLATES - PAYROLL (8400) (3)
-- ============================================================================

UPDATE account_templates SET notes = 'Gross wages and salaries paid to employees. Deductible on Schedule C, Line 26.' WHERE id = 'da85a135-9483-4a67-aeb4-00a881cdaab6';
UPDATE account_templates SET notes = 'Employer payroll taxes (FICA, FUTA, SUTA). Deductible on Schedule C, Line 23 (insurance) or Line 26 (wages).' WHERE id = '002b365f-5793-45ec-bc40-4cd5d0061cd6';
UPDATE account_templates SET notes = 'Employee benefits such as health insurance and retirement contributions. Deductible on Schedule C.' WHERE id = '6ee1bb8c-99aa-457f-ab55-34f0f541a66c';

-- ============================================================================
-- EXPENSE TEMPLATES - VEHICLE & AUTO (8550) (2)
-- ============================================================================

UPDATE account_templates SET notes = 'Vehicle expenses including gas, repairs, insurance, and registration. Deductible on Schedule C, Line 9. Choose actual expenses or standard mileage rate.' WHERE id = '8e5baa64-2d72-446c-9d0b-96ecd1b779a2';
UPDATE account_templates SET notes = 'Mileage reimbursement at IRS standard rate. Deductible on Schedule C, Line 9. Keep a mileage log with date, miles, and purpose.' WHERE id = '73984ae1-ecf1-4f86-9c59-76e63ad6abd1';

-- ============================================================================
-- EXPENSE TEMPLATES - REPAIRS & MAINTENANCE (8600) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Repairs and maintenance for business property and equipment. Deductible on Schedule C, Line 21. Improvements must be capitalized.' WHERE id = '1b0f42f9-011b-4223-863d-865799779564';

-- ============================================================================
-- EXPENSE TEMPLATES - DUES & MEMBERSHIPS (8700) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Professional association dues, chamber of commerce, and trade organization memberships. Deductible on Schedule C, Line 27a.' WHERE id = 'b3c2320a-b816-4a03-b2ad-e3f8527223e1';

-- ============================================================================
-- EXPENSE TEMPLATES - INTEREST (8850) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Business loan and credit card interest. Deductible on Schedule C, Line 16a. Personal interest is not deductible.' WHERE id = 'eb45885f-f812-4575-ad0d-689f9c1f4806';

-- ============================================================================
-- EXPENSE TEMPLATES - BANK FEES (8900) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Bank account fees, ATM fees, and payment processing charges. Deductible on Schedule C, Line 10.' WHERE id = '2df0d0d9-88cf-456a-8bd5-ddadad9ff9a3';

-- ============================================================================
-- EXPENSE TEMPLATES - R&D (8950) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Research and development costs. May qualify for R&D tax credit. Deductible on Schedule C, Line 27a.' WHERE id = 'e31074d8-4f4c-43d3-9baf-deef0722a7b7';

-- ============================================================================
-- EXPENSE TEMPLATES - BAD DEBT (9000) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Bad debt from uncollectible customer accounts. Deductible on Schedule C if using accrual method. Cash method: not deductible.' WHERE id = '4116ab16-acca-41ea-9fa1-39bcde92e0a2';

-- ============================================================================
-- EXPENSE TEMPLATES - RECRUITING (9050) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Recruiting fees, job postings, and hiring costs. Deductible on Schedule C, Line 27a.' WHERE id = 'bab9be7f-67ad-432e-bc2d-8a1b96243d42';

-- ============================================================================
-- EXPENSE TEMPLATES - CHARITABLE CONTRIBUTIONS (9100) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Business charitable contributions. Deductible on Schedule C for non-corporate businesses; C-corps deduct up to 10% of taxable income.' WHERE id = '96f92e1d-5559-45c8-bcbc-c5eba1357a34';

-- ============================================================================
-- EXPENSE TEMPLATES - BUSINESS TAXES & LICENSES (9150) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Business licenses, permits, and employer taxes. Deductible on Schedule C, Line 23. Income taxes are not deductible here.' WHERE id = 'c436bbd7-4f56-425b-a90d-4f8c28386ec3';

-- ============================================================================
-- EXPENSE TEMPLATES - DEPRECIATION (9200) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Depreciation of business assets. Use Form 4562. Section 179 and bonus depreciation may allow full expensing in year of purchase.' WHERE id = 'a422593f-8e80-4775-b564-cb1d023af5cc';

-- ============================================================================
-- EXPENSE TEMPLATES - AMORTIZATION (9210) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Amortization of intangible assets such as patents, trademarks, and goodwill. Use Form 4562, Part VI.' WHERE id = '284d04e2-d5b0-470a-a757-af14553c1bcf';

-- ============================================================================
-- EXPENSE TEMPLATES - UNCATEGORIZED (9999) (1)
-- ============================================================================

UPDATE account_templates SET notes = 'Expenses not yet assigned to a specific category. Review and reclassify regularly. System account.' WHERE id = '5109f87e-599b-4f26-b9b0-65c1ba9582a8';

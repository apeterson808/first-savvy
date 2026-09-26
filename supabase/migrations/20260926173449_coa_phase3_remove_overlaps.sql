-- Phase 3: Remove overlaps
-- System tables only. Never modify real user records.

-- 3.1 Rename 9940.10 "Wellness & Spa" to "Spa & Massage"
UPDATE account_templates
SET default_display_name = 'Spa & Massage',
    updated_at = now()
WHERE account_number = 9940 AND sub_order = 10;

-- 3.2 Notes
-- 9950.1 Entertainment
UPDATE account_templates
SET notes = 'Movies, amusement parks, and other outings. Concerts and ticketed events go to Events & Concerts.',
    updated_at = now()
WHERE account_number = 9950 AND sub_order = 1;

-- 9950.3 Streaming
UPDATE account_templates
SET notes = 'Video and music streaming services.',
    updated_at = now()
WHERE account_number = 9950 AND sub_order = 3;

-- 9950.4 Subscriptions
UPDATE account_templates
SET notes = 'Recurring app, membership, and service subscriptions that aren''t streaming.',
    updated_at = now()
WHERE account_number = 9950 AND sub_order = 4;

-- 9950.11 Digital Media
UPDATE account_templates
SET notes = 'One-time purchases of digital movies, music, books, and downloads.',
    updated_at = now()
WHERE account_number = 9950 AND sub_order = 11;

-- 6200.1 Utilities
UPDATE account_templates
SET notes = 'Electric, gas, water, and trash for the business location. Internet and phone have their own accounts.',
    updated_at = now()
WHERE account_number = 6200 AND sub_order = 1;

-- 6000.3 SEO & Marketing Tools
UPDATE account_templates
SET notes = 'Tools used mainly for marketing (SEO, email marketing, social scheduling). General business software goes to 6050.',
    updated_at = now()
WHERE account_number = 6000 AND sub_order = 3;

-- 6050.1 Software & Subscriptions
UPDATE account_templates
SET notes = 'General business software and SaaS. Marketing tools go to 6000.3. Usage-based hosting that directly delivers your product goes to 5400.',
    updated_at = now()
WHERE account_number = 6050 AND sub_order = 1;

-- 5400.1 Hosting & Cloud
UPDATE account_templates
SET notes = 'Hosting and cloud costs that scale with usage and directly deliver your product. Flat-fee internal tools go to 6050.',
    updated_at = now()
WHERE account_number = 5400 AND sub_order = 1;

-- 3.3 Restrict 2000.1 Primary Credit Card to personal only
UPDATE account_templates
SET entity_types = '{personal}',
    updated_at = now()
WHERE account_number = 2000 AND sub_order = 1;

-- 3.4 Restrict 1100.2 Joint Checking to personal only
UPDATE account_templates
SET entity_types = '{personal}',
    updated_at = now()
WHERE account_number = 1100 AND sub_order = 2;

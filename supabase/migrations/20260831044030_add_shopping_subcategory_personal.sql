/*
# Add "Shopping" sub-category under Family & Lifestyle (9940) for personal profiles

The personal COA has sub-categories under 9940 (Family & Lifestyle) like Clothing,
Electronics, Home Goods, etc. but no general "Shopping" sub-category for general
merchandise purchases (Amazon, Target, etc.) that don't fit the more specific ones.

This adds "Shopping" as sub_order 16 under account 9940, visible to personal profiles only.
*/

INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, default_icon, default_color)
VALUES (9940, 16, 'library', 'Shopping', ARRAY['personal']::text[], 'ShoppingBag', '#52A5CE')
ON CONFLICT DO NOTHING;

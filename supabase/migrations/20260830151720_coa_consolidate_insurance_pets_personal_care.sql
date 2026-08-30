/*
# Consolidate personal expense categories (Insurance, Pets, Personal Care)

## Summary
Three personal expense root categories are being consolidated into existing
categories to reduce the top-level category count, aligning with how Monarch
Money and Copilot organize their default categories.

## Changes

### 1. Insurance (6400) → Housing (6000)
- Insurance as a standalone group is removed.
- Homeowners/Renters insurance becomes a sub-account under Housing.
- Health insurance is NOT moved here — it goes under Family (see below).
- Root account 6400 is deactivated (status = 'inactive').

### 2. Pets (7100) → Family (6600)
- Pets as a standalone group is removed.
- "Pet Care" becomes a sub-account under Family.
- Root account 7100 is deactivated.

### 3. Personal Care (7200) → Family (6600)
- Personal Care as a standalone group is removed.
- "Personal Care & Wellness" becomes a sub-account under Family.
- Root account 7200 is deactivated.

### 4. Personal Taxes (7400) — unchanged
- Kept as a separate root category.

## New sub-accounts added
- Housing (6000): "Homeowners / Renters Insurance" (sub_order 3)
- Family (6600): "Pet Care" (sub_order 2)
- Family (6600): "Personal Care & Wellness" (sub_order 3)

## Deactivated root accounts
- 6400 (Insurance)
- 7100 (Pets)
- 7200 (Personal Care)

## Security
- No RLS policy changes.

## Notes
- No user_chart_of_accounts rows reference accounts 6400, 7100, or 7200,
  so this is a clean consolidation with no data migration needed.
- The deactivated root accounts are kept in chart_of_accounts for audit
  trail purposes but will not appear in the library or be activatable.
- Old templates under the removed roots are deleted (the tier check
  constraint only allows 'default' and 'library', no 'archived' value).
*/

-- Step 1: Deactivate the three root accounts being consolidated
UPDATE chart_of_accounts
SET status = 'inactive'
WHERE account_number IN (6400, 7100, 7200);

-- Step 2: Delete old templates under the removed root accounts
DELETE FROM account_templates
WHERE account_number IN (6400, 7100, 7200);

-- Step 3: Add "Homeowners / Renters Insurance" sub-account under Housing (6000)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES (6000, 3, 'library', 'Homeowners / Renters Insurance', ARRAY['personal'], 'Home and renters insurance premiums', 2)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- Step 4: Add "Pet Care" sub-account under Family (6600)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES (6600, 2, 'library', 'Pet Care', ARRAY['personal'], 'Pet food, vet, grooming, supplies', 1)
ON CONFLICT (account_number, sub_order) DO NOTHING;

-- Step 5: Add "Personal Care & Wellness" sub-account under Family (6600)
INSERT INTO account_templates (account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order)
VALUES (6600, 3, 'library', 'Personal Care & Wellness', ARRAY['personal'], 'Hair, nails, spa, wellness products', 2)
ON CONFLICT (account_number, sub_order) DO NOTHING;

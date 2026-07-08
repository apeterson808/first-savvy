/*
# Add family_role, contact_category, and merge_status to contacts table

## Summary
Extends the contacts table with three new columns to support the family web architecture:
- `family_role` — relationship role of this contact to the household (e.g. spouse_partner, child, grandparent)
- `contact_category` — whether the contact is a person or a non-person entity (business, trust, etc.)
- `merge_status` — lifecycle tracking for contact-to-account linking

## New Columns on `contacts`
1. `family_role` (text, nullable) — one of: self, spouse_partner, child, parent, grandparent, sibling, extended_family, business_partner, friend, other
2. `contact_category` (text, default 'person') — one of: person, entity
3. `merge_status` (text, default 'manual') — one of: manual (user created, no account linked), linked (confirmed account link), invite_sent (pending signup)

## Changes to Existing Tables
- contacts: adds three nullable/defaulted columns, no data loss, no type changes

## Security
- No RLS changes required; new columns are covered by existing contact policies
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contacts' AND column_name = 'family_role'
  ) THEN
    ALTER TABLE contacts ADD COLUMN family_role text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contacts' AND column_name = 'contact_category'
  ) THEN
    ALTER TABLE contacts ADD COLUMN contact_category text NOT NULL DEFAULT 'person';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contacts' AND column_name = 'merge_status'
  ) THEN
    ALTER TABLE contacts ADD COLUMN merge_status text NOT NULL DEFAULT 'manual';
  END IF;
END $$;

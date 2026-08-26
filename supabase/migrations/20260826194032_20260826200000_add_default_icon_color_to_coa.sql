/*
# Add Default Icon and Color to Master Chart of Accounts

## Summary
Adds `default_icon` and `default_color` columns to the `chart_of_accounts` master table
and populates them with carefully chosen defaults for all 78 accounts. These defaults
flow through to every user's chart of accounts when seeded or pushed.

## Changes
1. New Columns
   - `chart_of_accounts.default_icon` (text, nullable) — Lucide icon name for the account
   - `chart_of_accounts.default_color` (text, nullable) — hex color string for the account

2. Data Backfill
   - Sets appropriate icon + color for every account based on its category/meaning:
     - Assets use blue/teal tones with icons like Wallet, Building, Car, Home
     - Liabilities use red/orange tones with icons like CreditCard, Home (mortgage)
     - Equity uses purple/violet tones with icons like Scale, Crown
     - Revenue uses green tones with icons like DollarSign, TrendingUp, Briefcase
     - COGS uses amber tones with icons like Package, Truck, Cloud
     - Expenses use varied colors matched to each category (Housing=blue, Food=orange, Transport=teal, etc.)

3. Updated Functions
   - `seed_chart_of_accounts` — now copies default_icon and default_color into user_chart_of_accounts
   - `admin_push_coa_to_existing_users` — now copies default_icon and default_color

## Security
- No RLS or policy changes (chart_of_accounts already has appropriate RLS).
- No new tables created.
*/

-- ── Add columns ──────────────────────────────────────────────────────
ALTER TABLE chart_of_accounts
  ADD COLUMN IF NOT EXISTS default_icon text,
  ADD COLUMN IF NOT EXISTS default_color text;

-- ── Populate defaults for all accounts ───────────────────────────────

-- ASSETS (1000–1999) — blue/teal palette
UPDATE chart_of_accounts SET default_icon = 'Wallet',      default_color = '#3B82F6' WHERE account_number = 1000;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#2563EB' WHERE account_number = 1100;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#1D4ED8' WHERE account_number = 1150;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',   default_color = '#0EA5E9' WHERE account_number = 1200;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#0284C7' WHERE account_number = 1250;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap',default_color = '#0891B2' WHERE account_number = 1260;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#06B6D4' WHERE account_number = 1270;
UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#0CA5E9' WHERE account_number = 1400;
UPDATE chart_of_accounts SET default_icon = 'Car',          default_color = '#38BDF8' WHERE account_number = 1500;
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#2563EB' WHERE account_number = 1700;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#1E40AF' WHERE account_number = 1750;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#3B82F6' WHERE account_number = 1800;
UPDATE chart_of_accounts SET default_icon = 'Mail',         default_color = '#0EA5E9' WHERE account_number = 1850;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#0284C7' WHERE account_number = 1900;
UPDATE chart_of_accounts SET default_icon = 'Wrench',       default_color = '#0891B2' WHERE account_number = 1950;
UPDATE chart_of_accounts SET default_icon = 'Calendar',     default_color = '#06B6D4' WHERE account_number = 1960;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#38BDF8' WHERE account_number = 1970;
UPDATE chart_of_accounts SET default_icon = 'Star',         default_color = '#0CA5E9' WHERE account_number = 1980;

-- LIABILITIES (2000–2999) — red/orange palette
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#EF4444' WHERE account_number = 2000;
UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#DC2626' WHERE account_number = 2100;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap',default_color = '#E11D48' WHERE account_number = 2200;
UPDATE chart_of_accounts SET default_icon = 'Car',          default_color = '#F43F5E' WHERE account_number = 2250;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#DC2626' WHERE account_number = 2700;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#E11D48' WHERE account_number = 2750;
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#F43F5E' WHERE account_number = 2760;
UPDATE chart_of_accounts SET default_icon = 'Clock',        default_color = '#FB7185' WHERE account_number = 2770;
UPDATE chart_of_accounts SET default_icon = 'Mail',         default_color = '#F87171' WHERE account_number = 2800;
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#EF4444' WHERE account_number = 2850;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#DC2626' WHERE account_number = 2900;

-- EQUITY (3000–3999) — violet/purple palette
UPDATE chart_of_accounts SET default_icon = 'Scale',        default_color = '#7C3AED' WHERE account_number = 3000;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',   default_color = '#8B5CF6' WHERE account_number = 3100;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#7C3AED' WHERE account_number = 3700;
UPDATE chart_of_accounts SET default_icon = 'Wallet',       default_color = '#8B5CF6' WHERE account_number = 3800;
UPDATE chart_of_accounts SET default_icon = 'Crown',        default_color = '#9333EA' WHERE account_number = 3900;

-- REVENUE (4000–4999) — green/emerald palette
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#16A34A' WHERE account_number = 4000;
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#22C55E' WHERE account_number = 4050;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#15803D' WHERE account_number = 4100;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',   default_color = '#10B981' WHERE account_number = 4200;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',    default_color = '#059669' WHERE account_number = 4250;
UPDATE chart_of_accounts SET default_icon = 'Star',         default_color = '#34D399' WHERE account_number = 4300;
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#16A34A' WHERE account_number = 4700;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#22C55E' WHERE account_number = 4750;
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#F87171' WHERE account_number = 4800;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#10B981' WHERE account_number = 4850;
UPDATE chart_of_accounts SET default_icon = 'Circle',       default_color = '#22C55E' WHERE account_number = 4999;

-- COGS (5000–5499) — amber/orange palette
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#D97706' WHERE account_number = 5000;
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#F59E0B' WHERE account_number = 5100;
UPDATE chart_of_accounts SET default_icon = 'Truck',        default_color = '#F59E0B' WHERE account_number = 5200;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',    default_color = '#D97706' WHERE account_number = 5300;
UPDATE chart_of_accounts SET default_icon = 'Cloud',        default_color = '#FBBF24' WHERE account_number = 5400;

-- EXPENSES (6000–9999) — varied palette matched to category
-- Housing
UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#3B82F6' WHERE account_number = 6000;
UPDATE chart_of_accounts SET default_icon = 'Wrench',       default_color = '#60A5FA' WHERE account_number = 6020;
-- Utilities
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',    default_color = '#F59E0B' WHERE account_number = 6050;
UPDATE chart_of_accounts SET default_icon = 'Smartphone',    default_color = '#FBBF24' WHERE account_number = 6100;
-- Food & Drink
UPDATE chart_of_accounts SET default_icon = 'ShoppingCart',  default_color = '#F97316' WHERE account_number = 6200;
UPDATE chart_of_accounts SET default_icon = 'Utensils',      default_color = '#FB923C' WHERE account_number = 6300;
UPDATE chart_of_accounts SET default_icon = 'Pizza',        default_color = '#FDBA74' WHERE account_number = 6310;
UPDATE chart_of_accounts SET default_icon = 'Coffee',       default_color = '#F97316' WHERE account_number = 6320;
-- Transportation
UPDATE chart_of_accounts SET default_icon = 'Fuel',         default_color = '#14B8A6' WHERE account_number = 6400;
UPDATE chart_of_accounts SET default_icon = 'Bus',          default_color = '#2DD4BF' WHERE account_number = 6410;
-- Insurance
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#6366F1' WHERE account_number = 6500;
-- Health
UPDATE chart_of_accounts SET default_icon = 'Heart',        default_color = '#EC4899' WHERE account_number = 6600;
-- Family
UPDATE chart_of_accounts SET default_icon = 'Baby',         default_color = '#A855F7' WHERE account_number = 6700;
-- Education
UPDATE chart_of_accounts SET default_icon = 'GraduationCap',default_color = '#8B5CF6' WHERE account_number = 6800;
-- Shopping
UPDATE chart_of_accounts SET default_icon = 'ShoppingBag',  default_color = '#E11D48' WHERE account_number = 6900;
-- Travel
UPDATE chart_of_accounts SET default_icon = 'Plane',        default_color = '#0EA5E9' WHERE account_number = 7000;
-- Entertainment
UPDATE chart_of_accounts SET default_icon = 'Sparkles',     default_color = '#A855F7' WHERE account_number = 7010;
UPDATE chart_of_accounts SET default_icon = 'Tv',           default_color = '#C084FC' WHERE account_number = 7020;
-- Pets
UPDATE chart_of_accounts SET default_icon = 'PawPrint',     default_color = '#D97706' WHERE account_number = 7050;
-- Personal Care
UPDATE chart_of_accounts SET default_icon = 'Scissors',     default_color = '#F43F5E' WHERE account_number = 7080;
-- Giving
UPDATE chart_of_accounts SET default_icon = 'Gift',         default_color = '#22C55E' WHERE account_number = 7090;
-- Business: Marketing
UPDATE chart_of_accounts SET default_icon = 'Store',        default_color = '#6366F1' WHERE account_number = 8000;
-- Business: Software
UPDATE chart_of_accounts SET default_icon = 'Package',      default_color = '#818CF8' WHERE account_number = 8100;
-- Business: Office
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#64748B' WHERE account_number = 8200;
-- Business: Rent
UPDATE chart_of_accounts SET default_icon = 'Building',      default_color = '#475569' WHERE account_number = 8300;
-- Business: Utilities
UPDATE chart_of_accounts SET default_icon = 'Zap',          default_color = '#94A3B8' WHERE account_number = 8350;
-- Business: Legal
UPDATE chart_of_accounts SET default_icon = 'Scale',        default_color = '#7C3AED' WHERE account_number = 8400;
-- Business: Insurance
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#6366F1' WHERE account_number = 8500;
-- Business: Payroll
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#0D9488' WHERE account_number = 8550;
-- Business: Contractors
UPDATE chart_of_accounts SET default_icon = 'Briefcase',     default_color = '#14B8A6' WHERE account_number = 8600;
-- Business: Travel
UPDATE chart_of_accounts SET default_icon = 'Plane',        default_color = '#0EA5E9' WHERE account_number = 8650;
-- Business: Depreciation
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#94A3B8' WHERE account_number = 8700;
-- Business: Interest
UPDATE chart_of_accounts SET default_icon = 'CreditCard',   default_color = '#F87171' WHERE account_number = 8720;
-- Business: Bank Fees
UPDATE chart_of_accounts SET default_icon = 'DollarSign',   default_color = '#F59E0B' WHERE account_number = 8730;
-- Business: R&D
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',    default_color = '#8B5CF6' WHERE account_number = 8750;
-- Business: Bad Debt
UPDATE chart_of_accounts SET default_icon = 'Receipt',      default_color = '#DC2626' WHERE account_number = 8760;
-- Taxes
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#555F70' WHERE account_number = 9000;
UPDATE chart_of_accounts SET default_icon = 'Building',     default_color = '#64748B' WHERE account_number = 9100;
-- Uncategorized
UPDATE chart_of_accounts SET default_icon = 'Circle',       default_color = '#94A3B8' WHERE account_number = 9999;

-- ── Drop and recreate functions with updated signatures ──────────────

DROP FUNCTION IF EXISTS seed_chart_of_accounts(uuid);
DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

-- ── seed_chart_of_accounts (updated to copy icon + color) ───────────

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile_type text;
    v_count integer;
BEGIN
    SELECT profile_type INTO v_profile_type
    FROM profiles
    WHERE id = p_profile_id;

    IF v_profile_type IS NULL THEN
        RAISE EXCEPTION 'Profile % not found', p_profile_id;
    END IF;

    INSERT INTO user_chart_of_accounts (
        profile_id,
        template_account_number,
        account_number,
        display_name,
        class,
        account_type,
        account_detail,
        section,
        sub_type,
        is_bridge,
        is_active,
        is_user_created,
        is_system_account,
        current_balance,
        icon,
        color
    )
    SELECT
        p_profile_id,
        m.account_number,
        m.account_number,
        m.default_display_name,
        m.section,
        m.account_type,
        m.sub_type,
        m.section,
        m.sub_type,
        m.is_bridge,
        true,
        false,
        false,
        0,
        m.default_icon,
        m.default_color
    FROM chart_of_accounts m
    WHERE m.status = 'current'
      AND (
        CASE
            WHEN v_profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                m.visible_personal = true OR m.is_bridge = true
            WHEN v_profile_type = 'business' THEN
                m.visible_business = true OR m.is_bridge = true
            ELSE
                m.visible_personal = true OR m.is_bridge = true
        END
      )
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RAISE NOTICE 'Seeded % accounts for profile % (type: %)', v_count, p_profile_id, v_profile_type;
END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- ── admin_push_coa_to_existing_users (updated to copy icon + color) ──

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE(profile_id uuid, profile_name text, profile_type text, accounts_seeded integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile RECORD;
    v_count integer;
    v_total_profiles integer := 0;
    v_total_accounts integer := 0;
BEGIN
    FOR v_profile IN
        SELECT id, display_name, profile_type
        FROM profiles
        WHERE is_deleted = false
        ORDER BY display_name
    LOOP
        -- Delete existing accounts for this profile
        DELETE FROM user_chart_of_accounts
        WHERE profile_id = v_profile.id;

        -- Re-seed from master (now including icon + color)
        INSERT INTO user_chart_of_accounts (
            profile_id,
            template_account_number,
            account_number,
            display_name,
            class,
            account_type,
            account_detail,
            section,
            sub_type,
            is_bridge,
            is_active,
            is_user_created,
            is_system_account,
            current_balance,
            icon,
            color
        )
        SELECT
            v_profile.id,
            m.account_number,
            m.account_number,
            m.default_display_name,
            m.section,
            m.account_type,
            m.sub_type,
            m.section,
            m.sub_type,
            m.is_bridge,
            true,
            false,
            false,
            0,
            m.default_icon,
            m.default_color
        FROM chart_of_accounts m
        WHERE m.status = 'current'
          AND (
            CASE
                WHEN v_profile.profile_type IN ('personal', 'household', 'child', 'beginner') THEN
                    m.visible_personal = true OR m.is_bridge = true
                WHEN v_profile.profile_type = 'business' THEN
                    m.visible_business = true OR m.is_bridge = true
                ELSE
                    m.visible_personal = true OR m.is_bridge = true
            END
          )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_count = ROW_COUNT;
        v_total_profiles := v_total_profiles + 1;
        v_total_accounts := v_total_accounts + v_count;

        profile_id := v_profile.id;
        profile_name := v_profile.display_name;
        profile_type := v_profile.profile_type;
        accounts_seeded := v_count;
        RETURN NEXT;
    END LOOP;

    RAISE NOTICE 'Pushed COA to % profiles, total % accounts', v_total_profiles, v_total_accounts;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;

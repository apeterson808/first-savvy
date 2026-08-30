/*
# Add Personal "Other Expense" Root Account 7999 + Restrict 9999 to Business

## Purpose
Personal users currently see "Uncategorized Expense" (account 9999) grouped under the
"Other Expense" account type alongside business-only accounts (Depreciation, Amortization,
Home Office). This creates a confusing experience for personal users who don't need the
business concept of "Other Expense."

This migration:
1. Creates a new root account 7999 — section=expense, account_type="Other Expense",
   sub_type="Uncategorized Expense", visible to personal profiles only.
2. Adds a single template under 7999: "Uncategorized Expense" (personal only).
3. Removes "personal" from the entity_types on root account 9999 and its template,
   making 9999 business-only (sole_prop, partnership, s_corp, c_corp).
4. Updates the seed_chart_of_accounts() and admin_push_coa_to_existing_users() functions
   to treat 7999 as a system account (auto-activated) the same way 3000 and 9999 are.

## Tables Affected
- chart_of_accounts: INSERT new row 7999; UPDATE row 9999 entity_types
- account_templates: INSERT new template for 7999; UPDATE template for 9999 entity_types
- Functions: seed_chart_of_accounts(), admin_push_coa_to_existing_users()

## Security
No RLS or policy changes. No new tables. Existing admin-only access patterns unchanged.

## Notes
- No user_chart_of_accounts rows currently reference 9999 (verified before migration),
  so removing personal visibility from 9999 does not orphan any existing user data.
- Account 7999 falls within the personal expense range (6000-7999) per the architecture
  cards shown in the admin UI.
*/

-- 1. Create root account 7999 for personal "Other Expense"
INSERT INTO chart_of_accounts (
  account_number, section, account_type, sub_type, default_display_name,
  entity_types, is_bridge, is_contra, status, notes, sort_order
) VALUES (
  7999, 'expense', 'Other Expense', 'Uncategorized Expense', 'Uncategorized Expense',
  ARRAY['personal']::text[], false, false, 'current',
  'Catch-all for personal expenses that cannot be auto-categorized. Monitor balance as a data quality metric.',
  7999
)
ON CONFLICT (account_number) DO UPDATE SET
  section = EXCLUDED.section,
  account_type = EXCLUDED.account_type,
  sub_type = EXCLUDED.sub_type,
  default_display_name = EXCLUDED.default_display_name,
  entity_types = EXCLUDED.entity_types,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- 2. Add template for 7999 (personal only)
INSERT INTO account_templates (
  account_number, sub_order, tier, default_display_name, entity_types, notes, sort_order
) VALUES (
  7999, 1, 'default', 'Uncategorized Expense',
  ARRAY['personal']::text[],
  'Catch-all for personal expenses that cannot be auto-categorized.',
  0
)
ON CONFLICT (account_number, sub_order) DO UPDATE SET
  tier = EXCLUDED.tier,
  default_display_name = EXCLUDED.default_display_name,
  entity_types = EXCLUDED.entity_types,
  notes = EXCLUDED.notes,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- 3. Restrict 9999 root account to business-only (remove personal)
UPDATE chart_of_accounts
SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[],
    updated_at = now()
WHERE account_number = 9999;

-- 4. Restrict 9999 template to business-only (remove personal)
UPDATE account_templates
SET entity_types = ARRAY['sole_prop', 'partnership', 's_corp', 'c_corp']::text[],
    updated_at = now()
WHERE account_number = 9999;

-- 5. Update seed_chart_of_accounts() to treat 7999 as a system account
CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entity_type text;
  v_class      text;
  v_is_active  boolean;
  r_template   record;
BEGIN
  SELECT entity_type INTO v_entity_type FROM profiles WHERE id = p_profile_id;
  IF v_entity_type IS NULL THEN
    v_entity_type := 'personal';
  END IF;

  FOR r_template IN
    SELECT
      coa.account_number,
      coa.section,
      coa.account_type,
      coa.sub_type,
      coa.is_bridge,
      coa.is_contra,
      coa.default_icon,
      coa.default_color,
      at.default_display_name,
      at.account_number AS template_account_number,
      at.sub_order
    FROM   account_templates at
    JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
    WHERE  at.tier        = 'default'
      AND  at.sub_order   IS NOT NULL
      AND  (
             coa.entity_types @> ARRAY[v_entity_type]::text[]
             OR coa.is_bridge = true
           )
      AND  (
             at.entity_types @> ARRAY[v_entity_type]::text[]
             OR at.is_bridge = true
           )
    ORDER BY coa.account_number, at.sub_order
  LOOP
    v_class := CASE r_template.section
      WHEN 'cogs' THEN 'expense'
      ELSE r_template.section
    END;

    v_is_active := (
      r_template.is_bridge = true
      OR r_template.account_number IN (3000, 7999, 9999)
    );

    INSERT INTO user_chart_of_accounts (
      profile_id,
      account_number,
      template_account_number,
      display_name,
      account_type,
      account_detail,
      section,
      sub_type,
      class,
      is_active,
      is_bridge,
      is_contra,
      is_user_created,
      is_system_account,
      current_balance,
      icon,
      color,
      sub_account_order,
      created_at,
      updated_at
    ) VALUES (
      p_profile_id,
      r_template.account_number,
      r_template.template_account_number,
      r_template.default_display_name,
      r_template.account_type,
      r_template.sub_type,
      r_template.section,
      r_template.sub_type,
      v_class,
      v_is_active,
      r_template.is_bridge,
      r_template.is_contra,
      false,
      (r_template.account_number IN (3000, 7999, 9999)),
      0,
      r_template.default_icon,
      r_template.default_color,
      1,
      now(),
      now()
    )
    ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
      SET display_name            = EXCLUDED.display_name,
          account_type            = EXCLUDED.account_type,
          account_detail         = EXCLUDED.account_detail,
          section                 = EXCLUDED.section,
          sub_type                = EXCLUDED.sub_type,
          class                   = EXCLUDED.class,
          is_bridge               = EXCLUDED.is_bridge,
          is_contra               = EXCLUDED.is_contra,
          template_account_number = EXCLUDED.template_account_number,
          icon                    = EXCLUDED.icon,
          color                   = EXCLUDED.color,
          updated_at              = now();
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION seed_chart_of_accounts(uuid) TO authenticated;

-- 6. Update admin_push_coa_to_existing_users() to treat 7999 as a system account
DROP FUNCTION IF EXISTS admin_push_coa_to_existing_users();

CREATE OR REPLACE FUNCTION admin_push_coa_to_existing_users()
RETURNS TABLE (profile_id uuid, accounts_upserted integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r_profile      record;
  v_upserted     integer;
  r_template     record;
  v_class        text;
  v_is_active    boolean;
BEGIN
  FOR r_profile IN
    SELECT id, entity_type
    FROM   profiles
    WHERE  entity_type IS NOT NULL
    ORDER BY created_at
  LOOP
    v_upserted := 0;

    FOR r_template IN
      SELECT
        coa.account_number,
        coa.section,
        coa.account_type,
        coa.sub_type,
        coa.is_bridge,
        coa.is_contra,
        coa.default_icon,
        coa.default_color,
        at.default_display_name,
        at.account_number AS template_account_number,
        at.sub_order
      FROM   account_templates at
      JOIN   chart_of_accounts coa ON coa.account_number = at.account_number
      WHERE  at.tier        = 'default'
        AND  at.sub_order   IS NOT NULL
        AND  (
               coa.entity_types @> ARRAY[r_profile.entity_type]::text[]
               OR coa.is_bridge = true
             )
        AND  (
               at.entity_types @> ARRAY[r_profile.entity_type]::text[]
               OR at.is_bridge = true
             )
      ORDER BY coa.account_number, at.sub_order
    LOOP
      v_class := CASE r_template.section
        WHEN 'cogs' THEN 'expense'
        ELSE r_template.section
      END;

      v_is_active := (
        r_template.is_bridge = true
        OR r_template.account_number IN (3000, 7999, 9999)
      );

      INSERT INTO user_chart_of_accounts (
        profile_id,
        account_number,
        template_account_number,
        display_name,
        account_type,
        account_detail,
        section,
        sub_type,
        class,
        is_active,
        is_bridge,
        is_contra,
        is_user_created,
        is_system_account,
        current_balance,
        icon,
        color,
        sub_account_order,
        created_at,
        updated_at
      ) VALUES (
        r_profile.id,
        r_template.account_number,
        r_template.template_account_number,
        r_template.default_display_name,
        r_template.account_type,
        r_template.sub_type,
        r_template.section,
        r_template.sub_type,
        v_class,
        v_is_active,
        r_template.is_bridge,
        r_template.is_contra,
        false,
        (r_template.account_number IN (3000, 7999, 9999)),
        0,
        r_template.default_icon,
        r_template.default_color,
        1,
        now(),
        now()
      )
      ON CONFLICT (profile_id, account_number, sub_account_order) DO UPDATE
        SET display_name            = EXCLUDED.display_name,
            account_type            = EXCLUDED.account_type,
            account_detail         = EXCLUDED.account_detail,
            section                 = EXCLUDED.section,
            sub_type                = EXCLUDED.sub_type,
            class                   = EXCLUDED.class,
            is_bridge               = EXCLUDED.is_bridge,
            is_contra               = EXCLUDED.is_contra,
            template_account_number = EXCLUDED.template_account_number,
            icon                    = EXCLUDED.icon,
            color                   = EXCLUDED.color,
            updated_at              = now();

      v_upserted := v_upserted + 1;
    END LOOP;

    RETURN QUERY SELECT r_profile.id, v_upserted;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION admin_push_coa_to_existing_users() TO authenticated;

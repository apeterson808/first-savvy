/*
# Fix create_draft_je_on_transaction_insert trigger to use opposite-side logic

## Problem
Same bug as sync_je_on_transaction_update: the insert trigger determines
the offset (category/suspense) line direction based on the account class
independently of the bank line direction. This can put both lines on the
same side for certain combinations (e.g., income with no category using
suspense account which is expense-class).

## Fix
Change the offset line to ALWAYS be the opposite direction of the bank line.
*/

CREATE OR REPLACE FUNCTION public.create_draft_je_on_transaction_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_je_id uuid;
  v_entry_number text;
  v_bank_class text;
  v_category_class text;
  v_suspense_id uuid;
  v_offset_account_id uuid;
  v_bank_is_debit boolean;
  v_line_num integer := 1;
  v_amount numeric;
BEGIN
  -- Don't create JE for voided transactions
  IF NEW.status = 'voided' THEN
    RETURN NEW;
  END IF;

  -- Skip if JE already assigned
  IF NEW.journal_entry_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Need a bank account to create JE
  IF NEW.bank_account_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_amount := ABS(COALESCE(NEW.amount, 0));
  IF v_amount = 0 THEN
    RETURN NEW;
  END IF;

  -- Get bank account class
  SELECT class INTO v_bank_class
  FROM user_chart_of_accounts WHERE id = NEW.bank_account_id;

  IF v_bank_class IS NULL THEN
    RETURN NEW;
  END IF;

  -- Find suspense account for this profile
  SELECT id INTO v_suspense_id
  FROM user_chart_of_accounts
  WHERE profile_id = NEW.profile_id
  AND account_number = 9999
  AND is_system_account = true
  LIMIT 1;

  -- Determine the offset account
  IF NEW.category_account_id IS NOT NULL THEN
    v_offset_account_id := NEW.category_account_id;
    SELECT class INTO v_category_class
    FROM user_chart_of_accounts WHERE id = NEW.category_account_id;
  ELSIF v_suspense_id IS NOT NULL THEN
    v_offset_account_id := v_suspense_id;
    v_category_class := 'expense';
  ELSE
    -- No suspense account seeded yet — skip JE creation
    RETURN NEW;
  END IF;

  -- Get the JE number
  v_entry_number := get_next_je_number(NEW.profile_id);

  -- Determine direction for bank side
  v_bank_is_debit := get_je_debit_side_for_bank(v_bank_class, COALESCE(NEW.type, 'expense'), NEW.amount);

  -- Create the draft journal entry
  INSERT INTO journal_entries (
    profile_id, user_id, entry_date, entry_number, description, entry_type, source, status
  ) VALUES (
    NEW.profile_id,
    COALESCE(NEW.user_id, auth.uid()),
    NEW.date,
    v_entry_number,
    COALESCE(NEW.description, NEW.original_description, ''),
    CASE NEW.type
      WHEN 'transfer' THEN 'transfer'
      WHEN 'income'   THEN 'deposit'
      WHEN 'expense'  THEN
        CASE v_bank_class
          WHEN 'liability' THEN 'charge'
          ELSE 'withdrawal'
        END
      ELSE 'adjustment'
    END,
    CASE
      WHEN NEW.source = 'import' THEN 'import'
      WHEN NEW.source = 'manual' THEN 'manual'
      ELSE 'system'
    END,
    'draft'
  )
  RETURNING id INTO v_je_id;

  -- Line 1: Offset (category/suspense) — ALWAYS opposite of bank
  IF v_bank_is_debit THEN
    -- Bank is debit → offset is credit
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      credit_amount, description
    ) VALUES (
      v_je_id, NEW.profile_id, COALESCE(NEW.user_id, auth.uid()),
      v_offset_account_id, v_line_num,
      v_amount, COALESCE(NEW.description, NEW.original_description, '')
    );
  ELSE
    -- Bank is credit → offset is debit
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, description
    ) VALUES (
      v_je_id, NEW.profile_id, COALESCE(NEW.user_id, auth.uid()),
      v_offset_account_id, v_line_num,
      v_amount, COALESCE(NEW.description, NEW.original_description, '')
    );
  END IF;

  v_line_num := v_line_num + 1;

  -- Line 2: Bank side
  IF v_bank_is_debit THEN
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      debit_amount, description
    ) VALUES (
      v_je_id, NEW.profile_id, COALESCE(NEW.user_id, auth.uid()),
      NEW.bank_account_id, v_line_num,
      v_amount, COALESCE(NEW.description, NEW.original_description, '')
    );
  ELSE
    INSERT INTO journal_entry_lines (
      journal_entry_id, profile_id, user_id, account_id, line_number,
      credit_amount, description
    ) VALUES (
      v_je_id, NEW.profile_id, COALESCE(NEW.user_id, auth.uid()),
      NEW.bank_account_id, v_line_num,
      v_amount, COALESCE(NEW.description, NEW.original_description, '')
    );
  END IF;

  -- Assign JE back to transaction
  NEW.journal_entry_id := v_je_id;
  NEW.current_journal_entry_id := v_je_id;
  IF NEW.original_journal_entry_id IS NULL THEN
    NEW.original_journal_entry_id := v_je_id;
  END IF;

  RETURN NEW;
END;
$function$;

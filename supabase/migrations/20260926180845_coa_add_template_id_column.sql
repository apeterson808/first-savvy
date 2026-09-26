-- Add template_id column to user_chart_of_accounts with FK to account_templates
-- ON DELETE RESTRICT: the database itself blocks deleting any template that a user account references
ALTER TABLE user_chart_of_accounts
  ADD COLUMN IF NOT EXISTS template_id uuid;

-- Add FK constraint with ON DELETE RESTRICT
ALTER TABLE user_chart_of_accounts
  ADD CONSTRAINT ucoa_template_id_fk
  FOREIGN KEY (template_id) REFERENCES account_templates(id)
  ON DELETE RESTRICT;

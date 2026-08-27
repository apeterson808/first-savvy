/*
# COA Library-Only Model — Step 2: Move All Templates to Library Tier

## Changes
1. Move all 128 "default" tier templates to "library" tier
2. Keep only system account templates (3000, 9999) as "default" tier
*/

-- Move all templates to library, then restore system accounts to default
UPDATE account_templates SET tier = 'library', updated_at = now();

-- Restore system accounts to default tier
UPDATE account_templates
SET tier = 'default', updated_at = now()
WHERE account_number IN (3000, 9999);

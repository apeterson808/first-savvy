/*
  # Make reward_id nullable on reward_redemptions

  ## Change
  - `reward_redemptions.reward_id` is changed from NOT NULL to nullable

  ## Reason
  Instant "spend stars at a store" redemptions are not tied to a catalog reward,
  so reward_id must be allowed to be NULL for those rows.
  Existing rows are unaffected.
*/

ALTER TABLE reward_redemptions
  ALTER COLUMN reward_id DROP NOT NULL;

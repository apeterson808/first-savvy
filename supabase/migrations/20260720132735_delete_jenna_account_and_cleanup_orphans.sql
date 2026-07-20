/*
# Delete Jenna's Account and Clean Up Orphaned Data

## Purpose
Remove Jenna Peterson's test account and all related data so the household model
can be rebuilt cleanly. Also removes Andrew's orphaned profile_memberships rows
that point at soft-deleted business profiles.

## What Gets Deleted
1. `auth.users` row for Jenna (user_id: 67174451-9eeb-404c-b8a1-3e2a0db7cb77)
2. `user_settings` row for Jenna
3. `profiles` row for Jenna (id: 536da998-f894-4bc9-958b-9ff70b9b7cb2)
4. `profile_memberships` rows:
   - Jenna's owner membership on her own profile (id: 892b62bc)
   - Jenna's co_owner membership on Andrew's household (id: 20c990fd)
   - Andrew's co_owner membership on Jenna's profile (id: 864847e3)
   - Andrew's 3 orphaned memberships on deleted business profiles
5. `contacts` rows:
   - Jenna's contact entry on Andrew's profile (id: d8e227ba)
   - Andrew's reciprocal contact on Jenna's profile (id: 900dc52e)
6. `household_invitations` row (id: 9ce9aff9)

## What Is Preserved
- Andrew's household profile (761b9597) and all its data
- Andrew's children (Isabella, Tucker)
- All of Andrew's financial data
- Andrew's owner membership on his household profile
*/

-- 1. Delete the household invitation
DELETE FROM household_invitations
WHERE id = '9ce9aff9-52bf-428f-967f-c550fbd93894';

-- 2. Delete ALL profile_memberships rows
DELETE FROM profile_memberships
WHERE id IN (
  '892b62bc-e3be-47c0-8892-d07ff1d8ddd2',  -- Jenna's owner membership on her profile
  '20c990fd-6f11-4545-b30b-cc8084ac70b0',  -- Jenna's co_owner on Andrew's household
  '864847e3-6d0f-4b59-8d9d-e1ff9db88c71',  -- Andrew's co_owner on Jenna's profile
  'a0953b23-a9fc-4aa7-9699-9cd676ac4460',  -- Andrew's orphaned membership (deleted biz 6f3e53ed)
  'd2bef0b5-5ec5-473c-a3e2-5ab11c7fbbe3',  -- Andrew's orphaned membership (deleted biz 1732c22c)
  'ab5b2e64-3735-419a-9863-25ffc7605989'   -- Andrew's orphaned membership (deleted biz 6ef32628)
);

-- 3. Delete contacts: Jenna's on Andrew's profile AND Andrew's reciprocal on Jenna's profile
DELETE FROM contacts
WHERE id IN (
  'd8e227ba-e03a-408f-a46d-9cf33c1fe286',  -- Jenna's contact on Andrew's profile
  '900dc52e-0a23-4214-bcc3-91fcedcf7265'   -- Andrew's reciprocal contact on Jenna's profile
);

-- 4. Delete Jenna's personal profile
DELETE FROM profiles
WHERE id = '536da998-f894-4bc9-958b-9ff70b9b7cb2';

-- 5. Delete Jenna's user_settings
DELETE FROM user_settings
WHERE id = '67174451-9eeb-404c-b8a1-3e2a0db7cb77';

-- 6. Delete Jenna's auth.users entry
DELETE FROM auth.users
WHERE id = '67174451-9eeb-404c-b8a1-3e2a0db7cb77';

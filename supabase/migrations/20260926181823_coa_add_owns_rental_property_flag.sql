-- Add owns_rental_property flag to profiles table
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS owns_rental_property boolean DEFAULT false;

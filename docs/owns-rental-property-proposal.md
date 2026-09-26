# Where Users Turn On "I Own Rental Property"

## Context

The `owns_rental_property` flag on the `profiles` table controls whether 9990 Rental Property Expenses appears in the account library for personal profiles. The flag is also checked alongside whether the profile already has a 1400.2 Rental Property asset or 7920 Rental Income account.

The other two triggers (having the asset or income account) are automatic — the user doesn't need to do anything. The flag is for users who own rental property but haven't yet set up the corresponding accounts.

## Proposal: Both onboarding and profile settings

### 1. Onboarding

When a new personal profile is created, add an optional checkbox in the profile creation flow:

> "I own rental property" — with helper text: "We'll show rental property expense categories in your account library."

This sets `owns_rental_property = true` on the new profile. The user can turn it off later in profile settings.

### 2. Profile Settings

In the Edit Profile dialog (already exists at `src/components/profiles/EditProfileDialog.jsx`), add a toggle:

> "I own rental property"

Show it only for personal profiles (`entity_type === 'personal'`). When toggled on, the 9990 category group becomes visible in the library. When toggled off, 9990 hides from the library (existing 9990 accounts remain active but no new ones can be added from the library).

### Why both

- **Onboarding** catches users who know they own rental property before they've set up any accounts. Without the flag, they'd never see 9990 and wouldn't know it exists.
- **Profile settings** lets users toggle it later — e.g. they buy a rental property after onboarding, or they sold it and want to declutter the library.

### Why not just auto-detect

Auto-detection (1400.2 or 7920 exists) already works and is the primary trigger. But it has a chicken-and-egg problem: the user needs to see 9990 to know they should add rental expense accounts, but they won't see 9990 until they've already added rental asset/income accounts. The flag breaks that cycle.

### Not built yet

This is a proposal only. No UI changes made. Build after Phase 6.

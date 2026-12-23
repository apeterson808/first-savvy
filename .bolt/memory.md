# Project memory

## Product intent & audience

- Web app includes a "Profiles" page: a family map canvas of draggable cards (couple at center, other adults + pending invitations left, businesses above, separated co-parent to the right of the couple when one exists, children below, a "+" add card) connected by auto-routed lines labeled with business ownership percentages.
- A separate mobile app mirrors web features; goal is cross-app parity via a shared database. Shared docs folder (`docs/`, e.g. `docs/mobile-canvas-guide.md`) used for cross-project handoff.
- Banking feature spans web pages `Banking.jsx` (Spending, Transactions, Rules, Recurring, Accounts tabs), `AccountDetail.jsx`, and `ConnectionDetail.jsx` (Plaid).

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Family map layout recipe (web and mobile must match exactly): couple card 248 wide, person cards 112 wide, business cards 160 wide, 32px side gaps, 100px between rows, snap grid 20px; cards free-draggable with auto-routed connection lines (`autoRoute.js` on web); mobile uses press-and-hold to drag so one-finger scrolling works.
- Deterministic default layout per card type; fall back to defaults on load failure or offline — never a blank/error state.
- Web pill-style section tabs (`PageTabs.jsx`) use browser-URL logic; on mobile these should become a segmented control or swipeable tabs rather than a direct copy.

## Decisions, constraints & rationale

- Family map: web canvas uses React Flow; mobile reimplements layout math/edge routing natively. Positions persisted per person (not per household) in `family_web_node_positions`; edge sides in `family_web_edge_sides` (web owns editing edge sides; mobile read-only). Save only the dragged card, grid-rounded, debounced ~1s after drop; last-write-wins per person per card. Pending invitations (temp IDs) never saved. Mobile businesses read-only for now; businesses included in first parity pass (accepted pending confirmation).
- Banking handoff to mobile (exact file list provided to user): 3 pages; entire `src/components/banking/` folder (22 interdependent files — partial copies break); `src/api/` logic layer (`transactionService.js` — sole allowed path for posting transactions/editing journal entries, DB-enforced; `chartOfAccounts.js`; `transferMatching.js`; `accountDetection.js`; `duplicateDetection.js`; `csvMappingConfigs.js`; `transactionRules.js`; `transactionSplits.js`); `useAllAccounts.jsx` plus `accountCascade.js`/`accountTypeLabels.js`/`accountWizardConfig.js` and `useHouseholdPeople.js`.
- All banking data is scoped per profile: queries filter by `activeProfile.id` (from `ProfileContext`/`AuthContext`); mobile profile system must exist first or the page shows nothing.
- Plaid linking needs a native Plaid Link SDK on mobile (web popup flow doesn't transfer); budgeted as its own mobile task.
- Sync/refresh re-fetches named data groups that include the profile id in their names — mobile must use identical names.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) and `.entities` helper for categories/contacts; RLS already protects data on the shared DB. Never share the `.env` file — mobile uses its own keys for the same database.
- Preferred handoff mechanism to mobile team: ZIP download from the project.

## Open questions & assumptions

- Mobile team's acceptance of per-person positions, the "include businesses now" recommendation, and the banking file handoff list not yet explicitly confirmed.
- Assumed mobile app uses the same Supabase/DB backend as web (implied by shared-database sync plan; awaiting explicit confirmation).
- Whether mobile wants identical visual styling (colors/typography) or just layout parity is unspecified.
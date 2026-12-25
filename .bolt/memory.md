# Project memory

## Product intent & audience

- Web app includes a "Profiles" page: a family map canvas of draggable cards (couple at center, other adults + pending invitations left, businesses above, separated co-parent to the right of the couple when one exists, children below, a "+" add card) connected by auto-routed lines labeled with business ownership percentages.
- Separate mobile app mirrors web features; cross-app parity via shared database. Handoff docs live in `docs/` (`mobile-canvas-guide.md`, `mobile-banking` handoff, `mobile-child-view-guide.md`).
- Banking feature spans web pages `Banking.jsx` (Spending, Transactions, Rules, Recurring, Accounts tabs), `AccountDetail.jsx`, `ConnectionDetail.jsx` (Plaid).
- Child view: kid-facing screen with Tasks/Goals/Activity tabs, star economy, entered either by child login (username + 4-digit PIN, 5-try lockout) or by a parent viewing "as child" from profile tabs.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; free-draggable cards with auto-routed edges (`autoRoute.js`); mobile uses press-and-hold to drag.
- Deterministic default layout per card type; fall back to defaults on load failure — never a blank/error state.
- Web pill tabs (`PageTabs.jsx`) use URL logic; mobile should use segmented/swipeable tabs instead.
- Child view: blue/sky theme, explicitly no purple (matches mobile's synced styling); amber star-balance pill; kids get a chromeless screen with no navigation chrome; parents in child view have all actions disabled except the dashboard.

## Decisions, constraints & rationale

- Family map: web uses React Flow; mobile reimplements layout/edge routing natively. Positions persisted per person in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s; last-write-wins per person. Pending invitations (temp IDs) never saved. Mobile businesses read-only for now.
- Banking handoff: 3 pages + entire `src/components/banking/` folder (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits, DB-enforced; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. All banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native Plaid Link SDK on mobile (own task). Sync groups include profile id in names — mobile must match. Handoff via ZIP download.
- Child view handoff (`docs/mobile-child-view-guide.md`): children have a dual-ID system — one ID for profile-level data, another for tasks/rewards/stars; using the wrong one yields empty screens. PIN doubles as the child's account password; mobile must replicate the exact sign-in mechanic. Star economy (earning, pending, approval, goals, cash-ins, trip stars) must call the same DB actions, not re-implement. Tier system (Basic/Goals/Money) is stored/displayed but not enforced anywhere — mobile should not invent gating.
- Known security debt (flagged for future hardening on both apps): child PIN stored in two forms including an unhashed copy; PIN check has no rate limiting. Keep auth details in secure storage on mobile; never commit or share credentials/tokens — mobile uses its own keys for the same database (never share `.env`).
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Mobile acceptance pending on: per-person positions, including businesses in first pass, banking file list, and the child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed).
- Whether mobile wants identical visual styling or only layout parity is unspecified.
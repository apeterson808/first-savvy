# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/` (`mobile-canvas-guide.md`, mobile-banking handoff, `mobile-child-view-guide.md`).
- "Profiles" page: family map canvas of draggable cards (couple center, adults + pending invitations left, businesses above, separated co-parent right of couple, children below, "+" add card) connected by auto-routed labeled edges (ownership %).
- Banking feature: pages `Banking.jsx` (sections), `AccountDetail.jsx`, `ConnectionDetail.jsx` (Plaid). Navigation restructured to match mobile model: Banking is an expandable side-nav parent with five children — Spending, Transactions, Accounts, Rules, **Recurring** (promoted from hidden tab to visible fifth choice) — no internal tab bar, no forced default section (neutral landing card lists the five choices). Recurring keeps its existing "coming soon" placeholder; only its discoverability changed. Sync + Link Account buttons moved to a header row. All URL-based section rendering and deep links (`?tab=transactions&date=...`, `/Rules` redirect, dashboard/calendar shortcuts, account-detail back links) preserved.
- Child view: kid-facing Tasks/Goals/Activity tabs, star economy; entered via child login (username + 4-digit PIN, 5-try lockout) or parent "view as child".

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold to drag.
- Deterministic default layout per card type; fall back to defaults on load failure — never a blank/error state.
- Web pill tabs (`PageTabs.jsx`, URL-driven) reusable but removed from Banking only; other pages may still use it.
- Side navigation: Banking parent expands/collapses without navigating; indented children reuse existing menu styling (colors, spacing, icons, responsive behavior), active child highlighted, auto-expands when a child page is active, slide-out menu closes on selection, disabled for child profiles like old Banking item. In collapsed sidebar, Banking shows icon only with toggle behavior.
- Banking neutral landing: simple card listing the five sections as large clickable choices; no financial data changes.
- Child view: blue/sky theme, explicitly no purple; amber star-balance pill; chromeless for kids; parents in child view have all actions disabled except the dashboard.

## Decisions, constraints & rationale

- Family map: web uses React Flow; mobile reimplements layout/edges natively. Positions persisted per person in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s; last-write-wins per person. Pending invitations (temp IDs) never saved. Mobile businesses read-only for now.
- Banking restructure kept minimal: changes confined to navigation component(s) and `Banking.jsx`; tab-based URL format preserved for deep links; one implementation per section; no database, query, workflow, or mobile changes.
- Banking internals: entire `src/components/banking/` folder (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits, DB-enforced; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. All banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native Plaid Link SDK on mobile (own task). Sync groups include profile id in names — mobile must match. Handoff via ZIP download.
- Child view handoff: dual-ID system per child (one for profile data, one for tasks/rewards/stars); wrong ID yields empty screens. PIN doubles as the child's account password; mobile must replicate the sign-in mechanic exactly. Star economy must call the same DB actions, not re-implement. Tier system (Basic/Goals/Money) stored/displayed but not enforced — mobile should not invent gating.
- Known security debt (flagged for future hardening on both apps): child PIN stored in two forms including an unhashed copy; PIN check has no rate limiting. Keep auth details in secure storage on mobile; never commit or share credentials/tokens — mobile uses its own keys for the same database (never share `.env`).
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Mobile acceptance pending on: per-person positions, including businesses in first pass, banking file list, and the child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed).
- Whether mobile wants identical visual styling or only layout parity is unspecified.
# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/` (`mobile-canvas-guide.md`, mobile-banking handoff, `mobile-child-view-guide.md`).
- Two-tier plan model, **stacked (not separate)**: Family (free) = household system only (calendar, chores, stars, rewards, family map) with all money pages gated; Money (paid) = household **plus** all financials (banking, budgeting, net worth). Every customer sees household; no money-only variant yet.
- Signup defaults to free Family; paid plan is an upgrade from inside, not a signup choice.
- "Profiles" page: family map canvas of draggable cards (couple center, adults + pending invitations left, businesses above, separated co-parent right of couple, children below, "+" add card) connected by auto-routed labeled edges (ownership %).
- Banking: `Banking.jsx`, `AccountDetail.jsx`, `ConnectionDetail.jsx` (Plaid). Banking is an expandable side-nav parent with five children — Spending, Transactions, Accounts, Rules, Recurring — no internal tab bar, neutral landing card lists the five choices. Recurring is a "coming soon" placeholder; only discoverability changed. Sync + Link Account in a header row. All URL-based section rendering and deep links (`?tab=transactions&date=...`, `/Rules` redirect, dashboard/calendar shortcuts, back links) preserved.
- Child view: kid-facing Tasks/Goals/Activity tabs, star economy; entered via child login (username + 4-digit PIN, 5-try lockout) or parent "view as child".

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold to drag.
- Deterministic default layout per card type; fall back to defaults on load failure — never a blank/error state.
- Web pill tabs (`PageTabs.jsx`, URL-driven) reusable but removed from Banking only.
- Side navigation: Banking parent expands/collapses without navigating; indented children reuse existing menu styling, active child highlighted, auto-expands on child page, slide-out closes on selection, disabled for child profiles. Collapsed sidebar: Banking icon-only with toggle. Planned (future): household features grouped as **one menu group + one dashboard card** so the whole unit can be hidden via a single preference (money-only variant, Option B).
- Child view: blue/sky theme, explicitly no purple; amber star-balance pill; chromeless for kids; parents in child view have all actions disabled except the dashboard.

## Decisions, constraints & rationale

- Plans built stacked by choice: matches product growth (household first, money layered on), keeps household as the free hook and upgrade funnel; zero extra cost now. Money-only (hide household via stored preference + menu check, nothing deleted, toggle restores) agreed as a fast follow if demand appears.
- Family map: web uses React Flow; mobile reimplements natively. Positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s, last-write-wins. Pending invitations (temp IDs) never saved. Mobile businesses read-only.
- Banking restructure kept minimal: navigation components + `Banking.jsx` only; tab-based URLs preserved; no DB/query/workflow/mobile changes.
- Banking internals: entire `src/components/banking/` (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits, DB-enforced; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. All banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native SDK on mobile. Sync group names include profile id — mobile must match. Handoff via ZIP.
- Child view handoff: dual-ID system per child (profile data vs tasks/rewards/stars); wrong ID yields empty screens. PIN doubles as child's account password; mobile must replicate the sign-in mechanic exactly (credentials in secure storage; never commit/share tokens or keys; mobile uses its own keys for the same DB). Star economy must call the same DB actions. Tier system (Basic/Goals/Money) stored/displayed but not enforced — mobile shouldn't invent gating.
- Known security debt (both apps): child PIN stored in two forms including an unhashed copy; PIN check has no rate limiting — flagged for hardening.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Pricing/plans: should new signups pick a plan at signup (Family vs Money) or keep free-then-upgrade flow? Is re-enabling household for money-only customers free self-serve or plan-tied? Awaiting user decision; household hide-toggle designed as fast follow.
- Mobile acceptance pending on: per-person positions, businesses in first pass, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed).
- Whether mobile wants identical visual styling or only layout parity is unspecified.
# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/` (`mobile-canvas-guide.md`, mobile-banking handoff, `mobile-child-view-guide.md`).
- Two-tier plan model, stacked: Family (free) = household system only; Money (paid) = financials plus the household system. No money-only variant in production yet, but designed for as a hidden-door option.
- **Approved navigation model ("two front doors, one household system")**: free accounts get a single-screen household experience — no side navigation, no app chrome — with internal top tabs (recommended: Today, Calendar, Tasks, Rewards, Family; Today is the command center: today's events/meals/chores, pending approvals, star standings). Upgrade prompts live inside the screen (quiet "Powered by First Savvy" line + existing upgrade page), not as disabled menu items. Paid accounts keep the full financial side navigation plus one "Family" nav item opening the same household screen; the money dashboard gets a small household summary card opening that screen. Money-only customers simply lack the Family button; a single setting (Settings + offered at signup) toggles it on/off anytime, nothing deleted, fully reversible. Kids' child view unchanged by all of this.
- "Profiles" page: family map canvas of draggable cards (couple center, adults + pending invitations left, businesses above, separated co-parent right of couple, children below, "+" add card) connected by auto-routed labeled edges (ownership %).
- Banking: `Banking.jsx`, `AccountDetail.jsx`, `ConnectionDetail.jsx` (Plaid). Banking is an expandable side-nav parent with five children — Spending, Transactions, Accounts, Rules, Recurring — no internal tab bar; Recurring is a "coming soon" placeholder. Sync + Link Account in a header row. All URL-based section rendering and deep links (`?tab=transactions&date=...`, `/Rules` redirect, dashboard/calendar shortcuts, back links) preserved.
- Child view: kid-facing Tasks/Goals/Activity tabs, star economy; entered via child login (username + 4-digit PIN, 5-try lockout) or parent "view as child".

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Free household screen must feel like its own focused product (Skylight-like), not a crippled full app; internal top tabs preferred over one long scrolling page (rejected as crowded). Pattern mirrors the kid view's tab structure.
- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold to drag.
- Deterministic default layout per card type; fall back to defaults on load failure — never a blank/error state.
- Web pill tabs (`PageTabs.jsx`, URL-driven) reusable; removed from Banking only.
- Side navigation: Banking parent expands/collapses without navigating; indented children reuse existing menu styling, active child highlighted, auto-expands on child page, slide-out closes on selection, disabled for child profiles. Collapsed sidebar: Banking icon-only with toggle. Household features remain one menu group + one dashboard card so the whole unit can be hidden via a single preference (the new Family door implements this).
- Child view: blue/sky theme, explicitly no purple; amber star-balance pill; chromeless for kids; parents in child view have all actions disabled except the dashboard.

## Decisions, constraints & rationale

- Navigation restructure rationale: free as a focused household command center is a better free experience than gated pages; household stays one self-contained unit so money-only mode is just hiding one door (zero migration); existing gate pages retained as the upgrade pitch if a free user reaches a financial page (e.g., share link).
- Family map: web uses React Flow; mobile reimplements natively. Positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s, last-write-wins. Pending invitations (temp IDs) never saved. Mobile businesses read-only.
- Banking restructure kept minimal: navigation components + `Banking.jsx` only; tab-based URLs preserved; no DB/query/workflow/mobile changes.
- Banking internals: entire `src/components/banking/` (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits, DB-enforced; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. All banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native SDK on mobile. Sync group names include profile id — mobile must match. Handoff via ZIP.
- Child view handoff: dual-ID system per child (profile data vs tasks/rewards/stars); wrong ID yields empty screens. PIN doubles as child's account password; mobile must replicate the sign-in mechanic exactly (credentials in secure storage; never commit/share tokens or keys; mobile uses its own keys for the same DB). Star economy must call the same DB actions. Tier system (Basic/Goals/Money) stored/displayed but not enforced — mobile shouldn't invent gating.
- Known security debt (both apps): child PIN stored in two forms including an unhashed copy; PIN check has no rate limiting — flagged for hardening.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Unresolved from the navigation plan: (1) final free-screen tab set — keep Today/Calendar/Tasks/Rewards/Family or fold the family map into Today; (2) whether "with household vs financials only" is a signup question or everyone gets the Family button by default with a Settings toggle; (3) whether free users see any financial mention inside the household screen beyond the upgrade page.
- Pricing/plans: re-enabling household for money-only customers — free self-serve or plan-tied? (Partially superseded by the new hidden-door toggle, but plan-tie still undecided.)
- Mobile acceptance pending on: per-person positions, businesses in first pass, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed).
- Whether mobile wants identical visual styling or only layout parity is unspecified.
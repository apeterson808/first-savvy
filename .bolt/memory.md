# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/`.
- Two-tier plan model, stacked: Family (free) = household system only; Money (paid) = financials plus household. No money-only variant in production yet; designed as a hidden-door option.
- **Navigation model ("two front doors, one household system")**: free accounts get a focused household experience with side menu (Command Center, Calendar, Tasks, Rewards, Meals, Lists, Profiles) — no top tab bar. Paid accounts keep the full money side nav whose "Family" group expands to the same six household items; household screens render content-only inside money Layout. Money-only customers lack the Family group; a single setting (+ signup option) toggles it, fully reversible. Old deep links redirect.
- **Header hierarchy (user-confirmed)**: only one true app header exists per mode. Free mode: Command Center's top row is the real header. Money mode: the shared top bar (Referral, palette, search, bell) is the real header; Command Center's top row demotes to a page title/header-of-that-page.
- **Avatar relocation (user-corrected plan)**: one avatar button only — it doesn't get hidden in money mode, it *moves* to its single home: the top-right of the real app header. Money mode: rendered in the shared top bar, right after the bell, on every money page (opens existing menu: Account settings, Upgrade plan, Sign out — no new menu, no DB changes). Free mode: stays in Command Center's top row, unchanged. Net: exactly one avatar, always top-right, in both modes. Add event/task/meal buttons on that row untouched in both modes.
- Command Center: week strip of 7 day cards (person-color event markers + dinner); "Up for grabs" list with star values; scrolling member cards grouped Morning/Afternoon/Evening/Anytime; kids show star balance, pending stars, next-reward progress. Task rules unchanged (kids → pending "Waiting for OK"; adults direct; past days locked).
- Meal planning wired into Command Center: "Add meal" plans dinner for selected day; dinner line clickable to plan/edit/delete on any week; reuses Calendar's meal planner panel and DB connection; edit swaps in place. Meals and Lists pages remain placeholders.
- Banking: `Banking.jsx` side-nav parent (Spending, Transactions, Accounts, Rules, Recurring placeholder); URL deep links preserved.
- Child view (Tasks/Goals/Activity, star economy) and kid sign-in (username + 4-digit PIN, 5-try lockout) explicitly unchanged.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Money sidebar keeps original navy styling as source of truth; free family menu restyled to match (navy bg, light-gray text, gray current-page highlight, lighter-navy inner cards). Possible lingering dark-green accents on other family screens — follow-up pending user review.
- Menus match in color/style but not width — family menu slightly wider, fixed; widths ununified.
- Free household screen should feel like its own focused product (Skylight-like), not a crippled app.
- Per-person colors assigned deterministically for week strip + member cards (no purple).
- Family map layout recipe (web/mobile must match): couple 248w, person 112, business 160, 32px side gaps, 100px row gap, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold drag; deterministic defaults, never blank/error.
- Banking nav: parent expands/collapses without navigating; disabled for child profiles; collapsed icon-only with toggle.
- Child view: blue/sky theme, no purple; amber star-balance pill; chromeless; parents' actions disabled except dashboard.
- Avatar convention: single button, always top-right corner of the real header; location is determined by mode, never duplicated.

## Decisions, constraints & rationale

- Build staged: steps 1–3 done and checked; step 4 (meal planning) implemented and compiling. No new DB tables — meal planner reuses Calendar's connection as single source of truth.
- Free-as-focused-command-center rationale: better free experience than gated pages; money-only mode hides one door (zero migration).
- Day tile is a button, so dinner line is a nested clickable element (no button-in-button).
- Family map: React Flow on web, native on mobile; positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only); debounced save (~1s) of dragged card only; pending invites never saved.
- Banking internals: `src/components/banking/` (22 interdependent files); `src/api/` (`transactionService.js` sole path for posting/journal edits, plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`; banking queries filter by `activeProfile.id`; Plaid needs native SDK on mobile; sync group names include profile id; handoff via ZIP.
- Child view handoff: dual-ID system per child; PIN doubles as child's account password; mobile must replicate sign-in exactly (credentials in secure storage; mobile uses its own keys for same DB). Tier system stored/displayed, not enforced.
- Known security debt (both apps): child PIN stored in two forms including unhashed copy; PIN check has no rate limiting — flagged for hardening.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.
- Avatar relocation is UI-only: the existing button/menu component is re-rendered in the money top bar; no DB changes; mode is known app-side so the Command Center title row simply omits it in money mode.

## Open questions & assumptions

- Meal planning: awaiting user confirmation that editing replaces (not duplicates) and deletion works from tiles.
- Whether remaining free family screens should switch dark-green accents to navy.
- Sidebar width parity — intentional difference or unify?
- Whether to remove Manage Profiles/theme/admin from avatar menu once other pages stop relying on them.
- Signup flow for money-only vs household (signup question vs default Family + Settings toggle); whether free users see any financial mention beyond the upgrade card.
- Re-enabling household for money-only customers: free self-serve or plan-tied?
- Free-mode non-Command-Center pages (Calendar, Tasks, Rewards) have no top bar/avatar — accepted as-is for now; user may revisit.
- Mobile acceptance pending on per-person positions, businesses, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (unconfirmed); mobile visual styling vs layout parity unspecified.
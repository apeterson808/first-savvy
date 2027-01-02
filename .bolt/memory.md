# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/`.
- Two-tier plan model, stacked: Family (free) = household system only; Money (paid) = financials plus household. No money-only variant in production yet; designed as a hidden-door option.
- **Navigation model ("two front doors, one household system")**: free accounts get a focused household experience with side menu (Command Center, Calendar, Tasks, Rewards, Meals, Lists, Profiles) — no top tab bar. Paid accounts keep the full money side nav whose "Family" group expands to the same six household items; household screens render content-only inside money Layout. Money-only customers lack the Family group; a single setting (+ signup option) toggles it, fully reversible. Old deep links redirect.
- **Header hierarchy (user-confirmed)**: only one true app header per mode. Free mode: Command Center's top row is the real header. Money mode: shared top bar (Referral, palette, search, bell) is the real header; Command Center's top row demotes to page title.
- **Avatar relocation**: exactly one avatar button, always top-right of the real app header. Money mode: in shared top bar after the bell (existing menu: Account settings, Upgrade plan, Sign out). Free mode: Command Center top row, unchanged. UI-only; no DB changes.
- Command Center: week strip of 7 day cards (person-color event markers + dinner); "Up for grabs" list with star values; member cards grouped Morning/Afternoon/Evening/Anytime; kids show star balance, pending stars, next-reward progress. Task rules unchanged (kids → pending "Waiting for OK"; adults direct; past days locked).
- Meal planning wired into Command Center: "Add meal" plans dinner for selected day; reuses Calendar's meal planner panel and DB connection; edit swaps in place. Meals and Lists pages remain placeholders.
- Banking: `Banking.jsx` side-nav parent (Spending, Transactions, Accounts, Rules, Recurring placeholder); URL deep links preserved.
- Child view (Tasks/Goals/Activity, star economy) and kid sign-in (username + 4-digit PIN, 5-try lockout) explicitly unchanged.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- **Side nav palette (user-approved)**: navy `#2C4A6B` (menu background, both money & family menus), lighter navy `#3A5A7C` (selected item highlight + inner cards), gold `#FFD666` (upgrade card accent on family menu).
- **Palette feature**: top-bar palette button includes a "Side Navigation" section (navy backdrop for context) with clickable hex-copy swatches; downloadable/printable palette sheet includes the same section.
- Money sidebar navy styling is the source of truth; free family menu restyled to match. Possible lingering dark-green accents on other family screens — follow-up pending user review.
- Menus match in color/style but not width — family menu slightly wider, fixed.
- Free household screen should feel like its own focused product (Skylight-like), not a crippled app.
- Per-person colors assigned deterministically for week strip + member cards (no purple).
- Family map layout recipe (web/mobile must match): couple 248w, person 112, business 160, 32px side gaps, 100px row gap, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold drag; deterministic defaults, never blank/error.
- Banking nav: parent expands/collapses without navigating; disabled for child profiles; collapsed icon-only with toggle.
- Child view: blue/sky theme, no purple; amber star-balance pill; chromeless; parents' actions disabled except dashboard.

## Decisions, constraints & rationale

- Build staged: steps 1–3 done; step 4 (meal planning) implemented and compiling. Side-nav palette addition to palette tool + sheet also done, build passing; awaiting user visual confirmation.
- No new DB tables — meal planner reuses Calendar's connection as single source of truth.
- Free-as-focused-command-center rationale: better free experience than gated pages; money-only mode hides one door (zero migration).
- Day tile is a button, so dinner line is a nested clickable element (no button-in-button).
- Family map: React Flow on web, native on mobile; positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only); debounced save (~1s) of dragged card only; pending invites never saved.
- Banking internals: `src/components/banking/` (22 interdependent files); `src/api/` (`transactionService.js` sole path for posting/journal edits, plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`; banking queries filter by `activeProfile.id`; Plaid needs native SDK on mobile; sync group names include profile id; handoff via ZIP.
- Child view handoff: dual-ID system per child; PIN doubles as child's account password; mobile must replicate sign-in exactly (credentials in secure storage; mobile uses its own keys for same DB). Tier system stored/displayed, not enforced.
- Known security debt (both apps): child PIN stored in two forms including unhashed copy; PIN check has no rate limiting — flagged for hardening. Never store PIN/credential values in memory.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Meal planning: awaiting user confirmation that editing replaces (not duplicates) and deletion works from tiles.
- Awaiting user confirmation that the new "Side Navigation" palette section looks right.
- Whether remaining free family screens should switch dark-green accents to navy.
- Sidebar width parity — intentional difference or unify?
- Whether to remove Manage Profiles/theme/admin from avatar menu once other pages stop relying on them.
- Signup flow for money-only vs household; whether free users see any financial mention beyond the upgrade card.
- Re-enabling household for money-only customers: free self-serve or plan-tied?
- Free-mode non-Command-Center pages (Calendar, Tasks, Rewards) have no top bar/avatar — accepted as-is for now.
- Mobile acceptance pending on per-person positions, businesses, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (unconfirmed); mobile visual styling vs layout parity unspecified.
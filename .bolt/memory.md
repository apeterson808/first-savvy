# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/`.
- Two-tier plan model, stacked: Family (free) = household system only; Money (paid) = financials plus household. No money-only variant in production yet; designed for as a hidden-door option.
- **Approved navigation model ("two front doors, one household system")**: free accounts get a focused household experience with a dark green side menu (Command Center, Calendar, Tasks, Rewards, Meals, Lists, Profiles) — no top tab bar. Family name under logo; red badge on Tasks when approvals pending; upgrade card at menu bottom ("Add your money / See the full plan"). Paid accounts keep the full money side nav whose "Family" group expands to the same six household items; household screen renders content-only inside money Layout (no double sidebar). Money-only customers simply lack the Family group; a single setting (+ signup option) toggles it, fully reversible. Old deep links (/Calendar, /Tasks, /Rewards, /Today) redirect correctly.
- **Approved Command Center layout (mockup-driven, steps 1–3 built)**: week strip of 7 day cards (each day's first two events with person-color markers + dinner; tapping updates everything below; today labeled "Today"); "Add event" top right, "Add task" beside day heading, "Up for grabs" list with star values; "Everyone / Dinner" line above member cards; horizontally scrolling member cards, each person with their own color (name, checkboxes, event markers; no purple). Cards show day's appointments, tasks grouped Morning/Afternoon/Evening/Anytime; kids show star balance, pending stars, and next-unaffordable-reward progress bar. Tasks fully checkable via existing rules (kids' check-offs → pending completion "Waiting for OK"; adults record directly; past days locked).
- Avatar menu: Account settings (renamed from Settings), Upgrade plan (free users only), Sign out; Manage Profiles/theme/admin retained until other pages stop relying on them.
- Meals and Lists are menu entries with "coming soon" placeholders (build steps 5–6). Profiles opens the existing family map canvas untouched.
- "Profiles" page: family map canvas of draggable cards (couple center, adults + pending invitations left, businesses above, separated co-parent right, children below, "+" add) with auto-routed labeled edges (ownership %).
- Banking: `Banking.jsx` side-nav parent with children Spending, Transactions, Accounts, Rules, Recurring (placeholder); URL-based sections and deep links preserved.
- Child view (kid-facing Tasks/Goals/Activity, star economy) and kid sign-in (username + 4-digit PIN, 5-try lockout) explicitly unchanged.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Free household screen must feel like its own focused product (Skylight-like), not a crippled app; dark green sidebar per mockup, app's existing colors/components throughout.
- Per-person colors assigned deterministically for week strip + member cards.
- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold drag.
- Deterministic default layout per card type; fall back to defaults on load failure — never blank/error state.
- Side navigation: Banking parent expands/collapses without navigating; indented children reuse menu styling; slide-out closes on selection; disabled for child profiles; collapsed Banking icon-only with toggle.
- Child view: blue/sky theme, no purple; amber star-balance pill; chromeless; parents in child view have actions disabled except dashboard.

## Decisions, constraints & rationale

- Build is staged: steps 1–3 done, awaiting user screen check before step 4 (Grocery list, "Needs your OK", "Coming up" panels below cards). No new database tables created yet (user instruction).
- Free-as-focused-command-center rationale: better free experience than gated pages; household is one self-contained unit so money-only mode hides one door (zero migration); existing gate pages retained as upgrade pitch for free users reaching financial pages (e.g., share links).
- Family map: web uses React Flow; mobile reimplements natively. Positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s, last-write-wins. Pending invitations (temp IDs) never saved.
- Banking kept minimal: nav components + `Banking.jsx` only; tab URLs preserved; no DB/query/workflow/mobile changes.
- Banking internals: `src/components/banking/` (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. All banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native SDK on mobile. Sync group names include profile id. Handoff via ZIP.
- Child view handoff: dual-ID system per child (profile data vs tasks/rewards/stars); wrong ID yields empty screens. PIN doubles as child's account password; mobile must replicate sign-in mechanic exactly (credentials in secure storage; mobile uses its own keys for same DB). Star economy must call the same DB actions. Tier system (Basic/Goals/Money) stored/displayed, not enforced.
- Known security debt (both apps): child PIN stored in two forms including unhashed copy; PIN check has no rate limiting — flagged for hardening.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.

## Open questions & assumptions

- Whether to remove Manage Profiles/theme/admin from the avatar menu once other pages stop relying on them (user to confirm).
- Whether "with household vs financials only" is a signup question or default Family button with a Settings toggle; whether free users see any financial mention inside the household screen beyond the upgrade card.
- Pricing/plans: re-enabling household for money-only customers — free self-serve or plan-tied? (Hidden-door toggle supersedes partially; plan-tie undecided.)
- Mobile acceptance pending on per-person positions, businesses in first pass, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed). Whether mobile wants identical visual styling or only layout parity is unspecified.
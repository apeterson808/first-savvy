# Project memory

## Product intent & audience

- Family finance web app (Vite + React) with a companion mobile app mirroring features via a shared database; handoff docs in `docs/`.
- Two-tier plan model, stacked: Family (free) = household system only; Money (paid) = financials plus household. No money-only variant in production yet; designed as a hidden-door option.
- **Approved navigation model ("two front doors, one household system")**: free accounts get a focused household experience with side menu (Command Center, Calendar, Tasks, Rewards, Meals, Lists, Profiles) — no top tab bar. Family name under logo; red badge on Tasks when approvals pending; upgrade card at menu bottom. Paid accounts keep the full money side nav whose "Family" group expands to the same six household items; household screens render content-only inside money Layout. Money-only customers lack the Family group; a single setting (+ signup option) toggles it, fully reversible. Old deep links (/Calendar, /Tasks, /Rewards, /Today) redirect.
- **Command Center layout (steps 1–3 built)**: week strip of 7 day cards (first two events with person-color markers + dinner; tapping updates everything below); "Add event" / "Add task" buttons; "Up for grabs" list with star values; "Everyone / Dinner" line; horizontally scrolling member cards in per-person colors showing appointments and tasks grouped Morning/Afternoon/Evening/Anytime; kids show star balance, pending stars, and next-unaffordable-reward progress bar. Task rules unchanged (kids → pending "Waiting for OK"; adults direct; past days locked).
- **Command Center meal planning (approved plan, not yet built)**: an existing complete meal planner (recipe list, search, entree/side picking) lives on the Calendar page but is unwired from the Command Center; plan is to add an "Add meal" button, make week-strip dinner text clickable to open the planner pre-set to that day/dinner, reuse the same planner panel, and save via existing meal-planning DB connection (no new tables). Open: whether past days are planable, and whether editing (not just adding) is allowed.
- Avatar menu: Account settings, Upgrade plan (free users only), Sign out; Manage Profiles/theme/admin retained until other pages stop relying on them.
- Meals and Lists are "coming soon" placeholders (steps 5–6); the Command Center meal plan would make meal planning partially live ahead of the full Meals page.
- Profiles opens the family map canvas untouched (draggable cards: couple center, adults + pending invites left, businesses above, co-parent right, children below, "+" add; auto-routed labeled edges with ownership %).
- Banking: `Banking.jsx` side-nav parent with children Spending, Transactions, Accounts, Rules, Recurring (placeholder); URL-based sections and deep links preserved.
- Child view (kid-facing Tasks/Goals/Activity, star economy) and kid sign-in (username + 4-digit PIN, 5-try lockout) explicitly unchanged.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- **Sidebar color direction (corrected)**: the money sidebar keeps its original navy styling as the source of truth; the free family menu is restyled to match — navy background, light-gray menu text, gray highlight on current page, lighter-navy inner cards. Dark-green menu styling was reverted on the money side. Unresolved: other family screens may still carry dark-green accents; follow-up pass pending user review.
- Menus match in color/style but not width — family menu slightly wider, fixed; widths ununified.
- Free household screen must feel like its own focused product (Skylight-like), not a crippled app; existing colors/components throughout.
- Per-person colors assigned deterministically for week strip + member cards (no purple).
- Family map layout recipe (web/mobile must match): couple card 248 wide, person 112, business 160, 32px side gaps, 100px between rows, 20px snap grid; auto-routed edges (`autoRoute.js`); mobile press-and-hold drag. Deterministic defaults per card type; fall back to defaults on load failure — never blank/error.
- Banking nav: parent expands/collapses without navigating; indented children reuse menu styling; slide-out closes on selection; disabled for child profiles; collapsed icon-only with toggle.
- Child view: blue/sky theme, no purple; amber star-balance pill; chromeless; parents in child view have actions disabled except dashboard.

## Decisions, constraints & rationale

- Build staged: steps 1–3 done, awaiting user screen check before step 4 (Grocery list, "Needs your OK", "Coming up" panels). No new database tables yet (user instruction).
- Free-as-focused-command-center rationale: better free experience than gated pages; household is self-contained so money-only mode hides one door (zero migration); existing gate pages retained as upgrade pitch.
- Command Center meal plan reuses the Calendar page's meal planner panel and its existing meal-planning DB connection — one source of truth, no duplication, no schema changes.
- Family map: web uses React Flow; mobile reimplements natively. Positions in `family_web_node_positions`, edge sides in `family_web_edge_sides` (web owns edge-side editing; mobile read-only). Save only dragged card, grid-rounded, debounced ~1s, last-write-wins. Pending invitations (temp IDs) never saved.
- Banking internals: `src/components/banking/` (22 interdependent files); `src/api/` layer (`transactionService.js` — sole path for posting transactions/journal edits; plus chartOfAccounts, transferMatching, accountDetection, duplicateDetection, csvMappingConfigs, transactionRules, transactionSplits); `useAllAccounts.jsx`, accountCascade/accountTypeLabels/accountWizardConfig, `useHouseholdPeople.js`. Banking queries filter by `activeProfile.id`; mobile profile system must exist first. Plaid linking needs native SDK on mobile. Sync group names include profile id. Handoff via ZIP.
- Child view handoff: dual-ID system per child (profile data vs tasks/rewards/stars); wrong ID yields empty screens. PIN doubles as child's account password; mobile must replicate sign-in mechanic exactly (credentials in secure storage; mobile uses its own keys for same DB). Star economy must call the same DB actions. Tier system (Basic/Goals/Money) stored/displayed, not enforced.
- Known security debt (both apps): child PIN stored in two forms including unhashed copy; PIN check has no rate limiting — flagged for hardening.
- Shared Supabase client (`supabaseClient.js`, `firstsavvyClient.js`) + `.entities` helper; RLS protects shared DB.
- Sidebar restyle was visual-only; no behavior/links/collapse changes; build passes.

## Open questions & assumptions

- Command Center meals: planable for past days (navigated weeks) or only today forward? Editing existing dinners from Command Center, or adding only? (Awaiting user answers.)
- Whether the rest of the free family screens should also switch from dark-green accents to navy — pending user review.
- Sidebar widths intentionally differ — confirm whether user wants pixel-identical widths later.
- Whether to remove Manage Profiles/theme/admin from the avatar menu once other pages stop relying on them.
- Whether "with household vs financials only" is a signup question or default Family button with a Settings toggle; whether free users see any financial mention beyond the upgrade card.
- Pricing/plans: re-enabling household for money-only customers — free self-serve or plan-tied? (Hidden-door toggle supersedes partially; plan-tie undecided.)
- Mobile acceptance pending on per-person positions, businesses in first pass, banking file list, child-view guide.
- Assumed mobile uses the same Supabase DB as web (implied; unconfirmed). Whether mobile wants identical visual styling or only layout parity is unspecified.
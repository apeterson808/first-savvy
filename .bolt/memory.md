# Project memory

## Product intent & audience

- Web app includes a "Profiles" page: a family map canvas of draggable cards (couple at center, other adults + pending invitations left, businesses above, separated co-parent to the right of the couple when one exists, children below, a "+" add card) connected by auto-routed lines labeled with business ownership percentages.
- A separate mobile app mirrors this canvas; goal is full cross-app layout parity via a shared database (layouts made in either app appear in the other).
- Shared docs folder (`docs/`, e.g. `docs/mobile-canvas-guide.md`) used for cross-project handoff. A mobile plan was reviewed against web code and live DB; plan verified as accurate.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Layout recipe (web and mobile must match exactly): couple card 248 wide, person cards 112 wide, business cards 160 wide, 32px side gaps, 100px between rows, snap grid 20px.
- Cards free-draggable with auto-routed connection lines; lines pick attachment sides from relative card positions with rounded corners (`autoRoute.js` on web).
- Mobile drag gesture: press-and-hold to drag so one-finger scrolling still works.
- Deterministic default layout per card type; fallback to defaults on load failure or offline — never a blank/error state.

## Decisions, constraints & rationale

- Web canvas uses React Flow (web-only); mobile reimplements concepts natively using framework-agnostic logic (layout math, edge-side routing).
- Node positions persisted in `family_web_node_positions`; edge attachment sides in `family_web_edge_sides`. Both tables confirmed to exist in the live database with matching columns, unique keys, and RLS scoped to household members (owners/co-owners). Table names, card-naming scheme, and save rules identical on both apps for bidirectional sync.
- Positions are saved **per person, not per household** — each family member has their own saved/default layout; mobile must save against the currently active profile. Last-write-wins applies per person per card (user confirmed this is expected).
- Persistence granularity: save only the single dragged card's position, rounded to the grid, debounced ~1s after drop.
- Pending invitations use temporary IDs; their positions must never be saved.
- Mobile businesses are read-only for now (web also treats businesses as "coming soon"); tap behavior wired to Add Profile/business detail later. Recommendation given (accepted pending confirmation): include business cards in the first mobile parity pass.
- Mobile reads `family_web_edge_sides` but does not edit edge sides — web owns that editing flow.

## Open questions & assumptions

- Mobile team's acceptance of the per-person positions correction and the "include businesses now" recommendation not yet explicitly confirmed.
- Assumed mobile app uses the same Supabase/DB backend as web (strongly implied by the shared-database sync plan; awaiting explicit confirmation).
- Whether the mobile team wants identical visual styling (colors/typography) or just layout parity is not yet specified.
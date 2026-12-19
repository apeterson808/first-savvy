# Project memory

## Product intent & audience

- Web app includes a "Profiles" page: a family map canvas of draggable cards (couple at center, other adults + pending invitations left, businesses above, separated co-parent to the right of the couple when one exists, children below, a "+" add card) connected by auto-routed lines labeled with business ownership percentages.
- A separate mobile app mirrors this canvas; the goal is full cross-app layout parity via a shared database (layouts made in either app appear in the other).
- Shared docs folder (`docs/`, e.g. `docs/mobile-canvas-guide.md`) is used for cross-project handoff.

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Web layout recipe (mobile must match exactly): couple card 248 wide, person cards 112 wide, business cards 160 wide, 32px side gaps, 100px between rows, snap grid 20px.
- Cards are free-draggable with auto-routed connection lines; lines pick attachment sides from relative card positions with rounded corners (`autoRoute.js` logic on web).
- Mobile drag gesture: press-and-hold to drag so one-finger scrolling still works; drags and scroll never conflict.
- Deterministic default layout per card type; fallback to defaults on load failure or offline — never a blank/error state.

## Decisions, constraints & rationale

- Web canvas uses React Flow (web-only); mobile reimplements concepts natively using framework-agnostic logic (layout math, edge-side routing).
- Node positions persisted in `family_web_node_positions`; edge attachment sides in `family_web_edge_sides`. Same table names, card-naming scheme, and save rules on both apps for bidirectional sync.
- Persistence granularity: save only the single dragged card's position, rounded to the grid, debounced ~1s after drop.
- Pending invitations use temporary IDs; their positions must never be saved.
- Mobile businesses are read-only for now (web also treats businesses as "coming soon"); tap behavior to be wired to Add Profile/business detail later.
- Mobile will read `family_web_edge_sides` for drawing but not edit edge sides — web owns that editing flow.

## Open questions & assumptions

- Should business cards be included in the first mobile parity pass, or deferred with other business features? (Unanswered.)
- Last-write-wins when both apps save positions for the same household — awaiting user confirmation that this is expected.
- Assumed mobile app uses the same Supabase/DB backend as web (unconfirmed but strongly implied by the shared-database sync plan).
- Whether the mobile team wants identical visual styling (colors/typography) or just layout parity is not yet specified.
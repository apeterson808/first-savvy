# Project memory

## Product intent & audience

- Web app includes a "Profiles" page: a family map canvas of draggable cards (couple at center, other adults + pending invitations left, businesses above, children below, a "+" add card) connected by lines.
- A separate mobile app for the same product is being built; shared docs folder (`docs/`) is used for cross-project handoff (e.g., `docs/mobile-canvas-guide.md`).

## Brand personality & voice

- No explicit brand info inferred yet.

## Visual design & UX direction

- Canvas UX: free-draggable cards with auto-routed connection lines between them.
- Layout is deterministic: default positions defined per card type; card sizes and spacing constants exist so web and mobile can render identically.
- Drag interactions are snappy/responsive: debounced persistence (~1s after drag end), positions snapped to a 20px grid.

## Decisions, constraints & rationale

- Canvas built with React Flow — web-only; mobile must reimplement the concepts natively, so framework-agnostic logic (layout math, edge-side routing in `autoRoute.js`) was documented for reuse.
- Node positions persisted in `family_web_node_positions`; edge attachment sides in `family_web_edge_sides`. Mobile should reuse the same table names, card-naming scheme, and save rules so layouts sync bidirectionally.
- Persistence granularity: save only the single dragged card's position, rounded to the grid.
- On failure to load saved positions, fall back to the default layout rather than a blank/error state.
- Pending invitations use temporary IDs; these must not be saved as real node positions.

## Open questions & assumptions

- Assumed mobile app uses the same Supabase/DB backend as web (unconfirmed).
- Whether the mobile team wants identical visual styling (colors/typography) or just layout parity is not yet specified.
# Family Web Canvas — Implementation Guide for the Mobile App

This explains how the web app's Profiles canvas (`src/components/profiles/FamilyWebCanvas.jsx`) works
so the mobile app can reproduce it with React Native (no React Flow — it is web-only).
Mobile repo: `firstsavvy-mobile` (Expo Router). Shared DB: Supabase.

---

## 1. What the canvas shows

A draggable node graph of the household:

- **Couple node** — you + spouse/partner rendered as ONE node (or just you if no spouse)
- **Person nodes** — other adult household members, a separated co-parent, pending invitations
- **Child nodes** — one row below the couple
- **Business nodes** — one row above, connected with ownership-% labels
- **Add node** — a dashed "+" node to the right of the couple

Connections (edges) are drawn between the couple/person node and everyone related to it.
Users can DRAG any node; positions persist to Supabase and reload next time.

## 2. Node sizes and layout constants

The web app positions everything with these constants (absolute canvas coordinates, top-left origin,
y grows DOWNWARD, x grows RIGHTWARD). Reuse the same numbers on mobile so saved positions line up:

```
PERSON node:    112 wide x 110 high
COUPLE node:    248 wide x 110 high
BUSINESS node:  160 wide x 110 high
ADD node:        80 wide x  68 high
H_GAP  = 32    (horizontal gap between nodes in a row)
V_GAP  = 100   (vertical gap between rows)
ADD_NODE_GAP = 40
SNAP_GRID = 20 (positions snap to a 20px grid before saving)
```

## 3. Data inputs (what the page fetches)

The Profiles page gathers these and hands them to the canvas. On mobile, fetch the same tables:

| Input | Source | Notes |
|---|---|---|
| `selfProfile` | current active profile | anchor of the whole graph |
| `householdMembers` | household profiles | includes spouse + other adults |
| `childProfiles` | child profiles of the household | |
| `businessProfiles` | businesses owned by the household | `canManage` flag per business |
| `ownerships` | business ownership rows | `owner_type: 'profile'`, `ownership_percentage` |
| `effectiveMap` | map of business id -> effective ownership % | fallback when no direct profile ownership |
| `separatedCoParent` | optional profile | rendered as its own node right of the couple |
| `sharedChildren` | children from separated co-parent | merged with childProfiles, de-duped by id |
| `pendingInvitations` | household invitations | rendered as ghost person nodes |
| `householdName` | household settings | overrides "Name & Name" on the couple node |
| `activeProfileId` | profile context | which node is "current" (green border on web) |

## 4. Seed layout algorithm (the initial positions)

Function: `computeSeedLayout`. Runs purely in memory, then saved positions override it.

1. **Find spouse**: first member whose `family_role` is in `['spouse_partner','spouse','partner']`.
   Fallback: if there is exactly one adult member who isn't a child, treat them as spouse.
2. **Anchor node at (0,0)**:
   - Spouse exists → one `couple` node, id `` `couple-${selfProfile.id}-${spouse.id}` ``
     (`spouseIsPending = !!spouse.invitation_id && spouse.connection_status !== 'connected'`)
   - No spouse → single `person` node, id `` `person-${selfProfile.id}` ``
3. **Separated co-parent** (if any): person node at x = 248 + 32*2 = **312**, y = 0.
4. **Other adults** (household members minus child, minus the spouse, minus members whose
   `linked_user_id` matches the spouse's or a child's): placed in a row to the LEFT of the anchor,
   x = `-(112 + 32) * (index + 1)`, y = 0. Edge from anchor to each.
5. **Pending invitations**: same leftward row, continuing after other adults.
   They become ghost person nodes with `isPendingInvitation: true`; tap = accept invite.
6. **Add node**: to the RIGHT of the anchor (or of the separated co-parent if present):
   x = `anchorX + anchorWidth + 40`, y = `(110 - 68) / 2 = 21`. Dashed edge.
7. **Children row** (childProfiles + sharedChildren, de-duped): y = 110 + 100 = **210**,
   centered under the anchor (or under the midpoint of anchor + separated co-parent):
   `childStartX = centerMidX - (n*112 + (n-1)*32) / 2`, each next child `+ 112 + 32`.
8. **Business row**: y = -(110 + 100) = **-210**, left to right at `i * (160 + 32)`.
   Edge labeled with household ownership % (sum of profile-type ownerships; falls back to effectiveMap).

Edge ids (IMPORTANT — these are the persistence keys):
- relationship: `rel-${sourceProfileId}-${targetProfileId}`
- add node: `rel-${selfProfileId}-add`
- parent-child: `parent-child-${anchorNodeId}-${childNodeId}`
- ownership: `owns-${selfProfileId}-${bizId}`

## 5. Persistence (Supabase) — reuse these exact tables from mobile

Two tables, keyed per profile so each family member has their own arrangement:

**`family_web_node_positions`** — one row per dragged node
```
profile_id, node_id, node_type, entity_id, pos_x, pos_y, updated_at
unique (profile_id, node_id)   <- upsert conflict target
```

**`family_web_edge_sides`** — one row per manually-routed connection
```
profile_id, edge_id, source_node_id, target_node_id, source_side, target_side, updated_at
unique (profile_id, edge_id)
```

API helpers to mirror (see `src/api/familyWebPositions.js`):
- `loadNodePositions(profileId)` — select * where profile_id
- `saveNodePosition(...)` — upsert with `onConflict: 'profile_id,node_id'`
- `loadEdgeSides(profileId)` / `saveEdgeSides(...)` — same pattern for `profile_id,edge_id`

**Load flow** (do it in this order on mobile):
1. Compute the seed layout from fetched data.
2. Fetch saved positions; for each seed node with a saved row, REPLACE its position with the saved one.
3. If loading fails, fall back to seed positions (never block the screen).
4. Show a spinner until this merge finishes, then render.

**Save flow**: when the user drags a node, DEBOUNCE ~800ms, snap to the 20px grid, then upsert.
Only the dragged node is saved, not the whole graph. Save failures are silently ignored (best effort).

## 6. Connection routing (how lines pick their sides)

Each connection enters/exits a node on a side: top / bottom / left / right.

AUTO-ROUTING (autoRoute.js): compare node CENTERS.
- If |dy| > |dx| → vertical: source exits `bottom` if target is below, else `top`
- Else → horizontal: source exits `right` if target is to the right, else `left`
- Saved override from `family_web_edge_sides` always wins over the auto choice.

On mobile: draw edges as an SVG layer UNDER the nodes. Smooth-step style = right-angle
path with rounded corners (web uses ~16px radius), gray (#94a3b8, 2px). The add-node line is
dashed light gray. Lines must be recomputed whenever a node moves.

Node ids: `person-<profileId>`, `couple-<a>-<b>`, `child-<childId>`, `biz-<bizId>`, `add-<selfProfileId>`, `pending-<invitationId>`.

## 7. Rebuilding it in React Native — suggested approach

There is no React Flow for RN, so build a simple equivalent:

- **Container**: a full-screen `View` with `panResponder`/`Gesture.Pan()` for two things:
  one-finger drag = pan the canvas; drag ON a node (long-press or drag-handle) = move that node.
  Keep a `translateX/translateY` canvas offset plus pinch-to-zoom if desired (web allows 0.2x–2x).
- **Nodes**: absolutely positioned `View`s (or `Pressable`s) at `position.x/position.y`,
  width/height from the constants above. Same visual design as web cards: avatar circle,
  name, role pill, pending-task / link icon badges. (Couple and "Active" text badges were removed
  by request — active profile is shown with an emerald border only.)
- **Edges**: a single `Svg` layer beneath the nodes; draw one smooth-step `Path` per edge using
  `getHandlePosition` math from autoRoute.js (it is framework-agnostic — you can copy it as-is).
- **Persistence**: reuse sections 5 and 6 verbatim — same tables, same ids, same debounce/grid rules,
  so positions saved on web show up on mobile and vice versa.
- **Taps**: person node -> profile detail; pending invitation node -> accept flow;
  business node -> business detail; add node -> add-profile sheet.

## 8. Gotchas

- `householdName` must be passed into the layout function AND included in every dependency list —
  a missing pass-through crashed the web page (ReferenceError) and showed a blank screen.
- Nodes without a saved position use seed layout; never render before the merge, or saved
  arrangements will appear to "jump".
- Upserts must round coordinates (`Math.round`) — the web saves integers only.
- Pending invitations create PSEUDO person ids (`pending-<invitationId>`), not real profile ids;
  don't save node positions keyed on real profile ids for them.
- Ownership % label = sum over `owner_type === 'profile'` rows for that household profile;
  only show the edge when that sum > 0.

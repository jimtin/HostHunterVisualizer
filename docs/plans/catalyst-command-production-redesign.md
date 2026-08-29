# Catalyst Command Production Redesign Plan

Status: **CONFIRMED**
Readiness: **READY FOR IMPLEMENTATION**
Date: 2026-08-29
Scope: HostHunter Visualizer repository only

> Historical scope note: this redesign plan intentionally excluded process
> investigation when it was confirmed. The later unified forensic-event
> specification authorizes the current Processes tab without changing the
> approved Catalyst Command visual direction.

## 1. Summary

### Goal

Replace the current Phase 1 React presentation with the approved Catalyst
Command visual direction while preserving every implemented HostHunter
Visualizer behavior, API contract, data-truth rule, accessibility fallback, and
local Docker boundary.

The coded prototype at `/mockups/catalyst-command/` is the visual and interaction
starting point. Production is not a screenshot recreation: its hierarchy,
palette, circular-node language, responsive model, and interaction behavior are
translated into reusable React components backed by the real investigation API.

### Non-goals

- No HostHunter repository changes.
- No API, PostgreSQL, migration, producer, mission-lifecycle, or CIM schema
  changes.
- No process trees, timelines, ECharts, EVTX parsing, endpoint control, remote
  access, saved history, or browser-initiated collection.
- No inferred domain or workgroup membership.
- No Concept 2 cyan/violet visual language.
- No runtime CDN, external font fetch, analytics, or third-party telemetry.

### In-scope paths

- `apps/web/src/**`
- `apps/web/public/mockups/catalyst-command/**` during migration only
- `tests/e2e/tests/**` and the existing E2E workflow inventory
- UI-related acceptance, testing, specification, and plan documents

### Primary user

One locally authenticated HostHunter operator. The HostHunter producer remains
an API principal and has no browser role.

## 2. Confirmed Decisions

- The product lockup is **HostHunter by Catalyst Group Solutions**.
- The approved Concept 1 coded prototype is the production design baseline.
- Host nodes are circles, not rectangles.
- Catalyst near-black surfaces and lime are the dominant visual language.
- Amber, red, and neutral grey communicate non-healthy states; status is never
  conveyed by colour alone.
- Desktop uses a three-pane command centre: roster, topology, inspector.
- Tablet and mobile keep topology primary and expose roster/details through
  accessible transient surfaces.
- Overview and Evidence divide concise operational facts from the full collected
  CIM record without hiding either.
- Cytoscape.js remains the only Phase 1 graph renderer.
- The topology behaves like an infinite canvas: operators can freely pan and
  continuously zoom while reliable Fit all and Center selected controls prevent
  them from becoming lost.
- React application state remains authoritative for selection and filters;
  Cytoscape state remains a renderer detail.
- The semantic roster remains a complete graph-independent path.
- Explicitly reported membership is the only source for groups and lines.
- The production interface continues to use real API data and bounded SSE
  revision notifications.

## 3. Current State

The existing application already provides the hard functional foundation:

- React 19.2.8 and TypeScript with lazy-loaded Cytoscape.js 3.34.2.
- Authenticated investigation reads and bounded SSE-triggered refetch.
- Shared host filtering and synchronized graph/list/detail selection.
- Truthful complete, partial, unavailable, failed, stale, and unknown states.
- Graph-independent accessibility proxies and a semantic host list.
- Containerized unit, PostgreSQL integration, Playwright, accessibility, build,
  audit, and scan lanes.

Reusable production components are `App`, `Login`, `Filters`, `HostList`,
`HostGraph`, and `HostDetails`. Their responsibilities are sound; their visual
composition and responsive presentation are what change.

The coded prototype has already proved the proposed hierarchy at seven required
viewports. It remains synthetic and isolated until the production app reaches
behavioral and visual parity.

## 4. Source-of-Truth Order

When implementation details conflict, use this order:

1. System specification and CIM truth rules.
2. Existing API/shared-contract types and real response behavior.
3. This confirmed production redesign plan.
4. Coded prototype behavior and structure.
5. Approved prototype screenshots.

The prototype may be adjusted where real data, accessibility, long content, or
runtime failure states demand it. Those adjustments must preserve the approved
visual language and may not silently reintroduce the previous design.

## 5. Target Architecture

### 5.1 Application state

Keep the existing data flow:

```text
operator session
  -> active investigation snapshot
  -> shared filters and selected endpoint ID
  -> roster + Cytoscape topology + endpoint inspector
  -> selected endpoint detail read

SSE revision notification
  -> bounded investigation refetch
  -> preserve valid filters, selection, pan, and zoom
```

Add only presentation state that cannot live in CSS:

- filter popover open/closed;
- mobile roster drawer open/closed;
- mobile inspector sheet open/closed;
- selected inspector tab;
- topology pan/zoom, fit, and centre commands through a renderer-neutral viewport
  controller.

Transient panels do not change API or investigation state. On desktop they are
ordinary panes; on smaller viewports they manage focus, Escape dismissal,
backdrop dismissal, and focus return.

### 5.2 Component mapping

| Current surface | Production target | Responsibility |
| --- | --- | --- |
| `App` | `CommandConsole` composition | Auth/data lifecycle, shared selection, UI state, error boundaries |
| `Login` | Catalyst-branded operator access | Existing password/session behavior with the new lockup and tokens |
| Header/run summary | `CommandHeader` | Brand, mission identity, connection state, search, filters, sign-out |
| `Filters` | `CommandSearch` + `FilterPopover` | Search, explicit facets, active count, clear/view-all |
| `HostList` | `HostRoster` | Semantic selection, status, OS, membership, collection time |
| `HostGraph` | `HostTopology` | Circular Cytoscape nodes, membership groups, selection, infinite-canvas navigation |
| `HostDetails` | `EndpointInspector` | Overview/Evidence tabs, loading/error/empty states, full CIM evidence |
| New | `MobileCommandBar` | Open roster/details while keeping topology primary |
| New | shared transient-panel behavior | Dialog semantics, focus entry/return, Escape and backdrop dismissal |

Component names are implementation guidance, not a requirement to create one
file per row. Existing tested seams should be retained unless extraction makes
changed logic more testable.

### 5.3 Design tokens

Move the prototype values into a small production token layer:

| Role | Token | Baseline value |
| --- | --- | --- |
| Canvas | `--canvas` | `#050510` |
| Raised canvas | `--canvas-raised` | `#0a0a1a` |
| Surface | `--surface` | `#0d0d20` |
| Primary accent | `--lime` | `#bfff00` |
| Bright focus | `--lime-bright` | `#d4ff33` |
| Primary text | `--white` | `#ffffff` |
| Secondary text | `--secondary` | `#a0aec0` |
| Warning/partial | `--warning` | `#fbbf24` |
| Failed/critical | `--critical` | `#ff5c5c` |
| Unavailable | `--offline` | `#98a1ad` |

Use locally available system fonts in the prototype's order. A branded web font
is not added unless a licensed local asset is provided; the runtime must never
fetch fonts externally.

### 5.4 Topology renderer

Keep Cytoscape lazy-loaded behind the existing error boundary and semantic
fallback. Change the adapter rather than replacing the library:

- host nodes use equal width/height and `ellipse` shape;
- selected nodes use a clear double-ring/outline and text state, not glow alone;
- circles contain only a non-text OS/status glyph; hostnames and identifiers are
  rendered in protected label space outside the circle;
- complete/current is lime; partial is amber; failed is red; unavailable is
  neutral grey; stale uses an explicit label/marker with restrained amber;
- OS identity is represented through concise text/icon treatment derived only
  from reported OS data;
- membership grouping uses explicit domain, workgroup, none, or Unknown keys;
- edges/boundaries are labelled as reported membership and never imply network
  communication, trust, or inferred directory topology;
- the first non-empty population fits within the useful canvas;
- progressive updates preserve valid selection, filters, pan, and zoom;
- `Reset view` is the only routine action that deliberately refits the graph;
- filtering an empty graph and later repopulating it cannot preserve an invalid
  empty-graph pan/zoom transform;
- one accessibility proxy remains available per visible host and activates the
  same selection path as tapping the Canvas node.

#### Collision-safe label policy

Visible topology text must never be obscured by a host circle, another label,
an edge, a membership boundary, a toolbar, a legend, or a viewport edge.

- Search, toolbar, zoom percentage, selection summary, legend, and the
  `reported membership only` explanation live in fixed panel bands outside the
  drawable Cytoscape viewport. Graph content can never move behind them.
- Host circles contain no hostname or other evidence text. A visible host label
  sits beneath the circle in an opaque near-black rounded label plate with
  sufficient padding, contrast, and a restrained outline.
- The force/layout calculation includes rendered label dimensions and minimum
  label padding. It uses `nodeDimensionsIncludeLabels: true` and spacing values
  sized for the longest allowed compact label.
- Membership group labels have a reserved header area and compound/group padding;
  hosts cannot be laid out beneath the group title.
- Edges render beneath nodes and labels. Per-edge text is removed from the
  Canvas; the external legend explains that all lines mean reported membership.
- Primary hostname labels are capped to a deliberate width and use an ellipsis,
  never uncontrolled clipping. The full value is always present in the roster,
  endpoint inspector, accessible name, and fixed selected-host summary.
- Semantic zoom prevents distant views from becoming a wall of text:
  - below 35%, per-node labels are intentionally hidden;
  - from 35% through 64%, only the compact hostname label is shown;
  - at 65% and above, the hostname plus one compact reported OS line may be
    shown when collision checks pass;
  - the selected host's full identity remains visible in the fixed selection
    summary at every zoom level.
- Focus/selection raises only the node ring and its protected label plate; it
  does not create a floating tooltip over another node. Detailed information
  remains in the inspector.
- After every layout, filter, resize, semantic-zoom threshold, and progressive
  update, a collision audit compares rendered label boxes with node bodies,
  other visible labels, group headers, and viewport bounds.
- If the layout cannot provide collision-free label space, it fails closed for
  legibility: optional OS text is removed first, then affected node labels are
  hidden and their identities remain available in the fixed selection summary,
  roster, and inspector. It must never render overlapping text as a fallback.

Cytoscape's already-pinned API exposes wrapped/ellipsized text,
`text-max-width`, label backgrounds and padding, label-aware layout dimensions,
and rendered bounding boxes that include labels. The
[official Cytoscape.js label and bounding-box documentation](https://js.cytoscape.org/)
was checked on 2026-08-29. The collision audit therefore remains inside the
existing renderer rather than adding an HTML-label overlay library.

#### Infinite-canvas viewport behavior

The graph data remains a bounded active mission. “Infinite canvas” describes how
the operator navigates that graph, not unbounded evidence storage or an infinite
number of nodes.

- Dragging empty Canvas space pans freely in any direction.
- Mouse wheel and trackpad scroll gestures zoom continuously around the pointer.
- Pinch gestures zoom around the gesture midpoint; one-finger dragging empty
  Canvas space pans on touch devices.
- Node dragging is disabled in Phase 1 so an attempt to pan from a node cannot
  silently rewrite the stable layout. Tapping/clicking a node still selects it.
- Programmatic zoom is bounded from 20% to 400%. Wheel and pinch are continuous;
  toolbar buttons change zoom in predictable 10% steps.
- Zoom in/out buttons anchor on the selected node when one is selected and
  visible, otherwise on the Canvas centre.
- The toolbar displays the current zoom percentage and provides Zoom in, Zoom
  out, Fit all, and Center selected. Center selected is disabled when nothing is
  selected.
- Keyboard operators can focus the topology toolbar and use `+`/`-` to zoom,
  `0` to Fit all, and `C` to Center selected. Shortcuts are scoped to the
  topology and ignored while typing in search or another form control.
- Fit all pans and zooms to the currently visible filtered elements with
  intentional padding. It is the guaranteed recovery action after panning away
  from the graph.
- Center selected pans to the selected host without changing zoom unless the
  host is outside the visible extent, in which case it returns it to a usable
  centred position within the existing zoom bounds.
- The subtle Canvas grid follows pan and zoom so movement has spatial context;
  it remains restrained, contains no evidence meaning, and respects reduced
  motion.
- Progressive observations and SSE refetch preserve the current viewport.
  Filtering preserves it while visible elements remain in view; Fit all remains
  one action away.
- A different mission ID clears the old viewport. The first host in the new
  mission triggers one bounded Fit all; later arrivals never force a refit.
- Sign-out and session expiry discard the in-memory viewport. Reloading the page
  recomputes a safe Fit all; viewport position is not persisted to PostgreSQL or
  browser storage in this phase.
- Roster, inspector, search, and mobile panel scrolling never manipulate the
  topology viewport. Gestures are captured only inside the Canvas region.

Create a small `TopologyViewportController` interface around Cytoscape pan/zoom
operations. It owns bounds, step sizing, anchoring, Fit all, Center selected,
new-mission reset, and viewport-change notifications. It does not own host
selection, filtering, or evidence. Phase 2 process ancestry must be able to
reuse this controller without importing host-specific state.

Cytoscape implements these capabilities directly in the already-pinned renderer:
`userPanningEnabled` supports background-drag panning;
`userZoomingEnabled` supports wheel and pinch zoom; and `minZoom`, `maxZoom`,
`zoom`, `fit`, `center`, and `viewport` expose the required programmatic control.
The [official Cytoscape.js viewport documentation](https://js.cytoscape.org/)
was checked on 2026-08-29. No second Canvas library or new dependency is needed.

### 5.5 Endpoint inspector

The inspector keeps all existing detail information and reorganizes it:

- **Overview**: hostname, FQDN, stable endpoint ID, OS edition/version/build,
  architecture, membership, directory role, collection status/time, hardware,
  boot, network, and time-zone summary.
- **Evidence**: source methods, target/transport, agent, audit identifiers,
  immutable event identifiers, field-result status, absence reasons, and any
  remaining CIM values.

Unknown and absent are different states. Unknown membership displays exactly
`Unknown`; an absent field uses its reported field-result reason or `Not
reported`. Failed/unavailable observations retain the last usable collected
facts while showing the truthful latest status and time.

### 5.6 Responsive layout

The document itself remains bounded to `100dvh`; panes own intentional scroll.

- At `1280x720`, `1440x900`, and `1920x1080`, all three panes remain visible.
- At `1024x768`, `768x1024`, `430x932`, and `360x740`, topology remains the
  primary canvas. Hosts opens the roster drawer; Details opens the endpoint
  sheet.
- Selecting a node on a compact viewport opens the details sheet only when that
  behavior does not obscure a required selection confirmation.
- Closing a drawer/sheet restores focus to its trigger or the selected node.
- Long hostnames, FQDNs, endpoint IDs, interface values, and evidence text wrap
  or truncate deliberately without creating document overflow.
- Touch targets remain at least 44 CSS pixels where the current application
  already enforces that minimum.

## 6. User Flows

### 6.1 Sign in and reach the mission

1. Operator opens the loopback application.
2. Catalyst-branded access screen accepts the existing operator password.
3. Successful authentication opens the command console directly.
4. The header shows the active mission and live/reconnecting/offline state.

No extra welcome or confirmation screen is introduced.

### 6.2 Find and inspect a host

1. Operator searches or opens Filters from the header.
2. Roster and topology update from one shared filtered host set.
3. Selecting a roster item, Canvas node, or accessibility proxy updates one
   shared selected endpoint ID.
4. Desktop shows the endpoint in the inspector immediately; compact layouts
   expose it in the details sheet.
5. Overview and Evidence switch locally without another API request.

### 6.3 Navigate the topology

1. Operator drags empty Canvas space to pan or uses wheel/pinch to zoom around
   the point of interest.
2. The visible percentage and enabled toolbar controls reflect the current
   viewport.
3. Operator can use Center selected to recover the active host or Fit all to
   recover the complete filtered topology in one action.
4. Progressive updates preserve the operator's viewport; a new mission starts
   from one safe fitted view.

### 6.4 Recover from a failure

- Investigation read failure shows a persistent bounded alert and Retry.
- Detail failure stays inside the inspector with Try again.
- Cytoscape failure removes only the Canvas renderer; roster and inspector
  remain usable.
- SSE interruption shows Reconnecting and performs the existing bounded refetch.
- Expired operator session clears protected state and returns to sign-in.

## 7. Required UI States

Every state uses the same Catalyst shell where authentication permits:

- boot/session check;
- sign-in, invalid password, submitting, and expired session;
- investigation loading;
- no active mission;
- active mission waiting for first host;
- populated mission;
- filter/search with results;
- no hosts match plus View all hosts;
- host-detail unselected, loading, loaded, failed, and retrying;
- complete, partial, stale, unavailable, failed, and Unknown host states;
- graph loading, graph failure, and semantic fallback;
- SSE connected, reconnecting, and offline;
- desktop panes, roster drawer, and details bottom sheet.
- Canvas panned, minimum zoom, maximum zoom, fitted, and selected-host-centred
  states.
- Semantic zoom with hidden, hostname-only, and hostname-plus-OS label states;
  deliberately ellipsized long labels; and collision-safe fallback.

## 8. Data, Persistence, and Security

### Data and schema

This is a presentation-only release:

- no schema migration;
- no new API route or response field;
- no change to session, mission, host projection, or SSE semantics;
- no new persistence of UI state;
- no mutation of HostHunter evidence.

### Security and privacy

- Continue rendering all host-controlled values as inert React text.
- Do not use `dangerouslySetInnerHTML` for evidence values.
- Preserve same-origin reads, HTTP-only session cookies, no-store responses,
  CSP/security headers, and loopback-only publication.
- Do not place real host data in screenshots or fixtures.
- Keep runtime assets local and compatible with an egress-disabled container.
- Remove the synthetic prototype from the production image only after parity is
  accepted; retain its specification and approved screenshots as design
  evidence.

## 9. Failure Modes and Recovery

| Failure | User behavior | System behavior | Required proof |
| --- | --- | --- | --- |
| Cytoscape import/render fails | Continue through roster and inspector | Catch renderer failure only | Unit boundary + fallback E2E |
| First hosts arrive after empty run | Nodes appear fitted and selectable | Fit once after first non-empty render | Graph unit + progressive E2E |
| SSE disconnects | See Reconnecting, keep usable data | Bounded refetch and reconnect | Existing resilience integration/E2E |
| Selected host disappears | Inspector returns to unselected state | Clear invalid selection only | App unit + progressive E2E |
| Search/filter yields zero | See `No hosts match` and View all | Preserve active mission; clear only on request | Filter unit + E2E |
| Detail read fails | See inline error and Try again | Retry same selected endpoint | Component unit + E2E |
| Session expires | Sign in again | Clear protected client state | Existing auth integration/E2E |
| Long/untrusted host metadata | Read or deliberately truncate safely | Render inert bounded strings | Unit + long-content E2E |
| Mobile drawer/sheet closes | Return to prior work and focus | Restore focus; no stale modal state | Component unit + mobile E2E |
| Operator pans until graph is off-screen | Use Fit all once | Refit visible filtered elements within bounds | Viewport unit + Canvas E2E |
| Zoom command exceeds a bound | Control remains stable at min/max | Clamp to 20%/400% and disable the relevant button | Viewport unit + toolbar E2E |
| New mission replaces the active mission | Start from a useful fitted view | Discard prior mission viewport and fit first host population once | App/viewport unit + progressive E2E |
| Progressive host arrives while operator is investigating | Keep current viewpoint | Preserve pan/zoom and selection; do not auto-fit | Graph unit + SSE E2E |
| Labels would intersect nodes or other labels | Continue through roster/inspector without obscured text | Re-space, remove optional text, or hide the affected Canvas label | Collision unit + rendered-box E2E |
| Label is longer than its protected plate | See deliberate ellipsis and full value outside Canvas | Apply max width; preserve full accessible/roster/inspector value | Formatting unit + hostile-metadata E2E |
| Very low zoom cannot support readable labels | Use selection summary or roster | Apply semantic-zoom label policy instead of shrinking text | Viewport unit + multi-zoom screenshots |

## 10. Implementation Sequence

### Stage 0 - Confirmation and coverage freeze

1. Confirm this Shared Understanding Contract.
2. Run `user-action-coverage-review` and make its matrix the implementation
   action inventory.
3. Run a bounded `codebase-prune-review` over the current UI, legacy styles, and
   temporary prototype so replacement/removal is evidence-led.
4. Convert approved prototype screenshots into stable container-generated visual
   baselines or equivalent deterministic comparison evidence.
5. Add planned redesign rows to acceptance and test ledgers before production
   files change.

### Stage 1 - Design system and access states

1. Introduce Catalyst tokens, base typography, focus, icon, and surface rules.
2. Rebuild boot and login states with the exact product lockup.
3. Add focused component tests before moving to the authenticated shell.

### Stage 2 - Command shell and responsive structure

1. Build the bounded header and three-pane layout.
2. Add header search/filter presentation without changing filter semantics.
3. Add mobile command bar, roster drawer, details sheet, focus return, and
   reduced-motion behavior.
4. Prove this slice at all seven viewports before graph styling begins.

### Stage 3 - Roster and endpoint inspector

1. Translate the roster to the approved dense, calm operational hierarchy.
2. Reorganize full detail content into Overview and Evidence.
3. Preserve every absence reason, provenance value, and audit identifier.
4. Add loading, empty, failure, stale, partial, and Unknown visual states.

### Stage 4 - Cytoscape topology

1. Extract graph element/style/layout construction into testable pure seams.
2. Implement circular nodes, explicit membership groups, status treatments,
   selection rings, and the reusable topology viewport controller.
3. Correct first-population fit and invalid empty-graph transform behavior.
4. Add drag-pan, wheel/pinch zoom, bounded toolbar controls, current percentage,
   Fit all, Center selected, shortcuts, and the spatial grid.
5. Add label-aware spacing, external Canvas bands, semantic zoom, protected
   label plates, and post-layout collision auditing.
6. Preserve progressive-update mental-map state and accessibility proxies.
7. Prove actual Canvas tap selection in addition to proxy selection and Canvas
   viewport gestures.

### Stage 5 - Live production integration

1. Run the production API journey from login through mission, ingest, SSE,
   search/filter, graph/list selection, detail, restart, and reconnect.
2. Reconcile existing Playwright specifications to the new structure without
   weakening their semantic contracts.
3. Add negative proof that Phase 2 and endpoint-control actions remain absent.

### Stage 6 - Prototype retirement and release proof

1. Compare production screenshots with the approved prototype at all seven
   viewports and complete manual visual inspection.
2. After user acceptance, remove the static prototype from the runtime image and
   delete its direct-route Playwright spec.
3. Run a deleted-surface sweep for the prototype route, copy, assets, test IDs,
   and runtime references. Retain the specification and approved evidence.
4. Run `test-readiness-preflight`, focused changed-scope coverage, changed-scope
   threat model, static/security/dependency/image checks, and the canonical local
   container gate.
5. Publication remains subject to the standalone laptop exact-SHA gate.

## 11. Test and Verification Plan

### Unit tests

- Design-state reducers/hooks and transient-panel focus behavior.
- Search/filter preservation and reset behavior.
- Inspector tab state and truth-preserving value presentation.
- Cytoscape elements, circle/equal-dimension styles, status mapping, first fit,
  progressive update, selection, pan, pointer-anchored zoom, 20%-400% bounds,
  step sizing, Fit all, Center selected, new-mission reset, and viewport-event
  cleanup.
- Label policy thresholds, ellipsis, label-aware dimensions, collision rectangle
  calculations, group-header padding, and fail-closed label simplification.
- Renderer failure boundary and graph-independent selection.
- Changed logic targets at least 95% statements, branches, functions, and lines;
  the repository hard gate remains at least 90% in every metric.

### Integration tests

No new API integration is required for a presentation-only change, but all
existing authentication, read, SSE, PostgreSQL, restart, and simulator journeys
must remain green. The browser journey uses those real local APIs and PostgreSQL,
not mocked production responses.

### Browser/E2E actions

- Sign in, invalid sign-in, sign out, and session expiry.
- Open empty and populated missions.
- Observe progressive host arrival without reload.
- Search, open/close filters, apply each explicit facet, clear, and View all.
- Select by roster, Canvas node, and accessibility proxy.
- Switch Overview/Evidence with pointer and keyboard.
- Zoom in, zoom out, and Reset view.
- Drag the empty Canvas to pan; use wheel/touch gestures to zoom around the
  interaction point.
- Zoom with `+`/`-`, Fit all with `0`, and Center selected with `C` while the
  topology is active; prove search typing never triggers these shortcuts.
- Reach minimum and maximum zoom without overshoot; prove control disabled
  states and the reported percentage.
- Pan all content out of view and recover it with Fit all in one action.
- Center the selected host without changing selection or evidence.
- Prove progressive arrivals preserve the viewport and a new mission performs
  exactly one safe initial fit.
- At 20%, 35%, 64%, 65%, 100%, 200%, and 400%, prove the expected semantic-label
  tier and that every visible text bounding box is disjoint from every unrelated
  node body, label box, group header, and Canvas boundary.
- Stress the maximum contract-allowed hostname, FQDN, membership, OS, and
  endpoint-ID lengths; prove deliberate ellipsis plus the complete value in the
  roster, selected-host summary, inspector, and accessible name.
- Open/close roster drawer and details sheet by button, backdrop, and Escape;
  prove focus return.
- Retry investigation and detail failures.
- Continue when graph rendering fails.
- Prove Unknown is not guessed.
- Prove prohibited Phase 2 and endpoint-control actions are absent.

### Frontend design proof

Use actual viewport screenshots, not full-page images that conceal an oversized
document:

- `360x740`
- `430x932`
- `768x1024`
- `1024x768`
- `1280x720`
- `1440x900`
- `1920x1080`

At each size assert no document overflow, bounded page height, visible primary
controls, intentional panel scrolling, and no clipped interactive text. At
representative mobile, short-laptop, and wide-desktop sizes run WCAG A/AA axe
checks and keyboard/focus journeys. Stress long hostnames, FQDNs, endpoint IDs,
network interfaces, membership values, and evidence details. Capture topology
screenshots at the semantic-zoom thresholds and fail the rendered-box diagnostic
when any visible label intersects unrelated graph content.

### Local container evidence

Implementation uses the repository's existing commands and enforcement model:

- focused containerized tests after every slice;
- `pnpm precommit` for the fast commit gate;
- `pnpm prepush` for the declared slim push lanes;
- `pnpm verify:local` only as the authoritative full local proof after
  `test-readiness-preflight`, or by the standalone exact-SHA gate as required by
  repository policy;
- gitleaks, dependency audit, filesystem/image scan, production build/image
  smoke, and changed-scope security threat review before publication.

## 12. Rollout and Rollback

### Rollout

- Build the redesign on a development branch against unchanged API contracts.
- Produce a fresh production image; never reuse a stale Vite build for browser
  evidence.
- Verify migration-from-zero and existing-volume startup even though no schema
  change is planned.
- Promote only one exact candidate SHA after local gate proof.

### Rollback

- Roll back to the previous exact application image/SHA.
- PostgreSQL needs no rollback because this release has no schema or data
  mutation.
- Active mission data and the database volume survive UI rollback.
- Keep the static prototype until the new production view is accepted, so visual
  comparison remains available during review.

## 13. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Attractive mockup loses real evidence fields | Overview/Evidence mapping is checked against current `HostDetails` and CIM fixtures |
| Canvas becomes the only usable surface | Semantic roster and one proxy per visible host remain mandatory |
| New layout recreates the 2,600px document defect | `100dvh`, internal pane scroll, bounded-height E2E assertions, actual viewport screenshots |
| First graph population is clipped or off-screen | Fit first non-empty population; test filter-empty-to-populated transitions |
| Infinite panning makes the operator lose the graph | Persistent Fit all and Center selected controls with keyboard equivalents |
| Canvas gestures conflict with node selection or page controls | Restrict viewport gestures to empty Canvas/background and test pointer/touch boundaries |
| Progressive updates unexpectedly move the Canvas | Renderer-neutral viewport controller preserves state and resets only for a new mission |
| Labels are obscured by circles, lines, controls, or other labels | Keep controls outside Canvas, include labels in layout dimensions, apply semantic zoom, and fail closed by hiding optional Canvas text |
| Progressive updates reset operator context | React owns selection/filters; preserve valid Cytoscape pan/zoom on revision |
| Colour-only status is inaccessible | Pair colour with label, marker, accessible name, and selection ring |
| Host-controlled strings break layout or create XSS | Inert React text, bounds, long-content fixtures, CSP, no raw HTML |
| Prototype remains as duplicate runtime surface | Remove only after parity and acceptance, then run deleted-surface sweep |
| Broad CSS replacement causes hidden regressions | Slice by surface with focused component/browser proof before the full gate |

## 14. Performance and Scale

No new production dependency is planned. Cytoscape remains lazy-loaded and the
existing API remains bounded. The redesign must at minimum preserve the current
25-host progressive journey and add a deterministic 100-host browser/layout
smoke so obvious topology or roster degradation is caught. This is a usability
floor, not a formal production capacity claim; the separate open Phase 1 host
volume benchmark remains the authority for larger scale.

## 15. Parallel Work

Parallel agents are not active for this planning task because current execution
policy prohibits new delegation without explicit user direction. If the user
explicitly authorizes parallel agents during implementation, use disjoint lanes:

- main lane: React/CSS architecture, integration, ledgers, and canonical gate;
- UI test lane: Playwright action matrix, viewports, accessibility, and visual
  comparison without production-file edits;
- review lane: bounded legacy/prototype retirement sweep and documentation
  reconciliation without overlapping React/CSS ownership.

Without that authorization, the same stages run sequentially under the main
lane so file ownership remains unambiguous.

## 16. Definition of Done

- The production application visibly follows the approved Catalyst Command
  design and exact product lockup.
- Real API hosts render as circular Cytoscape nodes with explicit membership
  grouping and truthful status.
- Roster, topology, inspector, search, filters, tabs, map controls, mobile
  panels, and connection states work with the real active mission.
- Topology supports free background-drag panning, pointer/pinch-centred zoom,
  20%-400% bounds, current percentage, Fit all, Center selected, and keyboard
  equivalents without interfering with node selection.
- No visible topology text intersects a host circle, unrelated label, edge,
  membership header, control band, or viewport boundary at any required viewport
  or semantic-zoom threshold; full values remain available outside the Canvas.
- Every prior Phase 1 behavior remains covered and green.
- Every new/changed user action has Playwright evidence.
- Seven viewport screenshots have been generated in the canonical container and
  manually inspected.
- No unintended horizontal overflow, oversized document, focus trap, or WCAG
  A/AA automated violation remains.
- Unit coverage clears repository thresholds with changed-scope margin.
- Local security, dependency, image, build, integration, and exact-SHA gates are
  green.
- The user accepts the production screenshots against the approved prototype.
- The temporary prototype runtime surface is removed only after that acceptance.

## 17. Feature Design Preflight

Status: **CONDITIONAL**

- Existing pattern: retain React state, current API adapter, lazy Cytoscape
  adapter, semantic roster, detail reader, and containerized tests.
- Proposed architecture: presentation-only component/style migration with no
  database, API, or provider change.
- Rejected naive approach: copying prototype HTML/JavaScript into the production
  app would create two state systems, bypass real error/auth flows, and drift
  from shared contracts.
- Verified repository capabilities: React 19.2.8, Cytoscape.js 3.34.2,
  Playwright 1.62.1, and axe 4.13.0 are already pinned and support the existing
  production and proof paths. Cytoscape's official documentation confirms its
  native user pan/zoom gestures and programmatic bounds, zoom anchoring, Fit,
  Center, and viewport APIs. No dependency addition is required.
- Data lifecycle: unchanged; PostgreSQL and immutable observation contracts are
  unaffected.
- Schema rollout: not applicable; there is no schema change.
- Security boundary: unchanged, with an explicit inert-rendering and local-asset
  requirement.
- Remaining condition: explicit confirmation of this Shared Understanding
  Contract before production files change.

## 18. Shared Understanding Contract

### Accepted assumptions

- “Starting point” means the prototype's hierarchy and design language are
  authoritative, while small spacing/content adaptations are allowed for real
  data, accessibility, and runtime states.
- The current API, database, mission, authentication, and SSE behavior are not
  redesigned.
- The prototype stays reviewable during implementation and is removed from the
  runtime only after production visual acceptance.
- The local system-font stack remains unless a licensed Catalyst font asset is
  supplied.
- A deterministic 100-host smoke is sufficient as the redesign's initial scale
  floor; larger capacity remains a separate benchmark decision.
- “Infinite canvas” means free in-memory navigation of the bounded active graph.
  The viewport is not saved across reload, sign-out, session expiry, or mission
  replacement.
- Semantic zoom may deliberately hide Canvas labels when there is not enough
  collision-free room. Hidden or ellipsized Canvas text is always available in
  the fixed selected-host summary, semantic roster, inspector, and accessible
  name; overlapping text is never accepted.
- Fit all and Center selected are the recovery controls. A minimap, saved manual
  node layouts, and named viewport bookmarks are deferred.

### Open questions

None are blocking. Corrections to the accepted assumptions above must be made
before implementation begins.

### Explicitly deferred

- Phase 2 process tree/timeline visual design.
- A formal maximum-host performance target.
- Any licensed custom font asset.
- Minimap, saved Canvas positions, named viewport bookmarks, and manual node
  placement.

### Confirmation

Confirmed by the operator on 2026-08-29. Production implementation is
authorized within this contract.

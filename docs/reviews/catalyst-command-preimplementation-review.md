# Catalyst Command Pre-implementation Review

Status: **COMPLETE**
Date: 2026-08-29

## Summary

- Goal: replace the current production presentation with the confirmed Catalyst
  Command design while preserving Phase 1 behavior.
- Live path: the authenticated React application backed by the existing
  investigation API, PostgreSQL projection, and SSE revision stream.
- Replacement reference: the synthetic coded prototype at
  `/mockups/catalyst-command/`.
- Recommendation: evolve the active React components in tested slices; retain
  the prototype until production visual acceptance, then remove only its runtime
  route and direct-route test.
- Residual unknowns: none. A formal maximum-host benchmark remains outside this
  redesign and does not block the confirmed 100-host usability smoke.

## User-action coverage review

The repository's `docs/testing/e2e-workflow-inventory.md` remains the source of
truth. Existing Phase 1 actions remain verified. Phase 1.1 additions are marked
`missing` there and are implementation tasks:

- filter popover and View all hosts;
- Overview/Evidence tabs;
- pointer/touch pan and zoom;
- toolbar zoom, Fit all, Center selected, percentage, and bounds;
- topology keyboard shortcuts and input-scope protection;
- viewport preservation during progressive updates and reset for a new mission;
- mobile roster drawer and endpoint sheet with dismissal and focus return;
- semantic zoom and collision-free visible labels;
- Catalyst visual/responsive parity at seven viewports.

No new role, mutation, API route, database state, or permission boundary is
introduced. Existing real API/PostgreSQL browser seeding remains the integration
evidence for the redesigned UI.

## Behavior and ownership map

| Behavior | Live entrypoint | Current path | Owner/module | Existing proof | Missing redesign proof |
| --- | --- | --- | --- | --- | --- |
| Authentication | `/` | `Login`, `App` | Web + API session | Unit/integration/E2E-01/02/08 | Catalyst login screenshots |
| Investigation lifecycle | `/` after sign-in | `App`, API adapter | Web + API | E2E-03/08 | Viewport reset/preservation |
| Search and filters | Header/filter band | `Filters`, `filterHosts` | Web | Unit + E2E-05 | Popover/View all behavior |
| Host selection | Roster/Canvas proxy | `HostList`, `HostGraph`, `App` | Web | Unit + E2E-04 | Actual Canvas tap + mobile sheet |
| Host evidence | Inspector | `HostDetails` | Web | Unit + E2E-06/07 | Overview/Evidence tabs |
| Topology rendering | Host map | `HostGraph`, Cytoscape | Web renderer adapter | Unit + E2E-03/04/10 | Infinite canvas + labels |
| Responsive/accessibility | Entire app | `styles.css`, components | Web | E2E-11/12/13 | Drawers/sheet + visual parity |

## Prune classification

| Candidate | Classification | Evidence | Risk | Required proof | Action |
| --- | --- | --- | --- | --- | --- |
| `App.tsx` auth/data/SSE state | active | Production entrypoint and existing E2E | High | Existing auth/progressive/resilience tests | Keep and refactor narrowly |
| `filterHosts.ts` | active | Shared real filter behavior and unit tests | Low | Existing filter unit/E2E | Keep unchanged unless testable extension is required |
| `Login.tsx` | active | Only operator entrypoint | High | Auth unit/integration/E2E | Restyle; preserve behavior |
| `Filters.tsx` | active | Current search/facets | Medium | Existing + new popover actions | Evolve in place |
| `HostList.tsx` | active | Semantic graph-independent path | High | Selection/accessibility/E2E | Evolve; never remove |
| `HostGraph.tsx` | active | Current Cytoscape adapter | High | Graph/fallback/progressive tests | Decompose into tested renderer seams |
| `HostDetails.tsx` | active | Full CIM evidence display | High | Detail/absence tests | Reorganize without field loss |
| Current `styles.css` rules | superseded in layers | Active visual implementation, no external consumers | Medium | Slice screenshots and component tests | Replace by surface, then sweep old selectors |
| Static prototype route/assets | compatibility | Approved visual reference during migration | Low | Production parity screenshots + user acceptance | Retain until accepted, then remove runtime files |
| Prototype direct-route E2E | compatibility | Proves current approved reference | Low | Production replacement action/visual proof | Remove with prototype runtime route |
| Existing production E2E specs | active | Phase 1 contract evidence | High | Reconcile locators without weakening assertions | Keep and adapt |

No candidate is classified `dead` or `unknown`. Nothing is removed before its
replacement behavior is covered.

## Progressive replacement layers

| Layer | Scope | Changes | Targeted evidence | Security review | Rollback |
| --- | --- | --- | --- | --- | --- |
| 1 | Design tokens/login | Catalyst base and access states | Login/App unit + auth browser | Existing auth boundary preserved | Revert web files |
| 2 | Shell/responsive | Header, panes, drawers, sheet | Component + seven-viewports | Focus/session data visibility | Revert shell slice |
| 3 | Roster/inspector | Dense roster and tabs | HostList/HostDetails + detail E2E | Inert host strings | Revert components |
| 4 | Topology | Circles, viewport controller, labels | Graph units + viewport/label E2E | Canvas fallback preserved | Revert graph slice |
| 5 | Legacy selectors | Remove superseded CSS/markup | Static + focused browser | Not security-sensitive | Restore previous selectors |
| 6 | Prototype runtime | Remove static route and direct test after acceptance | Deleted-surface sweep + production E2E | Reduce duplicate runtime surface | Restore static assets |

The full canonical gate runs only after focused coverage is green and
`test-readiness-preflight` reports ready.

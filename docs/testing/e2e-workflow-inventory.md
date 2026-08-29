# E2E Workflow Inventory

This matrix is the source of truth for Phase 1 user actions. Rows marked
`missing`, `partial`, `stale`, or `negative assertion needed` remain
implementation tasks. The initial specs encode the final accepted behavior and
must not be weakened to match an incomplete implementation. All current rows are
`verified`: their final-behavior specs passed in focused production-container
proof on 2026-08-29 and remain part of the canonical gate.

| User action | Route/surface | Role/persona | Data state | Expected behavior | Playwright/E2E evidence | Unit/integration evidence | Status |
|---|---|---|---|---|---|---|---|
| Sign in | `/` sign-in | Operator | Valid password | Secure session opens active investigation | E2E-01 `auth.spec.ts` | Session/auth integration and password verifier unit tests | verified |
| Attempt sign in | `/` sign-in | Operator | Invalid password | Generic error; no session or investigation data | E2E-01 | Auth rejection/rate-boundary integration | verified |
| Sign out | App header | Operator | Authenticated | Session ends and sign-in surface returns | E2E-02 `auth.spec.ts` | Session revocation integration | verified |
| Continue after expiry | Any app view | Operator | Expired session | Protected data clears; sign-in prompt returns | E2E-08 `resilience.spec.ts` | Expiry and SSE/read auth integration | verified |
| Open active investigation | Main pane | Operator | Empty run | Explicit waiting/empty state; no fabricated host | E2E-03 `progressive.spec.ts` | Active-run empty projection integration | verified |
| Observe host arrivals | Graph/list | Operator | 25 hosts arrive progressively | Nodes/list update without reload or duplicates | E2E-03 | Ingest, projection, SSE integration | verified |
| Select graph node | Graph | Operator | Hosts present | Matching host selected; details appear in same pane | E2E-04 `selection.spec.ts` | Selection/view-model unit tests | verified |
| Select semantic-list host | Host list | Operator | Hosts present | Same selection/details behavior as graph | E2E-04 | Selection/view-model unit tests | verified |
| Select with keyboard | Host list/graph alternative | Keyboard operator | Hosts present | Focus is visible; Enter/Space opens matching details | E2E-04 | Keyboard handler unit tests | verified |
| Search hosts | Search control | Operator | Matching/nonmatching text | Host graph/list narrow truthfully; clear empty result shown | E2E-05 `filters.spec.ts` | Search selector unit tests | verified |
| Filter membership | Filter controls | Operator | Domain/workgroup/unknown | Only explicit matching groups remain | E2E-05 | Filter selector unit tests | verified |
| Filter OS/status | Filter controls | Operator | Mixed OS/status | Only explicit matching hosts remain | E2E-05 | Filter selector unit tests | verified |
| Clear filters | Filter controls | Operator | Filters active | Full active host set returns | E2E-05 | Filter reset unit tests | verified |
| Inspect complete host | Detail pane | Operator | Complete observation | All CIM-specified available values and collection time shown | E2E-06 `details.spec.ts` | Complete projection integration | verified |
| Inspect partial host | Detail pane | Operator | Partial observation | Available values plus field-specific absence reasons shown | E2E-06 | Partial projection integration | verified |
| Inspect stale host | Graph/list/detail | Operator | Old collection time | Truthful stale indicator and timestamp shown | E2E-06 | Staleness calculation unit tests | verified |
| Inspect unavailable/failed host | Detail pane | Operator | Collection unavailable/failed | Failure state and evidence shown without invented values | E2E-06 | Unavailable/failed projection integration | verified |
| Inspect unknown membership | Graph/list/detail | Operator | Membership unknown/missing | `Unknown` displayed and grouped; never guessed | E2E-07 `membership.spec.ts` | Membership projection unit/integration tests | verified |
| Recover from event-stream interruption | Main pane | Operator | SSE disconnected | Reconnect and bounded refetch restore current revision without duplicates | E2E-08 | SSE revision/reconnect integration | verified |
| Encounter read API failure | Main pane | Operator | API unavailable | Clear error/retry state; no stale success claim | E2E-09 `resilience.spec.ts` | Problem/correlation integration | verified |
| Use app when graph cannot render | Main pane | Operator | Graph renderer failure | Semantic list and details remain fully usable | E2E-10 `fallback.spec.ts` | Graph boundary/fallback unit tests | verified |
| View hostile long metadata | All panes | Operator | Long labels/addresses/values | Content wraps/truncates intentionally; details remain recoverable; no viewport overflow | E2E-11 `layout-accessibility.spec.ts` | Formatting unit tests | verified |
| Navigate without pointer | Entire app | Keyboard operator | Empty and populated | Logical order, visible focus, named controls, no keyboard trap | E2E-12 `layout-accessibility.spec.ts` | Component accessibility unit tests | verified |
| View responsive app | Entire app | Operator | Seven required viewports | Core actions/details remain available with no horizontal page overflow | E2E-13 `layout-accessibility.spec.ts` | Responsive component tests where useful | verified |
| Look for unsupported controls | Entire app | Operator | Any | No upload, import, or start-collection control exists | E2E-14 `excluded-actions.spec.ts` | Route/feature-boundary unit tests | verified |
| Open and close Filters | Command header | Operator | Hosts present | Popover opens, reports expanded state, closes by control/Escape, and leaves active filters truthful | E2E-15 `filters.spec.ts` | `Filters.test.tsx`, filter selectors | verified |
| View all after no match | Roster/filter empty state | Operator | Search/filter yields zero | One action clears filters and restores the active host set | E2E-15 `filters.spec.ts` | `Filters.test.tsx`, `HostList.test.tsx` | verified |
| Switch Overview/Evidence | Endpoint inspector | Operator | Host selected | Tabs switch locally by pointer and arrow keys without losing the selected host | E2E-15 `details.spec.ts` | `HostDetails.test.tsx` | verified |
| Pan topology | Host topology Canvas | Operator | Populated mission | Background drag pans freely without moving nodes or changing selection | E2E-16 `topology-viewport.spec.ts` | `topologyViewport.test.ts`, `HostGraph.test.tsx` | verified |
| Zoom topology by gesture/control | Host topology Canvas/toolbar | Operator | Populated mission | Wheel/pinch and Zoom in/out anchor correctly, report percentage, and clamp at 20%-400% | E2E-16 `topology-viewport.spec.ts` | `topologyViewport.test.ts`, `HostGraph.test.tsx` | verified |
| Recover topology with Fit all | Host topology toolbar | Operator | Content panned out of view | One action fits all currently visible filtered elements with padding | E2E-16 `topology-viewport.spec.ts` | `topologyViewport.test.ts` | verified |
| Center selected host | Host topology toolbar | Operator | Host selected/unselected | Selected host is centred without changing evidence; action is disabled with no selection | E2E-16 `topology-viewport.spec.ts` | `topologyViewport.test.ts` | verified |
| Use topology keyboard shortcuts | Focused topology | Keyboard operator | Populated mission | `+`/`-` zoom, `0` fits, `C` centres; search typing never triggers shortcuts | E2E-16 `topology-viewport.spec.ts` | `topologyViewport.test.ts`, `HostGraph.test.tsx` | verified |
| Preserve/reset viewport | Host topology | Operator | Progressive revision then different mission | Same mission preserves pan/zoom; new mission fits first non-empty population exactly once | E2E-17 `progressive.spec.ts` plus graph component proof | `App.test.tsx`, `HostGraph.test.tsx` | verified |
| Open/close mobile roster | Mobile command bar | Operator | Compact viewport | Accessible drawer opens, dismisses by close/backdrop/Escape, and restores trigger focus | E2E-18 `layout-accessibility.spec.ts` | responsive panel component tests | verified |
| Open/close mobile details | Mobile command bar/node | Operator | Compact viewport + selection | Bottom sheet shows selected evidence, dismisses safely, and restores a visible trigger/node focus target | E2E-18 `layout-accessibility.spec.ts` | responsive panel + `App.test.tsx` | verified |
| Read topology at every zoom | Host topology | Operator | Long/mixed host metadata | Semantic labels simplify before crowding; visible labels never intersect unrelated content | E2E-19 `topology-viewport.spec.ts` and `layout-accessibility.spec.ts` | `topologyLabels.test.ts` | verified |
| View Catalyst production interface | Entire production route | Operator | All supported states | Exact lockup, circular nodes, bounded panes, real viewport screenshots, no overflow, WCAG A/AA | E2E-20 `layout-accessibility.spec.ts` | component semantics and state tests | verified |
| Open process activity | Selected host inspector | Operator | Process starts present | One action opens a bounded process timeline, ancestry and semantic list | E2E-21 `process-activity.spec.ts` | Read API and projection integration | verified |
| Filter and select a process | Process workspace | Operator | Mixed process names/times | Search/time controls update all views; selection shows complete CIM evidence | E2E-22 `process-activity.spec.ts` | Selector and serialization unit tests | verified |
| Inspect processing failure | Process workspace | Operator | Projection failed/retrying | Truthful state and category appear while immutable evidence remains available | E2E-23 `process-resilience.spec.ts` | Worker retry/restart integration | verified |
| Navigate process evidence without pointer | Process workspace | Keyboard operator | Populated/empty/error | Semantic list, tabs and filters remain usable; Canvas is not the sole path | E2E-21/22/23 | Component accessibility tests | verified |

## Roles

Phase 1 has one browser persona: the locally authenticated operator. The
write-only HostHunter producer is an API principal and cannot authenticate to
browser reads. Admin and superadmin roles do not exist in this phase.

## Graph Testability Contract

Cytoscape renders nodes into a canvas, so ordinary DOM locators cannot select a
specific visual node. The graph surface must expose one interactive accessibility
proxy per rendered host with `data-testid="host-map-node-{endpoint_id}"` and an
accessible name containing the hostname or endpoint ID. Activating that proxy
must execute the same selection path as activating the corresponding visual
node; it is not a separate product action. All non-canvas controls use semantic
roles and accessible names rather than test IDs.

# E2E Workflow Inventory

This matrix is the source of truth for Phase 1 user actions. Rows marked
`missing`, `partial`, `stale`, or `negative assertion needed` remain
implementation tasks. The initial specs encode the final accepted behavior and
must not be weakened to match an incomplete implementation. Every current row
is `partial`: its final-behavior spec exists, but container proof is not yet
recorded.

| User action | Route/surface | Role/persona | Data state | Expected behavior | Playwright/E2E evidence | Unit/integration evidence | Status |
|---|---|---|---|---|---|---|---|
| Sign in | `/` sign-in | Operator | Valid password | Secure session opens active investigation | E2E-01 `auth.spec.ts` | Session/auth integration and password verifier unit tests | partial |
| Attempt sign in | `/` sign-in | Operator | Invalid password | Generic error; no session or investigation data | E2E-01 | Auth rejection/rate-boundary integration | partial |
| Sign out | App header | Operator | Authenticated | Session ends and sign-in surface returns | E2E-02 `auth.spec.ts` | Session revocation integration | partial |
| Continue after expiry | Any app view | Operator | Expired session | Protected data clears; sign-in prompt returns | E2E-08 `resilience.spec.ts` | Expiry and SSE/read auth integration | partial |
| Open active investigation | Main pane | Operator | Empty run | Explicit waiting/empty state; no fabricated host | E2E-03 `progressive.spec.ts` | Active-run empty projection integration | partial |
| Observe host arrivals | Graph/list | Operator | 25 hosts arrive progressively | Nodes/list update without reload or duplicates | E2E-03 | Ingest, projection, SSE integration | partial |
| Select graph node | Graph | Operator | Hosts present | Matching host selected; details appear in same pane | E2E-04 `selection.spec.ts` | Selection/view-model unit tests | partial |
| Select semantic-list host | Host list | Operator | Hosts present | Same selection/details behavior as graph | E2E-04 | Selection/view-model unit tests | partial |
| Select with keyboard | Host list/graph alternative | Keyboard operator | Hosts present | Focus is visible; Enter/Space opens matching details | E2E-04 | Keyboard handler unit tests | partial |
| Search hosts | Search control | Operator | Matching/nonmatching text | Host graph/list narrow truthfully; clear empty result shown | E2E-05 `filters.spec.ts` | Search selector unit tests | partial |
| Filter membership | Filter controls | Operator | Domain/workgroup/unknown | Only explicit matching groups remain | E2E-05 | Filter selector unit tests | partial |
| Filter OS/status | Filter controls | Operator | Mixed OS/status | Only explicit matching hosts remain | E2E-05 | Filter selector unit tests | partial |
| Clear filters | Filter controls | Operator | Filters active | Full active host set returns | E2E-05 | Filter reset unit tests | partial |
| Inspect complete host | Detail pane | Operator | Complete observation | All CIM-specified available values and collection time shown | E2E-06 `details.spec.ts` | Complete projection integration | partial |
| Inspect partial host | Detail pane | Operator | Partial observation | Available values plus field-specific absence reasons shown | E2E-06 | Partial projection integration | partial |
| Inspect stale host | Graph/list/detail | Operator | Old collection time | Truthful stale indicator and timestamp shown | E2E-06 | Staleness calculation unit tests | partial |
| Inspect unavailable/failed host | Detail pane | Operator | Collection unavailable/failed | Failure state and evidence shown without invented values | E2E-06 | Unavailable/failed projection integration | partial |
| Inspect unknown membership | Graph/list/detail | Operator | Membership unknown/missing | `Unknown` displayed and grouped; never guessed | E2E-07 `membership.spec.ts` | Membership projection unit/integration tests | partial |
| Recover from event-stream interruption | Main pane | Operator | SSE disconnected | Reconnect and bounded refetch restore current revision without duplicates | E2E-08 | SSE revision/reconnect integration | partial |
| Encounter read API failure | Main pane | Operator | API unavailable | Clear error/retry state; no stale success claim | E2E-09 `resilience.spec.ts` | Problem/correlation integration | partial |
| Use app when graph cannot render | Main pane | Operator | Graph renderer failure | Semantic list and details remain fully usable | E2E-10 `fallback.spec.ts` | Graph boundary/fallback unit tests | partial |
| View hostile long metadata | All panes | Operator | Long labels/addresses/values | Content wraps/truncates intentionally; details remain recoverable; no viewport overflow | E2E-11 `layout-accessibility.spec.ts` | Formatting unit tests | partial |
| Navigate without pointer | Entire app | Keyboard operator | Empty and populated | Logical order, visible focus, named controls, no keyboard trap | E2E-12 `layout-accessibility.spec.ts` | Component accessibility unit tests | partial |
| View responsive app | Entire app | Operator | Seven required viewports | Core actions/details remain available with no horizontal page overflow | E2E-13 `layout-accessibility.spec.ts` | Responsive component tests where useful | partial |
| Look for process/timeline controls | Entire app | Operator | Any | No process tree, process timeline, ECharts, upload, or start-collection control exists | E2E-14 `excluded-actions.spec.ts` | Route/feature-boundary unit tests | partial |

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

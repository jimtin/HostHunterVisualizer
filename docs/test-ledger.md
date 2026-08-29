# Test Ledger

| Production surface | Unit evidence | Integration evidence | Browser evidence | Current state |
|---|---|---|---|---|
| Run lifecycle service | Idempotency/state-machine branches | Create/replay/conflict; atomic activate/prune/failure preservation | Empty/new active run transition | verified |
| Observation validator | Digest, identity, schema and semantic branches | Golden valid/partial/failed fixtures and full error matrix | Progressive host receipt | verified |
| Observation repository | Hash and mapping helpers | Immutable create/replay/conflict; transaction rollback | Indirect through progressive journey | verified |
| Host projection | Status, absence, freshness, membership branches | Complete/partial/unavailable/failed and Unknown projection | Detail and membership journeys | verified |
| Browser read API | Pagination/bounds/serialization | Auth, active revision, empty/populated response | Core investigation journeys | verified |
| SSE/live revision | Revision/dedup/retry state | Auth, monotonic revisions, reconnect/refetch | Progressive and reconnect journeys | verified |
| Operator authentication | Validation/session helpers | Valid/invalid/expired/logout/cookie behavior | Login, logout, expiry | verified |
| Producer connectivity status | Exact bounded response and redacted failure | Authentication plus active-run transitions | Indirect through HostHunter lifecycle journey | verified |
| Demo producer journey | Fixture transformation, deterministic IDs, digest and redacted failures | Authenticated status -> activation -> two host observations through Compose | Resulting Windows and Linux nodes are covered by existing progressive/detail journeys | verified |
| Graph/list selection | Stable selectors and selection reducer | Projection identity consistency | Graph/list/keyboard selection | verified |
| Search/filter | Query normalization and filter selectors | Optional read-query contract where implemented | Search/filter/clear | verified |
| Host detail formatting | Missing/long value and timestamp formatters | Projection serialization | Complete/partial/stale/unavailable/hostile metadata | verified |
| Graph boundary/fallback | Error-boundary and capability branches | Not applicable | Renderer failure with list/details usable | verified |
| Responsive/accessibility shell | Component semantics and focus behavior | Not applicable | Axe, keyboard, overflow, seven viewports | verified |
| Excluded actions | Feature/route boundary assertions | Rejected unsupported API routes where applicable | Negative action assertions | verified |
| Migrations/startup | Migration selection helpers if present | Clean database, upgrade, rollback compatibility, restart | Production smoke | verified |
| Catalyst Command coded prototype | Static prototype behavior is intentionally exercised through its browser contract; production coverage denominator is unchanged | Not applicable: synthetic, read-only review surface with no API or persistence | Branding, list/node selection, search, status filtering, Overview/Evidence tabs, zoom/reset, responsive drawers, no overflow, WCAG A/AA scan, and seven viewport screenshots | verified |
| Catalyst production shell | Header, responsive panel state, focus entry/return, and inspector tabs | Existing authenticated reads and SSE | Real route at seven viewports, login, filters, drawers/sheet, tabs, states, screenshots | verified |
| Topology viewport controller | Pan/zoom bounds, anchoring, Fit all, Center selected, shortcuts, preservation/reset, cleanup | Existing progressive/SSE journey | Pointer drag, bounded controls, keyboard Canvas actions, percentage, Fit all, and Center selected | verified |
| Topology label policy | Semantic tiers, ellipsis, protected boxes, collision detection, fail-closed hiding | Not applicable | Hostile metadata at seven viewports plus minimum-zoom hidden tier and collision audit assertions | verified |
| Prototype retirement | Not applicable | Production image contains only supported route | Negative route/reference sweep after production acceptance | pending |
| Forensic event validator | Envelope, version, semantic, and native-value rejection branches | Valid 4688 v0/v1/v2 fixtures; malformed/unknown/digest/identity failures | Indirect through process journey | verified |
| Forensic event repository | Receipt and processing-state helpers | Immutable create/replay/conflict, transaction rollback, restart | Indirect through process journey | verified |
| Process projection/correlation | Candidate selection, quality, ordering, filtering | Derived/unresolved parent links and retry/rebuild behavior | E2E-21/22 | verified |
| Process investigation UI | Filter state, selection, evidence formatting, renderer fallback, automatic pending refresh | Bounded operator read API | E2E-21/22/23 and seven-viewpoint screenshots | verified |

Before changing a production file, the implementing lane must identify or add
the focused test seam above. Focused evidence runs before the expensive full
gate. Tests that target final accepted behavior are not weakened to make an
incomplete implementation pass.

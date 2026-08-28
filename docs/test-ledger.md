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
| Graph/list selection | Stable selectors and selection reducer | Projection identity consistency | Graph/list/keyboard selection | verified |
| Search/filter | Query normalization and filter selectors | Optional read-query contract where implemented | Search/filter/clear | verified |
| Host detail formatting | Missing/long value and timestamp formatters | Projection serialization | Complete/partial/stale/unavailable/hostile metadata | verified |
| Graph boundary/fallback | Error-boundary and capability branches | Not applicable | Renderer failure with list/details usable | verified |
| Responsive/accessibility shell | Component semantics and focus behavior | Not applicable | Axe, keyboard, overflow, seven viewports | verified |
| Excluded actions | Feature/route boundary assertions | Rejected unsupported API routes where applicable | Negative action assertions | verified |
| Migrations/startup | Migration selection helpers if present | Clean database, upgrade, rollback compatibility, restart | Production smoke | verified |

Before changing a production file, the implementing lane must identify or add
the focused test seam above. Focused evidence runs before the expensive full
gate. Tests that target final accepted behavior are not weakened to make an
incomplete implementation pass.

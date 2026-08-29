# Critical Path Inventory

| ID | Critical path | Required integration evidence | Required browser evidence |
|---|---|---|---|
| CP-01 | Operator authenticates and receives a secure local session | Password verification, session creation, cookie properties, invalid/expired session rejection | E2E-01, E2E-02 |
| CP-02 | HostHunter creates or replays a collection run | Producer scope, path/body identity, idempotent create/replay, conflict behavior | Progressive/empty-state journeys use an activated run |
| CP-03 | New run becomes active and older visualizer sessions are pruned atomically | Transaction success/failure, previous run preservation, retry behavior | Empty active run replaces prior host view without stale nodes |
| CP-04 | HostHunter creates or replays one immutable observation | Auth, size/digest/schema/semantic checks, exact replay, conflict, receipt | E2E-03 progressive arrival |
| CP-05 | Observation becomes a truthful host projection | Complete/partial/unavailable/failed rules, absence reasons, timestamps, explicit membership | E2E-06, E2E-07 |
| CP-06 | Membership is displayed without inference | Domain/workgroup/none/unknown grouping, missing value => Unknown | E2E-06, E2E-07 |
| CP-07 | Active run loads through bounded same-origin reads | Read authorization, pagination/bounds, active revision consistency | E2E-03, E2E-05 |
| CP-08 | Live changes reach a signed-in browser | SSE authorization, monotonic revision, reconnect/refetch, deduplication | E2E-03, E2E-08 |
| CP-09 | Graph, semantic list, and details select the same host | Projection identity and stable ordering | E2E-04 |
| CP-10 | Search/filter state remains accurate as data changes | Query/filter selector unit tests and bounded read behavior | E2E-05 |
| CP-11 | Browser failure does not hide evidence | Problem responses, correlation IDs, persistence unavailable behavior | E2E-09, E2E-10 |
| CP-12 | Clean database and production image boot | Migrate-from-zero, restart/resume, health/readiness, image smoke | Critical smoke journey |
| CP-13 | HostHunter submits one canonical forensic record | Producer scope, registered schema, path/body identity, digest, replay/conflict | Process journey uses the real producer API |
| CP-14 | Accepted process start becomes a retryable projection | Atomic event/outbox persistence, restart, retry, derived/unresolved ancestry | E2E-21, E2E-22 |
| CP-15 | Operator investigates bounded process activity | Auth, host/run/time bounds, stable ordering, complete evidence | E2E-21, E2E-22, E2E-23 |

## Required API Failure Classes

Integration coverage must include malformed JSON, bad/missing digest,
path/body identity mismatch, unauthenticated, forbidden scope, idempotency
conflict, oversized payload, schema violation, semantic violation, capacity
exhaustion, persistence unavailable, and browser-session expiry.

## Data Scale Baseline

The release must prove progressive ingestion for 25 hosts and five million
forensic records. Browser reads and rendering remain explicitly bounded; this
is not a requirement to place five million nodes on one Canvas.

The one-time scale proof is `bash scripts/benchmark-5m.sh`. It creates an
ephemeral unlogged table with the production process-projection structure and
indexes, loads exactly 5,000,000 synthetic rows across 25 hosts, records an
`EXPLAIN ANALYZE` bounded read under `artifacts/performance/`, then drops the
table and test volume. It is intentionally not repeated in every developer
hook or canonical functional gate.

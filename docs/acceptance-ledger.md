# Acceptance Ledger

| ID | Requirement | Intended change | Focused proof | Status | Non-goal/deferment |
|---|---|---|---|---|---|
| R-01 | Public standalone repository | Repository metadata, MIT license, documentation | Governance/static checks | implemented | Publication waits for full proof |
| R-02 | Dockerized single-pane app | Compose app/database/migration/test services; same-origin UI/API | Container smoke and browser viewport matrix | verified | No cloud deployment |
| R-03 | PostgreSQL persistence | Committed migrations, immutable observations, active projections | Clean migrate/restart/integration proof | verified | No alternate production database |
| R-04 | Run lifecycle and automatic old-session deletion | Idempotent activate endpoint and atomic prune transaction | Lifecycle integration tests | verified | HostHunter source evidence is not deleted |
| R-05 | CIM observation receive API | Versioned contract, auth, digest/schema/semantic validation | Golden fixtures and failure matrix | verified | HostHunter runtime caller is user-owned |
| R-06 | Separate security boundaries | Write-only producer token and local operator session | Auth/scope/session integration plus E2E-01/02/08 | verified | No external IdP or multi-role model |
| R-07 | Progressive host graph | Cytoscape graph populated from active run and live revisions | E2E-03/04/08 | verified | No process graph |
| R-08 | Semantic list and same-pane details | Accessible alternative selection and CIM field rendering | E2E-04/06/10/12 | verified | No separate host page required |
| R-09 | Explicit membership only | Domain/workgroup/none/unknown grouping without inference | Projection tests and E2E-05/07 | verified | Missing membership is never guessed |
| R-10 | Search and filters | Host search plus membership, OS, and collection-status filters | Selector unit tests and E2E-05 | verified | No saved searches in Phase 1 |
| R-11 | Truthful operational states | Empty/loading/partial/stale/unavailable/failed/error/reconnect/fallback | Projection/integration tests and E2E-03/06/08/09/10 | verified | No fabricated defaults |
| R-12 | Responsive accessible UI | Keyboard, named controls, visible focus, axe, overflow and screenshots | E2E-11/12/13 | verified | Cytoscape canvas need not be sole accessible surface |
| R-13 | Phase boundary visible | Remove/omit upload, collection control, process/timeline/ECharts surfaces | E2E-14 negative assertions | verified | Deferred to later explicit phases |
| R-14 | Local-only full proof | Confirmed testing foundation, hooks, >=90% coverage, all critical journeys | `verify:local`, adoption report | verified | GitHub does not rerun proof |

Statuses are `pending`, `implemented`, `verified`, or `blocked`. A row is not
verified by a broad pass unless its focused evidence also exists.

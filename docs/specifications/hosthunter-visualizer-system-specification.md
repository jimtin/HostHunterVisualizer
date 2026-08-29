# HostHunter Visualizer System Specification

Status: **PHASE 1 IMPLEMENTED AND LOCALLY VERIFIED**
Implementation readiness: **READY**
Date: 2026-08-29
Owner: HostHunter Visualizer

## 1. Purpose

This document is the source of truth for the separate HostHunter Visualizer
repository. It defines the local Dockerized product, producer API, PostgreSQL
state, operator interface, mission lifecycle, and phased visualization scope.
It does not treat current code or earlier implementation ledgers as proof that
the requirements have been met.

## 2. Sources Reviewed

| Source | Role | Status |
| --- | --- | --- |
| Operator decisions in the HostHunter visualizer conversation | Product requirements | Reviewed |
| Repository-root `CIM_Specification` | Visualizer producer data contract | Reviewed |
| Current visualizer contracts, API, migrations, UI, and testing documents | Implementation evidence | Reconciled and locally verified |
| HostHunter lifecycle integration specification | Producer/operator workflow | Reviewed |
| Representative Security 4688 v0/v1/v2 process-start payloads | Synthetic canonical golden fixtures | Implemented in visualizer; HostHunter collection remains external |

## 3. Goal

Provide one local operator with a single pane of glass that progressively shows
the computers HostHunter has observed in the active mission. Selecting a host
must reveal its explicitly collected details. A later phase must add process
trees and start/stop timelines without changing the host identity, mission, or
evidence contracts.

## 4. Non-Goals

- No cloud service, remote publication, LAN binding, or multi-tenant service.
- No direct connection from the visualizer to managed hosts.
- No browser control of HostHunter or endpoint collection.
- No arbitrary general-log ingest endpoint in the initial product.
- No inferred domain membership.
- No Active Directory user, group, trust, privilege, or attack-path analysis.
- No threat verdicts, anomaly scoring, or AI classification.
- No modification or deletion of HostHunter's source evidence.
- No saved case library. A mission is the active operator run.

## 5. Product Boundary

The repository is independently versioned, public, and Dockerized. Its runtime
contains:

1. an application/API container;
2. a PostgreSQL database container with a dedicated persistent volume;
3. a private database network shared only by those two services;
4. a private producer network shared only by the application and HostHunter;
5. one application port published to `127.0.0.1` on the Mac;
6. no published PostgreSQL port.

The visualizer must be usable without internet access after images and
dependencies have been obtained. Runtime CDNs and external telemetry are not
permitted.

## 6. Mission Lifecycle

- A mission is the one active collection run displayed by the visualizer.
- `PUT /api/v1/collection-runs/{collection_run_id}` creates or idempotently
  replays a mission activation.
- A visualizer, PostgreSQL, or HostHunter restart does not create a mission.
- Activating a different mission and pruning older visualizer-derived missions
  is one PostgreSQL transaction.
- The old mission is deleted only after the new mission is accepted and active.
- Any failed activation leaves the previous mission and its projections intact.
- Replaying the same ID and exact bytes returns success without resetting data.
- Reusing an ID with different bytes returns a conflict and changes nothing.
- Stopping the visualizer preserves the active mission and PostgreSQL volume.
- A paused HostHunter producer can later resume the same active mission.

## 7. Producer API

### 7.1 Authentication and compatibility

The producer credential is separate from operator authentication. It may:

- read `GET /api/v1/producer/status`;
- activate collection runs;
- write host-details observations;
- write registered canonical forensic events.

It may not read investigation data, host details, operator sessions, database
state, or credentials.

The status response is bounded and non-mutating. It reports service/API/schema
compatibility, readiness, and the active collection-run ID only.

### 7.2 Immutable ingest

The Phase 1 write routes are:

```text
PUT /api/v1/collection-runs/{collection_run_id}
PUT /api/v1/collection-runs/{collection_run_id}/host-observations/{event_id}
```

The Phase 2 narrow event route is:

```text
PUT /api/v1/collection-runs/{collection_run_id}/events/{event_id}
```

Every write requires a bearer producer credential and a lower-case SHA-256
header for the exact UTF-8 request bytes. Path and body identities must agree.
New resources return `201`, identical replays return `200`, and conflicting
reuse returns `409`. Oversized bodies are rejected before JSON parsing.

Errors use bounded `application/problem+json` documents with correlation IDs
and stable codes. Logs never contain credentials or full evidence payloads.

## 8. PostgreSQL State

PostgreSQL stores only visualizer-owned and derived state:

- collection run bytes, digest, activation time, and revision;
- immutable host observations and registered canonical forensic events;
- ingestion receipts and idempotency identities;
- latest usable host projection;
- disclosed process-correlation projection in Phase 2;
- operator-session records where required;
- committed migration state.

The database must preserve the last usable host snapshot when a newer failed or
unavailable observation arrives, while still showing the truthful latest
collection status and time. Derived projections must be rebuildable from
accepted immutable input documents.

Schema changes use committed migrations and an expand/deploy/contract release
sequence. Application startup must fail clearly when required migrations are
not applied; it must not mutate schema ad hoc.

## 9. Phase 1 Operator Interface

### 9.1 Host map

- Cytoscape.js renders one node per stable `host.id` in the active mission.
- Explicit domain membership may form domain groups.
- Workgroup, none, and unknown are separate truthful states.
- Missing membership displays as **Unknown** and is never guessed.
- Node labels show a compact hostname/identity, OS badge, membership badge,
  collection status, and freshness.
- Progressive updates must not unnecessarily reset selection, filters, zoom,
  or the operator's mental map.
- The topology behaves as an infinite canvas for navigation: empty-background
  drag pans, wheel/pinch zooms around the interaction point, and zoom is bounded
  to a usable range.
- A visible topology toolbar provides zoom percentage, Zoom in, Zoom out, Fit
  all, and Center selected with keyboard equivalents and truthful disabled
  states.
- Fit all recovers the visible filtered topology; Center selected recovers the
  active host. Neither action changes evidence or selection.
- Progressive observations preserve the viewport. A different mission resets
  it and fits the first non-empty population exactly once.
- Host identity text sits outside circular nodes in protected label plates;
  graph layout accounts for label dimensions and group-header space.
- Controls, status legends, selection summary, and membership explanation remain
  outside the drawable Canvas so graph content cannot move behind them.
- Semantic zoom hides or simplifies labels before crowding occurs. Any visible
  Canvas label must be collision-free; full values remain available through the
  semantic roster, selected-host summary, inspector, and accessible name.
- Edges render beneath nodes/labels and contain no inline Canvas text that can
  obscure host identity.

### 9.2 Single pane of glass

The main view contains:

- active mission status;
- host graph;
- synchronized semantic host list;
- search and membership/OS/status filters;
- same-pane selected-host detail inspector;
- explicit loading, empty, partial, stale, unavailable, failed, and connection
  error states.

Selecting a graph node or semantic-list row selects the same host. The detail
view exposes every collected Phase 1 field, collection time, field-result
reason, provenance, and audit identifiers without navigating away.

### 9.3 Accessibility and resilience

- The graph is never the only way to inspect or select a host.
- All actions are keyboard operable with visible focus.
- Semantic names, status, and unknown values are exposed to assistive tools.
- A Cytoscape render error must not hide the semantic list, details, or status.
- The interface must work at desktop, tablet, mobile, and short-height
  viewports without unintended horizontal overflow.

## 10. Initial Process Investigation

- Cytoscape.js renders process ancestry for the selected host and time window.
- Apache ECharts renders canonical process-start times on a synchronized
  timeline.
- Shared framework-neutral application state owns selected host, process,
  filters, time window, evidence identity, and focus.
- Phase 1 receives process starts only. The UI does not display or infer stop
  times or duration.
- The event UUID is the source-stable process instance ID. Parent PID
  correlation is scoped to one active run and host, links to the closest valid
  earlier start, and is labelled `derived` or `unresolved`.
- Process data never changes domain/workgroup membership.
- A semantic process tree/table remains available independently of Canvas.

## 11. Operator Authentication And Reads

- Operator authentication is local and separate from the producer token.
- Session cookies are HTTP-only, same-site, bounded, and secure when TLS is
  configured.
- Investigation reads are same-origin and no-store.
- The browser reads only the active bounded mission, host summaries, selected
  host detail, and later selected process windows.
- Server-Sent Events carry revision notifications and identifiers, not full
  evidence payloads; the browser refetches bounded state.
- Login and producer endpoints are rate bounded with truthful `Retry-After`
  behavior.

## 12. Source-Of-Truth Model

| Source | Classification | Authority |
| --- | --- | --- |
| Repository-root CIM schemas and golden fixtures | Expected wire state | Authoritative contract |
| Accepted immutable HostHunter documents | Actual producer evidence | Authoritative input to projections |
| PostgreSQL projections | Derived application state | Rebuildable display/query source |
| Shared application state | Derived presentation state | Authoritative UI selection/filter state |
| Cytoscape/ECharts internal state | Renderer state | Never authoritative outside its adapter |
| Browser output | Report/presentation | Must disclose unknowns and failures |

## 13. Numbered Requirements

| ID | Requirement | Source Evidence | Type | Phase | Acceptance Criteria | Proof | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VIS-R-001 | Run as a separate public Dockerized repository | Operator decisions + shared CIM contract | Operational | 1 | Clean checkout starts application and PostgreSQL through documented Compose commands | Container journey | confirmed |
| VIS-R-002 | Bind the application to Mac loopback only | Operator decisions + shared CIM contract | Security | 1 | No LAN listener; PostgreSQL has no host port | Network integration | confirmed |
| VIS-R-003 | Authenticate producer and operator independently | Operator decisions + shared CIM contract | Security | 1 | Each credential is rejected from the other's routes | Authorization integration | confirmed |
| VIS-R-004 | Expose bounded producer status | Operator decisions + shared CIM contract | Integration | 1 | Authenticated status reports compatibility/readiness/active mission only | API integration | confirmed |
| VIS-R-005 | Atomically activate and prune missions | Operator decisions + shared CIM contract | Data | 1 | New activation succeeds with old derived runs pruned in one transaction | PostgreSQL integration | confirmed |
| VIS-R-006 | Preserve current mission on failed activation | Operator decisions + shared CIM contract | Data | 1 | Injected failure leaves prior run unchanged | Fault integration | confirmed |
| VIS-R-007 | Accept immutable idempotent host observations | Operator decisions + shared CIM contract | Integration | 1 | Create/replay/conflict/digest/path/schema cases behave exactly as specified | API integration | confirmed |
| VIS-R-008 | Store data in PostgreSQL migrations | Operator decisions + shared CIM contract | Data | 1 | Clean database is built from committed migrations only | Migration integration | confirmed |
| VIS-R-009 | Render one stable node per host ID | Operator decisions + shared CIM contract | UX | 1 | Duplicate host observations update one node, not create another | Browser E2E | confirmed |
| VIS-R-010 | Group membership only from explicit metadata | Operator decisions + shared CIM contract | Data | 1 | Domain/workgroup/none/Unknown reflect input without inference | Unit + browser E2E | confirmed |
| VIS-R-011 | Show full host detail in the same pane | Operator decisions + shared CIM contract | UX | 1 | One selection reveals every available field and missing reason | Browser E2E | confirmed |
| VIS-R-012 | Provide semantic graph-independent access | Operator decisions + shared CIM contract | Accessibility | 1 | Keyboard/assistive user can select and inspect every host | Playwright + axe | confirmed |
| VIS-R-013 | Preserve selection during progressive updates | Operator decisions + shared CIM contract | UX | 1 | Host arrival/revision does not reset valid selection or filters | Browser E2E | confirmed |
| VIS-R-014 | Show truthful status and freshness | Operator decisions + shared CIM contract | Reporting | 1 | Complete/partial/stale/unavailable/failed and timestamps are visible | Unit + browser E2E | confirmed |
| VIS-R-015 | Resume after container restart | Operator decisions + shared CIM contract | Operational | 1 | Same mission and projection return from preserved volume | Compose integration | confirmed |
| VIS-R-016 | Accept canonical forensic events through one route | Operator decisions + shared CIM contract | Integration | 2 | Registered process.start create/replay/conflict and schema behavior match CIM contract | API integration | confirmed |
| VIS-R-017 | Render process ancestry with Cytoscape.js | Operator decisions + shared CIM contract | UX | 2 | Selected host/time window shows disclosed parent relationships | Browser E2E | confirmed |
| VIS-R-018 | Render process-start timeline with Apache ECharts | Operator decisions + shared CIM contract | UX | 2 | Selected-host process starts appear at their canonical occurrence times | Browser E2E | confirmed |
| VIS-R-019 | Never fabricate stop time or duration | Operator decisions + shared CIM contract | Data | 2 | Phase 1 read models and UI expose no inferred end or duration | Contract + browser E2E | confirmed |
| VIS-R-020 | Keep process events independent of membership | Operator decisions + shared CIM contract | Data | 2 | Process ingest cannot populate/change host membership | Projection integration | confirmed |
| VIS-R-021 | Emit bounded revision notifications | Operator decisions + shared CIM contract | Integration | 1 | SSE contains identifiers/revision only and reconnects safely | API + browser E2E | confirmed |
| VIS-R-022 | Keep all runtime dependencies local | Operator decisions + shared CIM contract | Security | 1 | App functions with network egress disabled after image build | Container integration | confirmed |

## 14. Phase Plan

### Phase 0 - Contract and implementation reconciliation

- Make the repository-root CIM documents, schemas, and fixtures the visualizer
  source of truth and consume them directly from runtime and tests.
- Freeze synthetic Windows/Linux golden fixtures.
- Audit current code against this specification; retain only justified paths.
- Confirm existing repository test architecture without modifying it.
- Benchmark the host-only PostgreSQL/API/UI path with bounded representative
  data before accepting performance claims.

### Phase 1 - Host investigation

- Mission lifecycle, producer status, host ingest, PostgreSQL projection.
- Operator authentication and same-origin reads.
- Cytoscape host map, semantic list, filters, and same-pane details.
- Pause/resume/restart and progressive update proof.

### Phase 1.1 - Catalyst Command visual redesign

- Translate the approved Concept 1 coded prototype into the real React and
  Cytoscape application without changing API, PostgreSQL, mission, CIM, or SSE
  contracts.
- Use the exact **HostHunter by Catalyst Group Solutions** lockup, near-black and
  lime Catalyst palette, circular host nodes, three-pane desktop command centre,
  and topology-first responsive drawers/sheet.
- Provide infinite-canvas-style pan and zoom with Fit all, Center selected,
  keyboard/touch support, bounded zoom, and progressive-update preservation.
- Guarantee collision-safe visible text through label-aware spacing, protected
  external labels, semantic zoom, and rendered-box collision checks.
- Preserve every Phase 1 truth, failure, accessibility, and semantic-fallback
  behavior.
- Follow `docs/plans/catalyst-command-production-redesign.md`; implementation is
  gated on that plan's explicit Shared Understanding Contract confirmation.

### Initial process slice - complete

- Unified registered-event ingest and immutable canonical storage.
- Retryable process-start projection with disclosed correlation quality.
- Cytoscape process ancestry plus synchronized ECharts start timeline.

### Future process lifecycle expansion

- Specify and register process-stop CIM only after its producer contract is
  confirmed.
- Correlate stops without inventing lifecycle evidence when a counterpart is
  absent.

### Phase 3 - Hardening

- Large-data performance, migration/recovery drills, upgrade compatibility,
  operational diagnostics, and supported release packaging.

## 15. Technical Validation Register

| Question | Why It Matters | Validation | Phase | Status |
| --- | --- | --- | --- | --- |
| What initial event volume must the indexed process read model meet? | Freezes meaningful performance acceptance | Five million projections across 25 hosts | 0 | verified |
| Which process providers and fields form the golden fixtures? | Controls correlation and portability | Windows Security 4688 v0/v1/v2 corpus | 2 | verified |
| Which layout limits preserve interaction quality? | Prevents an unusable graph at scale | Seven-viewport Cytoscape/ECharts proof | 0/2 | verified |
| Does current code consume the authoritative schema and match route semantics? | Prevents contract drift | Direct schema consumption and API tests | 0 | verified |

There are no unresolved Phase 1 client questions.

## 16. Assumptions And Risks

Assumptions:

- Phase 1 is one local operator using a modern browser on macOS.
- Docker Desktop supplies local networking and persistent volumes.
- HostHunter is the intended external producer and follows the versioned CIM
  contract; this implementation does not modify the HostHunter repository.
- Process visualization remains disabled until Phase 2 fixtures and API proof
  are accepted.

| Risk | Impact | Mitigation | Owner |
| --- | --- | --- | --- |
| Producer/consumer contract drift | Rejected or misread evidence | Versioned authoritative schemas and golden tests | Both repos |
| Activation failure loses the current run | Lost operator context | Transactional activation/pruning with fault tests | Visualizer |
| Large graphs become unusable | Failed investigation workflow | Bounded APIs, stable layouts, semantic fallbacks, benchmarks | Visualizer |
| PID reuse creates false ancestry | Misleading process tree | Stable source IDs first; scoped disclosed correlation | Visualizer |
| Host strings cause UI/security issues | XSS or broken layout | Strict bounds, inert rendering, CSP, long-content E2E | Visualizer |
| Database/runtime is exposed | Local data compromise | Loopback app port, private DB network, no DB host port | Visualizer |

## 17. Parallel Work

The Phase 1 implementation used disjoint API/PostgreSQL, UI/browser, and
testing/documentation ownership lanes, with final integration and canonical
proof owned centrally. Future work must retain those boundaries. Parallel
workers were not used for the final simulator/contract consolidation because
the current task policy prohibited new delegation.

## 18. Testing And Proof

- Preserve the existing canonical local container gate and coverage collector.
- Maintain at least 90% statements, branches, functions, and lines.
- Unit-test validation, projection, correlation, state, renderer adapters, and
  all error branches.
- Integration-test every producer route, auth boundary, migration, transaction,
  idempotency conflict, restart, pruning, and SSE path against PostgreSQL.
- Cover every operator action and every loading/empty/error/success/permission
  state with Playwright.
- Verify desktop, tablet, mobile, and short-height layouts, long content,
  overflow, keyboard navigation, accessibility, screenshots, and renderer
  fallback.
- Run threat model, gitleaks, dependency audits, filesystem and image scans,
  and production build locally in containers. Full exact-SHA proof belongs to
  the standalone laptop gate, not GitHub.

## 19. Security And Privacy

- Producer and operator secrets never appear in URLs, logs, receipts, fixtures,
  screenshots, or committed files.
- Host-controlled content is bounded and rendered as text.
- The producer network cannot reach PostgreSQL; the database network cannot
  reach HostHunter or managed endpoints.
- All API responses containing operational state are `Cache-Control: no-store`.
- Security headers and a restrictive content security policy are required.
- API acceptance proves structural integrity, not that an endpoint's claims are
  independently true.

## 20. Definition Of Done

The visualizer repository's Phase 1 implementation is complete when a clean
local checkout builds from committed migrations and authoritative contracts,
the canonical gate is green, the producer simulator establishes a mission and
creates selectable host nodes through the production API, outage/restart
behavior is proven, and Phase 2 controls remain absent. Those conditions are
locally verified. An actual HostHunter macOS journey remains cross-repository
acceptance owned by the external producer and is not claimed here.

## 21. Production AI Handoff

Before Phase 2 implementation begins:

1. use `clarify-before-build` to confirm this shared understanding;
2. use `feature-design-preflight` for persistence, auth, Docker, and process
   correlation boundaries;
3. use `user-action-coverage-review` and `frontend-design-quality` for UI work;
4. use `security-threat-model` before changing producer/operator access;
5. use `test-readiness-preflight` before the unchanged full container gate.

## 22. Decision Log

| Date | Decision | Owner | Source |
| --- | --- | --- | --- |
| 2026-08-28 | PostgreSQL is the visualizer database | Operator | Conversation |
| 2026-08-28 | Cytoscape.js owns graph visualization | Operator | Conversation |
| 2026-08-28 | Apache ECharts owns process timelines in Phase 2 | Operator | Conversation |
| 2026-08-28 | One active mission; new activation prunes older derived sessions | Operator | Conversation |
| 2026-08-28 | Unknown membership is shown and never inferred | Operator | Conversation |
| 2026-08-28 | UI is a single pane of glass | Operator | Conversation |
| 2026-08-29 | Approved Concept 1 coded prototype is the Phase 1.1 production visual starting point | Operator | Conversation + coded prototype |
| 2026-08-29 | Phase 1.1 topology uses infinite-canvas-style pan and zoom with explicit recovery controls | Operator | Conversation |
| 2026-08-29 | Visible topology text must never be obscured by circles or other graph information | Operator | Conversation |

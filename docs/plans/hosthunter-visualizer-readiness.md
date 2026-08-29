# HostHunter Visualizer Phase 1 Readiness

Status: **IMPLEMENTATION AUTHORIZED**  
Product and testing design confirmed: 2026-08-28

## Goal

Deliver a public, Dockerized, local-first HostHunter Visualizer that receives
versioned CIM host observations, stores immutable evidence in PostgreSQL, and
shows the active collection run as a progressively updating graph, semantic
host list, and same-pane host detail inspector.

## Phase 1 In Scope

- Collection-run lifecycle API with atomic activation and automatic pruning of
  older visualizer-derived sessions.
- CIM host-observation ingest with write-only producer authentication,
  idempotency, digest validation, bounded payloads, and problem responses.
- Local operator authentication separate from producer credentials.
- PostgreSQL migrations, immutable observations, active projections, and
  restart-safe state.
- React/TypeScript web interface with Cytoscape.js graph.
- Domain, workgroup, none, and `Unknown` grouping using explicit metadata only.
- Search/filter, semantic host list, same-pane detail inspector, truthful
  complete/partial/stale/unavailable/failed states, and live updates.
- Responsive and keyboard-accessible behavior with graph-independent fallback.

## Explicit Non-goals

- Process start/stop ingest, process trees, or timelines.
- ECharts.
- EVTX parsing or evidence upload.
- Starting or controlling HostHunter collection from the browser.
- Guessing domain/workgroup membership from events, hostnames, or network data.
- Multi-user roles, cloud hosting, external identity, or live providers.

## Data Truth Rules

- Stable host ID, hostname, FQDN/name, membership, and collection time come from
  HostHunter observations.
- Missing or unknown membership displays as `Unknown`; it is never inferred.
- Missing values remain absent and, where supplied, show field-result reasons.
- Collection time, freshness, and status are visible and not replaced by API
  receipt time.
- A failed new-run transaction cannot erase or replace the previous active run.

## Delivery Sequence

1. Adopt the confirmed local-container testing foundation and hooks.
2. Freeze shared contracts and committed database migrations.
3. Implement authentication, lifecycle/ingest, immutable storage, and reads.
4. Implement progressive graph/list/details and resilient UI states.
5. Reconcile the action matrix and focused evidence.
6. Run readiness preflight, threat model, scans, and canonical local gate.
7. Publish only after exact-SHA proof is green.

## Readiness Verdict

Design readiness: **READY**.  
Implementation verification: **READY**. The adopted container gate, focused
evidence, threat model, and testing report are green for the candidate tree.

## Phase 1.1 Visual Follow-up

The approved Catalyst Command coded prototype is now the visual starting point
for a production UI redesign. The API, PostgreSQL, mission, authentication, CIM,
and SSE contracts remain unchanged. The full migration, proof, rollout, and
rollback plan is recorded in
`docs/plans/catalyst-command-production-redesign.md`. Its Shared Understanding
Contract was confirmed on 2026-08-29 and the redesign is ready for
implementation.

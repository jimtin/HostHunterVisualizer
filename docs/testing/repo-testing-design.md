# Repository Testing Design

Status: **CONFIRMED**  
Confirmed by: James Hinton  
Confirmed on: 2026-08-28

## Purpose

This document defines the testing and release contract for the public
`jimtin/HostHunterVisualizer` repository. HostHunter Visualizer is a locally
hosted, Dockerized DFIR interface that accepts immutable host observations,
stores them in PostgreSQL, and presents the active collection run as a
progressively updating host graph, accessible host list, and same-pane detail
inspector.

The initial product boundary includes host observations only. Process events,
process trees, timelines, EVTX parsing, uploads, and browser-controlled
collection are deliberate non-goals.

## Enforcement Model

This is a **gate-owned repository**.

- `precommit` is a fast, container-executed gate for static checks, secret
  scanning, and a deterministic unit smoke lane.
- `prepush` is a slim, container-executed gate covering secret scanning,
  dependency/static checks, type checking, critical integration journeys, and
  critical browser journeys.
- `verify:local` is the authoritative full local, containerized proof suite.
- The standalone laptop PR gate runs `verify:local` against the exact candidate
  SHA before merge or deployment.
- GitHub does not rerun tests or builds. It is source transport and review only.
- Hooks must be installed and verified active before the repository is treated
  as push-ready. Hooks and the laptop gate must never be bypassed.

## Required Test Layers

### Static and governance

The gate checks formatting, lint, TypeScript types, repository policy,
Markdown, YAML, shell, Dockerfile, Compose, and OpenAPI/schema validity where
those file types exist.

### Unit

Unit tests cover rendering utilities, validation, selectors, filters, state
machines, authentication/session helpers, projections, hashing/idempotency,
and data-access behavior at isolated seams.

- Hard repository threshold: at least 90% statements, branches, functions,
  and lines.
- Engineering target for new or materially changed logic: at least 95% across
  the same metrics.
- Thresholds may not be lowered or evaded with exclusions of runtime code.

### Integration

Integration tests use disposable PostgreSQL state and prove API authentication,
immutable ingest, atomic run activation/pruning, migrations, projections,
same-origin browser reads, and event-stream recovery. No test uses a live
provider or production service.

### Browser/E2E

Playwright proves every user action and critical state from the final behavior
contract. The browser lane covers authentication, empty and progressive data,
graph/list/keyboard selection, filtering, detail states, reconnection,
auth expiry, API failure, graph fallback, accessibility, hostile metadata,
responsive layout, and excluded controls.

Required viewport matrix:

- 360 x 740
- 430 x 932
- 768 x 1024
- 1024 x 768
- 1280 x 720
- 1440 x 900
- 1920 x 1080

### Build and security

The full gate creates the production build, starts the deployment image,
performs a container smoke test, scans the repository and dependencies, and
scans the runtime image. Required security lanes include Gitleaks, OSV Scanner,
Trivy filesystem/image scanning, and the package-manager dependency audit.

## Test Environment

- Host commands only orchestrate Docker/Compose and checked-in wrappers.
- Canonical lint, test, build, audit, and browser proof executes in containers.
- PostgreSQL is not published to the host.
- The application is published only on `127.0.0.1:4310` in local workflows.
- Tests use deterministic credentials, fixtures, isolated run IDs, and
  disposable database state.
- `E2E_BASE_URL` defaults to `http://127.0.0.1:4310`.
- `E2E_OPERATOR_PASSWORD` and `E2E_PRODUCER_TOKEN` are injected at runtime and
  must never be committed.
- External auth, analytics, telemetry, storage, and other live providers are
  not part of canonical validation.

## Long-running Lane Controls

Every long-running lane must have a hard timeout, stall detection or heartbeat,
readable logs, and machine-readable results where supported. Failure artifacts
are written beneath the ignored `artifacts/` directory and include coverage,
JUnit/JSON reports, Playwright traces, screenshots, videos, and container logs.
Generated evidence must not dirty tracked repository files.

## Database Proof

Schema changes are incomplete without committed migrations, compatible
application changes, fixtures, and tests. The full gate must prove a clean
database can be built from committed migrations alone. Releases use
expand-deploy-contract sequencing, and destructive or locking changes require
an explicit rollback plan and approval.

## Definition of Done

A change is complete only when its acceptance-ledger rows are verified by
focused evidence, all affected user actions are covered, the canonical local
container gate passes, the threat model is reconciled, required hooks are
active, and no critical/high security finding remains.

## Parallel Work Decision

The accepted first implementation uses independent API/data, web/interface,
and testing/documentation lanes with disjoint write ownership. The main agent
owns integration, security review, migration sequencing, exact-SHA validation,
and final reconciliation. If parallel workers are unavailable or unsafe, the
same ownership boundaries are executed sequentially.

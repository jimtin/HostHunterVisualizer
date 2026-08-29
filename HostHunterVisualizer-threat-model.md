# HostHunter Visualizer Threat Model

## 1. Summary

- `confirmed`: The supported deployment publishes only the application on host
  loopback; PostgreSQL remains on the private Compose network.
- `confirmed`: The general forensic endpoint accepts only authenticated,
  digest-bound JSON that passes the common envelope and a registered CIM event
  schema. Raw EVTX/XML and unregistered event types fail closed.
- `confirmed`: Accepted bytes are immutable and durable before the receipt is
  returned. Projection failures retain canonical evidence and use bounded
  retries, so a renderer or processor failure does not erase source evidence.
- `inferred`: The principal residual risks are theft of the producer/operator
  credentials, deliberate evidence poisoning by an authorized producer,
  resource exhaustion through valid high-volume events, and disclosure of
  sensitive command lines to an authenticated operator.
- `confirmed`: No unmitigated critical or high-priority path was identified for
  the documented local topology. The highest-value next control is structured,
  redacted audit logging for authentication, ingest conflicts, and terminal
  projection failures.

## 2. Scope and Method

In scope: `compose.yaml`, Dockerfiles, `apps/api`, `apps/web`, migrations,
`CIM_Specification`, `packages/contracts`, local hooks, validation scripts, and
testing inventories. Out of scope: the HostHunter collector implementation,
endpoint acquisition and EVTX decoding, external identity providers, remote or
multi-user deployment, and production incident response.

The system is a local, single-operator application. HostHunter activates a
collection run, submits canonical forensic JSON to one registered-event route,
and queries producer status. The application validates and durably stores the
event, then asynchronously builds event-specific read models. The browser reads
host and process projections using an operator session.

Confidence legend: `confirmed` means file evidence is cited; `inferred` means a
reasonable reading of that evidence; `unknown` means the repository does not
determine the fact.

## 3. System Model

### Runtime surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| HostHunter producer | Activates a run and submits decoded canonical evidence | Producer status, collection-run, host-observation, and general forensic-event APIs | `CIM_Specification/hosthunter-forensic-event-producer-v1.md`, `apps/api/src/app.ts` | confirmed |
| Fastify application | Authenticates, validates, stores, serves reads, and emits revisions | Port 3000 in containers; host loopback port 4310 | `compose.yaml`, `apps/api/src/app.ts` | confirmed |
| Event registry | Resolves event type/schema pairs and applies the common envelope plus CIM schema | `process.start/1.0.0` is the sole Phase 1 registration | `apps/api/src/forensic-event-registry.ts` | confirmed |
| PostgreSQL event store | Preserves immutable request bytes/JSON, processing state, projections, sessions, and revisions | Internal database network only | `migrations/001_initial.sql`, `migrations/002_forensic_events.sql`, `apps/api/src/postgres-store.ts` | confirmed |
| Projection worker | Claims pending events, correlates parent processes, retries failures, and emits revisions | Internal poller and database queue | `apps/api/src/app.ts`, `apps/api/src/postgres-store.ts` | confirmed |
| React/Cytoscape/ECharts UI | Shows host topology, process ancestry, start timeline, semantic list, and canonical evidence | Same-origin browser routes | `apps/web/src/components/HostGraph.tsx`, `apps/web/src/components/ProcessActivity.tsx` | confirmed |
| Local browser/operator | Authenticates and reads the active investigation | `http://127.0.0.1:4310` | `README.md`, `compose.yaml` | confirmed |

### Build and validation surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| Container build | Resolves runtime packages and compiled assets | Docker and package registries | Dockerfiles, `pnpm-lock.yaml` | confirmed |
| Local proof gate | Runs governance, static, coverage, integration, build, browser, demo, and security lanes | Docker daemon and repository tree | `scripts/verify-local.sh` | confirmed |
| Security scanners | Scan source, dependencies, and runtime image; generate an SBOM | Read-only source and local Docker socket | `scripts/security-scan.sh` | confirmed |
| Standalone laptop gate | Owns full exact-SHA proof before promotion | Local clone and Docker | `AGENTS.md`, testing design | confirmed |

### Development and test surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| Test Compose | Provides isolated database, app, unit, integration, and browser services | Private test network and aliases | `compose.test.yaml` | confirmed |
| Synthetic fixtures | Exercise three 4688 versions, correlation, failure, hostile metadata, and responsive UI | Test imports and HTTP helpers | `CIM_Specification/examples`, `tests/e2e` | confirmed |
| Demo producer | Loads synthetic hosts and a process start through real producer APIs | Explicit local wrapper | `apps/api/src/demo-producer.ts`, `scripts/load-demo.sh` | confirmed |
| Five-million benchmark | Creates and drops an isolated unlogged projection table | Test PostgreSQL only | `scripts/benchmark-5m.sh`, `scripts/benchmark-5m.sql` | confirmed |
| Repository hooks | Block commit and push on declared local checks | Git hook entrypoints | `.githooks`, `scripts/precommit.sh`, `scripts/prepush.sh` | confirmed |

## 4. Trust Boundaries

| Boundary | From -> To | Protections observed | Gaps | Evidence |
|---|---|---|---|---|
| TB-01 | Browser -> loopback application | Loopback bind, HttpOnly SameSite session cookie, expiry/hash, no-store, CSP, bounded login attempts | Shared password; plain HTTP is suitable only for loopback | `compose.yaml`, `apps/api/src/app.ts` |
| TB-02 | HostHunter -> producer APIs | Private network, bearer authentication, request digest, 256 KiB body limit, rate limit, path/body identity checks | A compromised authorized producer can submit plausible but false evidence | `compose.yaml`, `apps/api/src/app.ts` |
| TB-03 | Canonical JSON -> event registry | Common envelope and exact registered schema; additional properties rejected; raw/native fields rejected | Schema correctness cannot prove collection truth | `apps/api/src/forensic-event-registry.ts`, CIM schemas |
| TB-04 | Event store -> projection worker | Durable immutable receipt first, database claim/lease, retry cap, terminal failure state, preserved document | Valid poison events consume retry/diagnostic capacity | `migrations/002_forensic_events.sql`, `apps/api/src/postgres-store.ts` |
| TB-05 | Application -> PostgreSQL | Internal network, no host port, file secret, constraints, transactions, indexes | Docker administrators can inspect network, process, and volume | `compose.yaml`, migrations, store |
| TB-06 | Evidence/read models -> browser | Operator session, bounded read limit, React text rendering, CSP, semantic fallback | Command lines and evidence may contain sensitive user or path data | API read route, `ProcessActivity.tsx` |
| TB-07 | Host filesystem -> containers | Compose secrets, ignored secret files, read-only runtime, dropped capabilities | Host/Docker administrator remains privileged | `compose.yaml`, `.gitignore` |
| TB-08 | Registries -> build | Exact package versions, lockfile, audits, Trivy, OSV, SBOM | Base images use version tags rather than immutable digests | Dockerfiles, lockfile, security script |
| TB-09 | Demo/benchmark tooling -> test state | Explicit commands, synthetic identifiers, isolated Compose database, cleanup trap | Demo activation intentionally replaces the current visualizer mission | demo and benchmark scripts, README |

All boundaries are represented by AP-01 through AP-10. None is dismissed as
low relevance.

## 5. Assets

| Asset | Where it lives | Why it drives risk |
|---|---|---|
| Producer token | Compose secret mount | Possession permits run activation and forensic ingestion attempts |
| Operator password and session | Secret mount, cookie, hashed session row | Possession permits reading endpoint and forensic evidence |
| Database password and session secret | Compose secret mounts | Compromise permits database access or session-forgery attempts |
| Immutable canonical event bytes and JSON | `forensic_events` in PostgreSQL | They are the evidence record and may include sensitive process data |
| Process projections and correlations | `process_start_projections` in PostgreSQL | Integrity drives ancestry and timeline conclusions |
| Run receipts, active state, and tombstones | PostgreSQL volume | They prevent stale reactivation and scope the visible mission |
| Processing state and failure evidence | PostgreSQL volume | It exposes incomplete/failed interpretation without losing evidence |
| Source, lockfile, runtime images, and reports | Repository, Docker store, ignored artifacts | Their integrity supports build and promotion decisions |

## 6. Attacker Profile

Capabilities:

- `inferred`: A compromised authorized producer can submit authenticated,
  schema-valid but misleading events and sustain requests within rate limits.
- `inferred`: A local unprivileged user or malicious web page can attempt to
  reach loopback, guess the operator password, or induce browser requests.
- `inferred`: A dependency or registry compromise can target build-time or
  runtime code.
- `inferred`: A local Docker administrator can inspect containers, secrets,
  networks, and volumes.

Non-capabilities:

- `inferred`: An anonymous remote internet attacker cannot route to loopback or
  private Docker networks in the supported topology.
- `confirmed`: An operator session cannot authorize producer routes, and a
  producer token cannot authorize browser read APIs.
- `confirmed`: A client cannot make raw EVTX/XML executable; the route accepts
  JSON only and the registry rejects native/unregistered shapes.
- `inferred`: The attacker does not already control host root, the Docker
  daemon, or upstream signing infrastructure; those are privileged-host
  compromises.

## 7. Abuse Paths

| ID | Attacker goal | Path (entrypoint -> boundary -> asset) | Class | Likelihood | Impact | Priority | Existing controls | Evidence |
|---|---|---|---|---|---|---|---|---|
| AP-01 | Poison ancestry or timeline conclusions | Authorized event request -> TB-02/TB-03 -> immutable evidence and process projection | integrity, detection-evasion | low | high | medium | Private network, bearer, digest, exact schema/path identity, source identity uniqueness, immutable replay conflict | API, registry, migration, integration tests |
| AP-02 | Replace evidence by replaying an ID or source record | Replayed request -> TB-02 -> event store/run state | integrity, detection-evasion | low | high | medium | Byte digest, event and source uniqueness, active-run check, tombstones, transactional conflicts | store and integration tests |
| AP-03 | Exhaust storage or projection capacity with valid events | Authorized producer -> TB-02/TB-04/TB-05 -> database, queue, CPU, volume | availability | medium | medium | medium | 256 KiB limit, producer rate limit, single-event route, bounded claim batches, five-attempt retry cap, indexed queue | API, store, migration |
| AP-04 | Hide evidence by causing projector failure | Schema-valid edge case -> TB-04 -> read model | detection-evasion, availability | low | high | medium | Canonical document retained, explicit pending/retry/terminal states, failure evidence shown, lease recovery | store, UI, integration and E2E tests |
| AP-05 | Read sensitive command lines or endpoint data | Password/session attack -> TB-01/TB-06 -> evidence | exfiltration | low | high | medium | Loopback, login rate limit, constant-time password comparison, HttpOnly SameSite cookie, expiry, session-gated reads | API auth code and tests |
| AP-06 | Execute script through hostile evidence text | Canonical text -> TB-06 -> browser/operator | execution | low | high | medium | Exact schemas, React text nodes, JSON serialization, CSP, no HTML evaluation, hostile-data browser tests | schemas, UI, E2E tests |
| AP-07 | Copy or modify secrets/evidence through Docker administration | Docker daemon/filesystem -> TB-05/TB-07 -> secrets and database | access, exfiltration, integrity | low | high | medium | Database unexposed, read-only app, dropped capabilities, scoped secret mounts | Compose and security scripts |
| AP-08 | Execute compromised dependency or image code | Registry -> TB-08 -> build/runtime image | execution | low | high | medium | Exact package pins, lockfile, audits, source/image scans, SBOM, hooks, exact-SHA gate | Dockerfiles, lockfile, gate scripts |
| AP-09 | Exploit accidental LAN exposure of shared-password HTTP | Network client -> TB-01 -> session and evidence | access, exfiltration | low | high | medium | Loopback bind and documentation make broader exposure unsupported | Compose, README |
| AP-10 | Replace a live mission with synthetic tooling | Local operator -> TB-09 -> active run and projections | integrity | low | medium | low | Explicit commands, synthetic labels, isolated benchmark table, cleanup, documented demo replacement behavior | scripts, Compose, README |

AP-01/02/04/05/06/07/08/09 are low likelihood because the supported topology
requires prior local, credential, producer, Docker, or registry access. AP-03 is
medium because an authorized producer can sustain schema-valid load. Impacts are
high when forensic confidentiality or integrity is affected; bounded local
availability and explicit synthetic replacement are medium. Existing controls
reduce each priority below high for this deployment.

## 8. Recommended Mitigations

| Abuse path ID | Mitigation | Location (file/component/boundary) | Control type |
|---|---|---|---|
| AP-01, AP-02, AP-04, AP-05 | Emit structured, redacted audit events for failed authentication, rate limiting, run activation, event conflicts, retry exhaustion, and terminal projection failures | API logging and operator runbook | audit logging with redaction |
| AP-01, AP-05, AP-07 | Document and exercise rotation for producer token, operator password, session secret, and database password; invalidate sessions on rotation | bootstrap scripts and operator runbook | secret isolation and revocation |
| AP-03 | Define retained-session/storage quotas and volume-health warnings without deleting evidence from an active mission | persistence and operator runbook | quotas and fail-closed operations |
| AP-03, AP-04 | Add processing-lag and terminal-failure counters to a local operator diagnostics surface | projection worker and read API | audit/health monitoring |
| AP-08 | Pin runtime and test base images by digest and review SBOM/scan exceptions during exact-SHA promotion | Dockerfiles and laptop gate | dependency pinning and audit |
| AP-09 | Require TLS, `COOKIE_SECURE=true`, stronger identity, proxy/CSRF review, and a fresh threat model before non-loopback deployment | deployment configuration | authentication and transport protection |
| AP-05, AP-07 | Require full-disk encryption and protected backups when real forensic evidence is classified as sensitive | operator environment | data-at-rest protection |

## 9. Assumptions and Open Questions

- `user-confirmed`: Phase 1 is local, single-pane, Dockerized, and uses explicit
  host membership only; missing membership is Unknown and never inferred.
- `user-confirmed`: All forensic information types will use one registered-event
  endpoint, while run lifecycle, host observations, status, and browser reads
  remain separate endpoints.
- `user-confirmed`: HostHunter decodes native event data before sending it; the
  visualizer receives only correctly formatted source-neutral CIM JSON and must
  verify it against the common and named schemas.
- `user-confirmed`: Phase 1 supports Windows Security Event 4688 versions 0, 1,
  and 2 as `process.start/1.0.0`; collected evidence must remain visible.
- `user-confirmed`: Starting or stopping visualization does not end the active
  HostHunter mission; old visualizer sessions are pruned only on explicit new
  mission activation.
- `unvalidated`: The host uses full-disk encryption, protected backups, suitable
  login controls, and has no untrusted Docker administrators.
- `unvalidated`: Only approved HostHunter and visualizer containers join the
  producer network.
- `unvalidated`: Evidence classification, retention limits, credential rotation,
  backup, and recovery requirements for real investigations remain undecided.
- `unvalidated`: No reverse proxy, forwarding rule, extension, or local malware
  changes the loopback boundary. AP-09 becomes high priority if this is false.
- No new ranking question blocks the confirmed local Phase 1 implementation.
  The unvalidated operational assumptions must be resolved before regulated
  evidence is stored or the application is exposed beyond loopback.

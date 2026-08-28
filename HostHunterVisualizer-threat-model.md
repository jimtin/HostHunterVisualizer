# HostHunter Visualizer Threat Model

## 1. Summary

- `confirmed`: The supported deployment limits the browser to host loopback,
  keeps PostgreSQL unexposed, and accepts producer traffic on a private Docker
  network.
- `confirmed`: Producer writes require a bearer token, byte digest, schema and
  identity validation, bounded request size, and immutable/idempotent storage;
  browser reads require a separate operator session.
- `inferred`: Credential theft, a compromised authorized producer, local Docker
  administration, and dependency supply-chain compromise are the principal
  residual risks.
- `confirmed`: No unmitigated critical or high-priority path was identified for
  the documented local topology. The posture is acceptable with medium-priority
  operational hardening.
- `inferred`: The most valuable next mitigation is redacted security audit
  logging combined with a documented credential-rotation procedure.

## 2. Scope and Method

In scope: `compose.yaml`, all Dockerfiles, `apps/api`, `apps/web`, `migrations`,
`packages/contracts`, local hooks, validation scripts, and testing inventories.
Out of scope: HostHunter collection implementation, endpoint acquisition,
external identity providers, remote deployment, multi-user authorization,
process timelines, and production incident response.

The system is a local, single-operator web application. One service is published
on host loopback; its PostgreSQL dependency has no host port; producer writes
arrive on a separate external Docker network. The review traced attacker goals
through ingress, authorization, parsing, persistence, rendering, container,
dependency, and operator surfaces.

Confidence legend: `confirmed` means file evidence is cited; `inferred` means a
reasonable reading of that evidence; `unknown` means the repository does not
determine the fact.

## 3. System Model

### Runtime surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| HostHunter producer | Activates one run and sends immutable observations | Producer HTTP API on private network | `compose.yaml`, API routes | confirmed |
| Fastify application | Authenticates, validates, persists, serves UI/API and emits revisions | Port 3000 in containers; host loopback 4310 | `compose.yaml`, `apps/api/src/app.ts` | confirmed |
| PostgreSQL | Stores receipts, runs, raw observations, projections, sessions and revisions | Internal database network only | `compose.yaml`, `migrations/001_initial.sql` | confirmed |
| React/Cytoscape UI | Shows active host graph, list and same-pane details | Same-origin browser routes | `apps/web`, `Dockerfile` | confirmed |
| Local browser/operator | Authenticates and reads active investigation | `http://127.0.0.1:4310` | `README.md`, `compose.yaml` | confirmed |

### Build and validation surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| Container build | Resolves runtime, packages and compiled assets | Docker and package registries | Dockerfiles, `pnpm-lock.yaml` | confirmed |
| Local proof gate | Runs static, coverage, integration, browser, build and security lanes | Docker daemon and repository tree | `scripts/verify-local.sh` | confirmed |
| Security scanners | Scan source, lockfile and runtime image; generate SBOM | Read-only source and local Docker socket | `scripts/security-scan.sh` | confirmed |
| Standalone laptop gate | Owns full exact-SHA proof before promotion | Local clone and Docker | `AGENTS.md`, testing design | confirmed |

### Development and test surfaces

| Component | Role | Entrypoints | Evidence | Confidence |
|---|---|---|---|---|
| Test Compose | Provides isolated database, app and browser | Private test networks and aliases | `compose.test.yaml` | confirmed |
| Synthetic fixtures | Exercise complete, partial and hostile metadata states | Test imports and HTTP helpers | `packages/contracts/examples`, `tests/e2e` | confirmed |
| Repository hooks | Block commit and push on declared local checks | Git hook entrypoints | `.githooks`, `scripts/precommit.sh`, `scripts/prepush.sh` | confirmed |
| GitHub | Hosts public source without rerunning proof | Git over HTTPS/SSH | Testing design | confirmed |

## 4. Trust Boundaries

| Boundary | From -> To | Protections observed | Gaps | Evidence |
|---|---|---|---|---|
| TB-01 | Browser -> loopback app | Loopback bind, HttpOnly SameSite cookie, session expiry/hash, no-store, CSP, login bound | Shared password; HTTP is suitable only for loopback | `compose.yaml`, `apps/api/src/app.ts` |
| TB-02 | Producer -> app | Private network, bearer check, SHA-256, schema/identity checks, 256 KiB limit, rate bound | Authorized compromised producer can still lie | `compose.yaml`, `apps/api/src/app.ts` |
| TB-03 | App -> PostgreSQL | Internal network, no host port, file secret, constraints and transactions | Docker admin can inspect network and volume | `compose.yaml`, migration and store |
| TB-04 | Host filesystem -> containers | Compose secrets, ignored `.secrets`, read-only app, dropped capabilities | Host/Docker administrator remains privileged | `compose.yaml`, `.gitignore` |
| TB-05 | Registries -> build | Version pins, lockfile, audits, Trivy, OSV and SBOM | Image tags are not digest-pinned | Dockerfiles, lockfile, security script |
| TB-06 | Host metadata -> browser | Schema bounds, React text rendering, CSP, hostile-data tests | Valid authorized volume can grow storage | Contract schemas, web code and E2E tests |

All six boundaries are represented by AP-01 through AP-08. No boundary is
dismissed as irrelevant.

## 5. Assets

| Asset | Where it lives | Why it drives risk |
|---|---|---|
| Producer token | Compose secret mount | Possession permits activation and ingestion attempts |
| Operator password and session | Secret mount, cookie and hashed session row | Possession permits viewing host details |
| Database password and session secret | Compose secret mounts | Compromise permits database access or session forgery attempts |
| Raw observations and projections | PostgreSQL volume | They may reveal endpoint, OS, network and membership information |
| Run receipts and tombstones | PostgreSQL volume | They prevent replay and drive the current investigation |
| Source, lockfile and runtime image | Repository and local Docker store | Compromise affects later builds and deployments |
| Validation reports and SBOM | Ignored local artifacts | Integrity supports the promotion decision |

## 6. Attacker Profile

Capabilities:

- `inferred`: A compromised producer can send arbitrary bytes and authenticated
  but misleading metadata within contract limits.
- `inferred`: A local unprivileged user or malicious web page can try to reach
  loopback, guess the password, or induce browser requests.
- `inferred`: A registry or dependency compromise can target build-time or
  runtime code.
- `inferred`: A local Docker administrator can inspect containers, secrets,
  networks, and volumes.

Non-capabilities:

- `inferred`: An anonymous remote internet attacker cannot route to loopback or
  private Docker networks in the supported topology.
- `confirmed`: An operator session cannot call producer routes, and a producer
  token cannot authorize browser read APIs.
- `inferred`: The attacker does not already control host root, the Docker daemon,
  or upstream signing infrastructure; those are privileged-host compromises.

## 7. Abuse Paths

| ID | Attacker goal | Path (entrypoint -> boundary -> asset) | Class | Likelihood | Impact | Priority | Existing controls | Evidence |
|---|---|---|---|---|---|---|---|---|
| AP-01 | Poison the active investigation with fabricated data | Producer API -> TB-02 -> observations and projections | integrity | low | high | medium | Private network, bearer, digest, schemas, identities, idempotency, tombstones, rate bound | Compose, API, migration, integration tests |
| AP-02 | Read collected host inventory | Login/session -> TB-01 -> host observations | exfiltration | low | high | medium | Loopback, five-per-minute login bound, constant-time comparison, HttpOnly SameSite cookie, hashed expiring session | API auth code and tests |
| AP-03 | Execute script through hostile host metadata | Observation -> TB-06 -> browser/operator | execution | low | high | medium | Bounded schemas, React text rendering, same-origin CSP, no HTML interpretation, hostile-metadata E2E | Contracts, web code and tests |
| AP-04 | Exhaust application or database resources | Producer/SSE -> TB-02 or TB-01 -> service and volume | availability | medium | medium | medium | Body and producer bounds, loopback/private reachability, container CPU/memory/PID limits, reconnect handling | Compose, API and resilience E2E |
| AP-05 | Copy or modify secrets and evidence through Docker administration | Docker daemon/filesystem -> TB-04 or TB-03 -> secrets and database | access | low | high | medium | Database unexposed, app read-only, capabilities dropped, scan socket transient | Compose and security scripts |
| AP-06 | Reactivate stale evidence or replace an immutable event | Replayed request -> TB-02 -> receipts and projections | detection-evasion | low | high | medium | Digests, immutable IDs, conflicts, start ordering, active-run check, transactions and tombstones | Store, migration and integration tests |
| AP-07 | Execute compromised dependency or image code | Registry -> TB-05 -> build/runtime image | execution | low | high | medium | Version pins, lockfile, audits, source/image scans, SBOM, hooks, exact-SHA proof | Dockerfiles, lockfile and gate scripts |
| AP-08 | Exploit accidental LAN exposure and insecure shared-password HTTP | Network client -> TB-01 -> operator session and observations | access | low | high | medium | Loopback bind and documentation explicitly make wider exposure unsupported | Compose, README and security policy |

Likelihood is low for AP-01/02/03/05/06/07/08 because the documented topology
requires prior local, credential, producer, registry, or configuration access.
AP-04 is medium because an authorized producer or local client can sustain load.
Impact is high where evidence confidentiality or integrity is affected and medium
for bounded local availability loss. Existing controls reduce all priorities
below high for the supported deployment.

## 8. Recommended Mitigations

| Abuse path ID | Mitigation | Location | Control type |
|---|---|---|---|
| AP-01, AP-02, AP-06 | Emit structured, redacted events for failed auth, rate limiting, run activation, stale/conflicting ingest and persistence errors | API logging and operator runbook | Detective |
| AP-01, AP-02, AP-05 | Document and exercise rotation for producer token, operator password, session secret and database password; invalidate sessions | Bootstrap script and operator runbook | Preventive |
| AP-04 | Define observation retention/storage quotas, volume-health warnings and safe backup/deletion semantics | Persistence and operator runbook | Preventive and recovery |
| AP-04 | Add an explicit concurrent-SSE limit and cleanup test | SSE route and integration tests | Preventive |
| AP-07 | Pin deployable base images by digest and review SBOM plus scan exceptions during exact-SHA promotion | Dockerfiles and release gate | Preventive |
| AP-08 | Require TLS, `COOKIE_SECURE=true`, stronger identity, proxy/CSRF review and a fresh threat model before non-loopback use | Deployment configuration | Preventive |
| AP-02, AP-05 | Require host full-disk encryption and protected backups when collected metadata is classified as sensitive | Operator environment | Preventive |

## 9. Assumptions and Open Questions

- `user-confirmed`: Phase 1 is local, single-pane, Dockerized, and displays
  explicit membership only; missing membership is Unknown and never inferred.
- `user-confirmed`: HostHunter source evidence is not pruned. Only older
  visualizer sessions are deleted after successful new-run activation.
- `user-corrected`: The initial interface focuses on host machine details from
  the CIM specification, not process timelines or visualizer operational data.
- `unvalidated`: The host uses full-disk encryption, protected backups, suitable
  login controls, and has no untrusted Docker administrators.
- `unvalidated`: Only approved HostHunter and visualizer containers join the
  external producer network.
- `unvalidated`: The operator's classification, retention, rotation, backup and
  recovery requirements for real host metadata remain undecided.
- `unvalidated`: No reverse proxy, forwarding rule, extension or local malware
  changes the loopback boundary. AP-08 becomes high priority if this is false.
- No new questions were required for the local development release. The
  unvalidated operational assumptions must be resolved before regulated evidence
  is stored or the application is exposed beyond loopback.

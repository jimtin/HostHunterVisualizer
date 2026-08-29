# HostHunter Visualizer

HostHunter Visualizer is a local, Dockerized investigation surface for
canonical forensic information collected by HostHunter. It renders one node
per endpoint, explicit host facts, and a bounded process-start investigation
workspace for normalized Windows Security Event 4688 evidence.

The visualizer never guesses domain membership. Missing membership is shown
as `Unknown`.

## Current capability

- authenticated, idempotent HostHunter producer API;
- PostgreSQL-backed collection runs, immutable observations, and projections;
- an explicit collection-run activation resets the active investigation and
  atomically removes older visualizer-derived sessions;
- a progressive Cytoscape.js host map with a synchronized semantic host list;
- one-selection host details, search, filters, responsive layouts, and
  accessible keyboard navigation;
- one registered source-neutral forensic event boundary, initially
  `process.start/1.0.0` normalized by HostHunter from Security 4688 v0/v1/v2;
- durable asynchronous process projection, disclosed ancestry quality,
  circular process nodes, a start timeline, filters, semantic results, and
  complete canonical JSON evidence;
- localhost-only browser publication and a separate Docker-private producer
  network.

Process-stop and duration semantics, raw EVTX/XML/native decoding, remote
access, endpoint control, and saved investigation history are deferred.

## Start locally

Requirements: Docker Engine with Docker Compose and OpenSSL.

```sh
./scripts/up.sh
```

Open <http://127.0.0.1:4310> and sign in with the generated local operator
password from `.secrets/operator_password`. The startup script does not print
that password into captured lifecycle logs.

The write-only HostHunter token is stored locally at
`.secrets/producer_token`. Do not commit or log it. The HostHunter controller
must join the external `hh-visualizer-producer` Docker network and address the
service as `http://hosthunter-visualizer:3000`.

To load two synthetic CIM hosts and one process start through the real producer
API and see both investigation views immediately, run:

```sh
./scripts/load-demo.sh
```

This explicitly creates a new demo mission, so the visualizer atomically
removes its previous mission. It never changes HostHunter evidence or source
data.

Stop the application without deleting its database volume:

```sh
./scripts/down.sh
```

## Producer contract

The authoritative versioned OpenAPI, JSON Schema, and synthetic fixtures live
in the repository-root `CIM_Specification`. `packages/contracts` contains only
the shared TypeScript browser/read-model types.

1. Prove authenticated compatibility and read the active run with
   `GET /api/v1/producer/status`.
2. Activate a run with
   `PUT /api/v1/collection-runs/{collection_run_id}`.
3. Send immutable observations with
   `PUT /api/v1/collection-runs/{collection_run_id}/host-observations/{event_id}`.
4. Send registered canonical forensic events with
   `PUT /api/v1/collection-runs/{collection_run_id}/events/{event_id}`.
5. Authenticate with the producer-scoped bearer token.
6. Send `X-HostHunter-Content-SHA256`, the lower-case SHA-256 digest of the
   exact UTF-8 request bytes.

HostHunter must perform all source decoding before delivery. The visualizer
validates the submitted JSON against the common envelope and registered event
schema; it does not decode EVTX, XML, hexadecimal PIDs, native token values, or
arbitrary native field bags.

HostHunter records observations before delivery. Visualizer unavailability
must never discard or alter HostHunter evidence.

## Validation

All canonical proof runs locally in containers:

```sh
pnpm verify:local
```

Install and verify the repository hooks:

```sh
pnpm hooks:install
pnpm hooks:verify
```

This repository uses the gate-owned model. Developer pre-push runs only the
declared slim lanes; the standalone laptop gate owns full exact-SHA proof.
GitHub does not rerun the local test suite.

See [the testing design](docs/testing/repo-testing-design.md) and
[critical paths](docs/testing/critical-path-inventory.md).

## Security

The application binds only to loopback. PostgreSQL publishes no host port.
Host metadata is untrusted and rendered as inert text. Report security issues
according to [SECURITY.md](SECURITY.md).

## License

MIT

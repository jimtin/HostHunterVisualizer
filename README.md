# HostHunter Visualizer

HostHunter Visualizer is a local, Dockerized investigation surface for host
metadata collected by HostHunter. Phase 1 renders one node per endpoint and
shows only explicit CIM observations: identity, domain or workgroup,
operating system, hardware, network, collection status, time, and provenance.

The visualizer never guesses domain membership. Missing membership is shown
as `Unknown`.

## Phase 1

- authenticated, idempotent HostHunter producer API;
- PostgreSQL-backed collection runs, immutable observations, and projections;
- an explicit collection-run activation resets the active investigation and
  atomically removes older visualizer-derived sessions;
- a progressive Cytoscape.js host map with a synchronized semantic host list;
- one-selection host details, search, filters, responsive layouts, and
  accessible keyboard navigation;
- localhost-only browser publication and a separate Docker-private producer
  network.

Process events, process trees, duration timelines, ECharts, raw EVTX parsing,
remote access, and saved investigation history are intentionally deferred.

## Start locally

Requirements: Docker Engine with Docker Compose and OpenSSL.

```sh
./scripts/up.sh
```

The bootstrap prints the generated local operator password. Open
<http://127.0.0.1:4310> and sign in with that password.

The write-only HostHunter token is stored locally at
`.secrets/producer_token`. Do not commit or log it. The HostHunter controller
must join the external `hh-visualizer-producer` Docker network and address the
service as `http://hosthunter-visualizer:3000`.

Stop the application without deleting its database volume:

```sh
./scripts/down.sh
```

## Producer contract

The versioned OpenAPI and JSON Schema files live in `packages/contracts` and
are mirrored from HostHunter's `CIM_Specification`.

1. Activate a run with
   `PUT /api/v1/collection-runs/{collection_run_id}`.
2. Send immutable observations with
   `PUT /api/v1/collection-runs/{collection_run_id}/host-observations/{event_id}`.
3. Authenticate with the write-only bearer token.
4. Send `X-HostHunter-Content-SHA256`, the lower-case SHA-256 digest of the
   exact UTF-8 request bytes.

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

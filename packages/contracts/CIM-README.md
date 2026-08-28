# HostHunter Target Host Details Specification

Status: CONFIRMED PRODUCT CONTRACT; IMPLEMENTATION NOT STARTED

Contract version: `1.0.0-draft.1`

ECS baseline: `9.5.0` (checked against the current Elastic field reference on
2026-08-28)

This folder is the shared, implementation-neutral contract for target-host
details collected by HostHunter and consumed by the HostHunter visualizer.
HostHunter and visualizer agents must use these files rather than inventing a
second field model.

## Normative files

- [Host-details ECS mapping](host-details-ecs-v1.md) defines semantics,
  collection behavior, identity, security boundaries, and field sources.
- [JSON Schema](schemas/host-details-observation.v1.schema.json) defines the
  accepted versioned observation document.
- [Collection-run schema](schemas/collection-run.v1.schema.json) defines the
  explicit start/reset signal. A visualizer or PostgreSQL restart does not
  imply a new collection run.
- [OpenAPI contract](openapi/host-details-ingest.v1.openapi.yaml) defines the
  authenticated idempotent collection-run and host-observation boundaries.
- [Complete Windows example](examples/windows-complete.v1.json) and
  [partial Linux example](examples/linux-partial.v1.json) are synthetic,
  non-production fixtures.

If prose and a machine-readable file disagree, the JSON Schema controls the
payload shape and the OpenAPI document controls HTTP behavior. Such a conflict
is a contract defect and must be fixed before implementation.

## Confirmed product decisions

1. The public cmdlet is named `Get-TargetHostDetails`.
2. `Set-HHTarget` collects host details after authenticated validation on first
   onboarding. Missing fields do not prevent a usable target from being saved.
3. `Get-TargetHostDetails` always performs a fresh collection. With no `-Name`
   it collects every active target; `-Name` selects one to eight saved targets.
4. HostHunter preserves an opaque endpoint ID across hostname/address changes
   and removal/re-addition when protected native identity evidence matches.
   Ambiguous evidence never merges endpoints.
5. All controller-to-managed-host contact continues through the private
   `Invoke-HHManagedHostOperation` engine and its sole SSH adapter. The new
   semantic operation is `GetHostDetails`.
6. The visualizer is an internal Docker component, not a managed host. Its
   private producer API uses the separately approved Docker-private producer
   network and does not create another endpoint transport.
7. HostHunter records a valid complete or partial observation before API
   delivery. Visualizer unavailability cannot change the target or collection
   verdict, discard evidence, or cause an in-command retry loop.

## Deliberate exclusions

The contract contains no password, private key, SSH host-key fingerprint,
credential-storage state, current username, command text, raw audit artifact,
SQLite key/anchor, PostgreSQL detail, browser state, process event, continuous
monitoring data, connection duration, failure counter, or retry schedule.

The current HostHunter release still exports eleven cmdlets. This folder is a
design artifact and does not itself add the twelfth cmdlet, database migration,
container service, API, or runtime behavior.

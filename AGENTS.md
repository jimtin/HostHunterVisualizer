# Repository Agent Contract

## Product boundary

- Phase 1 accepts and displays versioned HostHunter CIM host observations.
- Domain or workgroup values are explicit observations. Missing membership is
  `Unknown` and must never be inferred.
- A unified forensic-record endpoint accepts registered, canonical HostHunter
  CIM JSON. The first registered type is `process.start/1.0.0`, normalized by
  HostHunter from Windows Security Event 4688 versions 0, 1, and 2.
- Raw EVTX/XML, native-field decoding, browser collection controls, remote
  access, and saved history remain out of scope.
- HostHunter source evidence is never modified or deleted by this repository.

## Canonical proof

- All validation executes locally in containers.
- `pnpm verify:local` is the only authoritative full verification command.
- Unit coverage must remain at least 90% for statements, branches, functions,
  and lines. New or materially changed logic targets at least 95%.
- Critical paths require integration tests. Every user action and state requires
  Playwright coverage plus responsive visual evidence.
- Run `$test-readiness-preflight` before the expensive full gate.

## Enforcement model

- This is a gate-owned repository.
- `pnpm precommit` is the fast containerized commit gate.
- `pnpm prepush` runs the declared slim local lanes. Do not run the full gate
  manually before push; the standalone laptop gate owns full exact-SHA proof.
- `pnpm hooks:install` installs the checked-in hooks and `pnpm hooks:verify`
  proves they are active. Never bypass a hook or gate.
- GitHub is source transport. It does not rerun local validation.

## Security and data

- Run `scripts/secret-scan.sh` before every push and complete a changed-scope
  `$security-threat-model` before publication.
- Never commit `.env`, `.secrets`, host inventory, credentials, screenshots
  containing real host data, or generated evidence.
- Tests use deterministic synthetic CIM fixtures and local PostgreSQL only.
  Live providers and managed endpoints are non-canonical and opt-in.
- PostgreSQL migrations, dependent code, fixtures, and tests ship together.
  A clean database must build from committed migrations alone.

## Working rules

- Maintain `docs/acceptance-ledger.md` and `docs/test-ledger.md` during changes.
- Add focused tests with each logic/UI slice before proceeding.
- Use `apply_patch` for edits, preserve unrelated work, and do not lower gates.
- Generated artifacts belong under ignored `artifacts/`, `coverage/`,
  `playwright-report/`, or `test-results/` paths.

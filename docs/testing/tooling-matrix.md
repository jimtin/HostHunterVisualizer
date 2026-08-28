# Tooling Matrix

| Tool | Purpose | Layer | Execution location | Authoritative command or owner |
|---|---|---|---|---|
| Docker Compose | Isolated app, database, migration, and test orchestration | All | Host-orchestrated; work in containers | `pnpm verify:local` wrapper |
| TypeScript | Static type safety | Static | Container | `pnpm typecheck` through repo wrapper |
| Biome | TypeScript/JSON lint and formatting | Static | Container | `pnpm check:static` through repo wrapper |
| Vitest | Unit and integration runner | Unit/integration | Container | `pnpm test:unit`, `pnpm test:integration` through wrappers |
| V8 coverage | Coverage measurement and thresholds | Unit | Container | Enforced by Vitest config: >=90% all metrics |
| Playwright 1.62.1 | Browser journeys, screenshots, traces | E2E | Playwright container | `pnpm test:e2e` through repo wrapper |
| axe-core Playwright 4.13.0 | Automated accessibility assertions | E2E | Playwright container | Invoked by Playwright helpers/specs |
| PostgreSQL migration runner | Clean-schema and upgrade proof | Integration | Disposable database container | Migration/check service in Compose |
| Ajv/OpenAPI validation | CIM JSON Schema and API-contract validation | Static/integration | Container | Contract package verification |
| Gitleaks 8.30.1 | Repository secret scan | Security | Container, repo mounted read-only | Pre-commit, pre-push, and full gate |
| OSV Scanner 2.5.1 | Dependency vulnerability scan | Security | Container | Pre-push and full gate |
| package-manager audit | Node dependency audit | Security | Container | Pre-push and full gate |
| Trivy 0.74.0 filesystem | Repository and configuration scan | Security | Container | Full gate |
| Trivy 0.74.0 image | Production-image vulnerability scan | Security/build | Container | Full gate after image build |
| markdownlint-cli2 | Markdown validation | Static | Container | Full/static gate |
| yamllint | YAML validation | Static | Container | Full/static gate |
| ShellCheck | Shell script validation | Static | Container | Full/static gate |
| Hadolint | Dockerfile validation | Static | Container | Full/static gate |
| editorconfig-checker 3.11.1 | Repository formatting policy | Static | Dedicated governance container | Full/static gate |

## Canonical Commands

- Full local container proof: `pnpm verify:local`
- Fast commit gate: `pnpm precommit`
- Slim gate-owned push gate: `pnpm prepush`
- Hook installation and activation proof: `pnpm hooks:install` and
  `pnpm hooks:verify`

These host-visible commands are orchestration entrypoints only. Their checked-in
scripts must execute validation inside containers. GitHub must not duplicate
these gates.

## Policy

- Unit coverage hard gate: >=90% statements, branches, functions, and lines.
- Changed-scope engineering target: >=95% for new/materially changed logic.
- Critical integration and browser journeys are mandatory.
- No canonical test may depend on live provider state.
- Dependency versions are exact, stable pins and are reviewed together with
  lockfile and compatible container/browser versions.

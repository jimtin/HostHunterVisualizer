# Forensic Event Test Readiness

Date: 2026-08-29
Verdict: **READY FOR CANONICAL CONTAINER GATE**

## Blockers Found And Fixed

- The first web coverage run passed every test but reported 87.87% branch
  coverage. This was classified as a changed-code gap. Focused date-filter,
  graph/timeline callback, cleanup, API error, pending-refresh, and renderer
  tests raised the web suite above every 90% threshold.
- The process browser journey used an ambiguous text locator because the same
  process name correctly appeared in the list, path, command line, and JSON.
  The locator now targets the semantic process button.
- Accepted events could briefly remain pending when the Processes tab opened.
  The component now performs bounded one-second refreshes only while pending or
  retrying work exists.
- Visual inspection found the compact detail sheet's process content shifted
  left at 360px. Minimum-width containment was added, along with an explicit
  Process activity viewport-bound assertion.

## Focused Evidence

- API unit: 36 passing; 94.17% statements, 90.87% branches, 91.17% functions,
  and 96.65% lines.
- Web unit: 54 passing; 95.58% statements, 91.26% branches, 94.50% functions,
  and 97.77% lines. `ProcessActivity.tsx` is 97.05%, 94.66%, 95.23%, and
  97.64% respectively.
- PostgreSQL integration: six focused migration, receipt, replay, conflict,
  restart, retry, terminal-evidence, lease-recovery, and correlation tests
  passed before preflight.
- Browser: E2E-21/22/23 passed against the production container. The process
  workspace passed all seven viewports, WCAG A/AA checks, page overflow, and
  explicit region containment.
- Performance: exactly 5,000,000 projections across 25 hosts; the indexed
  bounded 201-row query completed in 0.340 ms.
- Threat model: report contract passes with no unmitigated critical/high path
  for the supported loopback deployment.

## Remaining Gate

The authoritative `pnpm verify:local` run is green. It rebuilt and passed the
complete containerized static, unit, integration, production, 22-journey
browser, demo-producer, dependency, secret, filesystem, and runtime-image lanes;
the SBOM was regenerated. The repo-owned cleanup trap removed test containers
and volumes without touching unrelated Docker data.

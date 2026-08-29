#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.test.yaml")
mkdir -p "$repo_root/artifacts"

cleanup() {
  "${compose[@]}" down --volumes --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM
cleanup

runner="$repo_root/scripts/run-bounded.sh"
"$runner" 1200 "validation image build" "${compose[@]}" build
"$runner" 600 "governance" "$repo_root/scripts/governance-check.sh"
"$runner" 600 "static" "${compose[@]}" run --rm static
"$runner" 900 "unit coverage" "${compose[@]}" run --rm unit
"$runner" 900 "integration" "${compose[@]}" run --rm integration
"$runner" 900 "production build" "${compose[@]}" run --rm build
"$runner" 600 "application startup" "${compose[@]}" up -d database app
"$runner" 1800 "browser journeys" "${compose[@]}" run --rm e2e
"$runner" 600 "demo producer journey" "${compose[@]}" run --rm demo-producer
"$runner" 1800 "security scans" "$repo_root/scripts/security-scan.sh"

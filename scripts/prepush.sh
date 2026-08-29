#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.test.yaml")
cleanup() {
  "${compose[@]}" down --volumes --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM
cleanup
runner="$repo_root/scripts/run-bounded.sh"
"$runner" 1200 "pre-push image build" "${compose[@]}" build static integration app demo-producer e2e
"$runner" 600 "pre-push static" "${compose[@]}" run --rm static
"$runner" 600 "pre-push governance" "$repo_root/scripts/governance-check.sh"
"$runner" 900 "pre-push integration" "${compose[@]}" run --rm integration
"$runner" 600 "pre-push application startup" "${compose[@]}" up -d database app
"$runner" 1200 "pre-push critical browser journeys" "${compose[@]}" run --rm e2e pnpm --filter @hosthunter/e2e test:critical
"$runner" 600 "pre-push demo producer journey" "${compose[@]}" run --rm demo-producer
"$runner" 600 "pre-push secret scan" "$repo_root/scripts/secret-scan.sh"

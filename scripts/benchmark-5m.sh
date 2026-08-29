#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.test.yaml")
artifact_dir="$repo_root/artifacts/performance"
mkdir -p "$artifact_dir"

cleanup() {
  "${compose[@]}" down --volumes --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM
cleanup

"${compose[@]}" up -d database
"${compose[@]}" run --rm integration pnpm --filter @hosthunter/api exec tsx src/migrate.ts
"${compose[@]}" exec -T database psql \
  --username test_owner \
  --dbname hosthunter_visualizer_test \
  --file - <"$repo_root/scripts/benchmark-5m.sql" | tee "$artifact_dir/benchmark-5m.txt"

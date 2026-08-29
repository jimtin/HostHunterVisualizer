#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
compose=(docker compose --project-directory "$repo_root" -f "$repo_root/compose.yaml")

"$repo_root/scripts/bootstrap-secrets.sh" >/dev/null
network_name="${HH_VISUALIZER_PRODUCER_NETWORK:-hh-visualizer-producer}"
docker network inspect "$network_name" >/dev/null 2>&1 || docker network create --internal "$network_name" >/dev/null
"${compose[@]}" up --build -d --wait --wait-timeout 120 app
"${compose[@]}" --profile demo run --rm demo-producer

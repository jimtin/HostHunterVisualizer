#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
network_name="${HH_VISUALIZER_PRODUCER_NETWORK:-hh-visualizer-producer}"

"$repo_root/scripts/bootstrap-secrets.sh" >/dev/null
docker network inspect "$network_name" >/dev/null 2>&1 || docker network create --internal "$network_name" >/dev/null
docker compose --project-directory "$repo_root" -f "$repo_root/compose.yaml" up --build -d \
  --wait --wait-timeout 120
docker compose --project-directory "$repo_root" -f "$repo_root/compose.yaml" ps

#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
trivy_cache="${TRIVY_CACHE_VOLUME:-hosthunter-visualizer-trivy-cache}"
mkdir -p "$repo_root/artifacts/security"
"$repo_root/scripts/secret-scan.sh"
docker build --target test -t hosthunter-visualizer-test:security "$repo_root"
docker run --rm hosthunter-visualizer-test:security pnpm audit --prod --audit-level high
docker run --rm -v "$repo_root:/src:ro" ghcr.io/google/osv-scanner:v2.5.1 scan --lockfile=/src/pnpm-lock.yaml
docker run --rm -v "$trivy_cache:/root/.cache/trivy" -v "$repo_root:/repo:ro" aquasec/trivy:0.74.0 fs --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed /repo
docker build --target runtime -t hosthunter-visualizer:scan "$repo_root"
docker run --rm -v "$trivy_cache:/root/.cache/trivy" -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.74.0 image --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed hosthunter-visualizer:scan
docker run --rm -v "$trivy_cache:/root/.cache/trivy" -v /var/run/docker.sock:/var/run/docker.sock -v "$repo_root/artifacts/security:/artifacts" aquasec/trivy:0.74.0 image --format cyclonedx --output /artifacts/sbom.cdx.json hosthunter-visualizer:scan

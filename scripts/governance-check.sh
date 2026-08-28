#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
governance_image="hosthunter-visualizer-governance:local"
container_files=()
while IFS= read -r file; do
  container_files+=("/mnt/${file#"$repo_root"/}")
done < <(find "$repo_root/scripts" -maxdepth 1 -type f -name "*.sh" -print | sort)
container_files+=(/mnt/.githooks/pre-commit /mnt/.githooks/pre-push)
docker run --rm -v "$repo_root:/mnt:ro" koalaman/shellcheck:v0.11.0 "${container_files[@]}"
docker build --tag "$governance_image" --file "$repo_root/Dockerfile.governance" "$repo_root"
docker run --rm -v "$repo_root:/check:ro" -w /check "$governance_image" \
  editorconfig-checker -exclude '(^|/)(artifacts|coverage|dist|node_modules|playwright-report|test-results)(/|$)'
docker run --rm -v "$repo_root:/data:ro" "$governance_image" \
  yamllint -c /data/.yamllint.yaml /data/compose.yaml /data/compose.test.yaml
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile"
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile.e2e"
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile.governance"

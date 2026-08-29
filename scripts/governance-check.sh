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
docker run --rm -v "$repo_root:/check:ro" -w /check "$governance_image" python -c '
import json
from pathlib import Path
import yaml

root = Path("CIM_Specification")
for path in sorted(root.rglob("*.json")):
    json.loads(path.read_text(encoding="utf-8"))
for path in sorted(root.rglob("*.yaml")):
    yaml.safe_load(path.read_text(encoding="utf-8"))
'
contract_pairs=(
  'README.md:CIM-README.md'
  'host-details-ecs-v1.md:host-details-ecs-v1.md'
  'openapi/host-details-ingest.v1.openapi.yaml:openapi/host-details-ingest.v1.openapi.yaml'
  'schemas/collection-run.v1.schema.json:schemas/collection-run.v1.schema.json'
  'schemas/host-details-observation.v1.schema.json:schemas/host-details-observation.v1.schema.json'
  'schemas/producer-status.v1.schema.json:schemas/producer-status.v1.schema.json'
  'schemas/forensic-event-envelope.v1.schema.json:schemas/forensic-event-envelope.v1.schema.json'
  'schemas/process-start.v1.schema.json:schemas/process-start.v1.schema.json'
  'examples/linux-partial.v1.json:examples/linux-partial.v1.json'
  'examples/windows-complete.v1.json:examples/windows-complete.v1.json'
)
for pair in "${contract_pairs[@]}"; do
  source_path="${pair%%:*}"
  package_path="${pair#*:}"
  cmp "$repo_root/CIM_Specification/$source_path" \
    "$repo_root/packages/contracts/$package_path"
done
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile"
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile.e2e"
docker run --rm -i hadolint/hadolint:v2.15.1-debian hadolint --failure-threshold error - <"$repo_root/Dockerfile.governance"

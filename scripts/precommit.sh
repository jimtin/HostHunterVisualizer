#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
runner="$repo_root/scripts/run-bounded.sh"
"$runner" 900 "pre-commit image build" docker build --target test -t hosthunter-visualizer-test:local "$repo_root"
"$runner" 600 "pre-commit static" docker run --rm hosthunter-visualizer-test:local pnpm check:static
"$runner" 600 "pre-commit governance" "$repo_root/scripts/governance-check.sh"
"$runner" 600 "pre-commit secret scan" "$repo_root/scripts/secret-scan.sh"

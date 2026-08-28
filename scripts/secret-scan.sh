#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
gitleaks=(docker run --rm -v "$repo_root:/repo:ro" -w /repo zricethezav/gitleaks:v8.30.1)
"${gitleaks[@]}" dir /repo --redact --no-banner
if git -C "$repo_root" rev-parse --verify HEAD >/dev/null 2>&1; then
  "${gitleaks[@]}" detect --source /repo --redact --no-banner
fi

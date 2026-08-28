#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel)"
hooks_path="$(git -C "$repo_root" config --get core.hooksPath || true)"
[[ "$hooks_path" == ".githooks" ]]
[[ -x "$repo_root/.githooks/pre-commit" ]]
[[ -x "$repo_root/.githooks/pre-push" ]]
printf 'Repository hooks are active.\n'

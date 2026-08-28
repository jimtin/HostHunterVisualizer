#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
secret_dir="$repo_root/.secrets"
mkdir -p "$secret_dir"
chmod 700 "$secret_dir"
umask 077

create_secret() {
  local name="$1"
  local bytes="$2"
  local path="$secret_dir/$name"
  if [[ ! -s "$path" ]]; then
    openssl rand -base64 "$bytes" | tr -d '\n' >"$path"
    printf '\n' >>"$path"
  fi
  chmod 600 "$path"
}

create_secret database_password 32
create_secret producer_token 48
create_secret operator_password 24
create_secret session_secret 48

printf 'Secrets are ready in %s. The operator password is:\n' "$secret_dir"
sed -n '1p' "$secret_dir/operator_password"

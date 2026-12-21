#!/usr/bin/env bash
# Check that the site answers from the internet: DNS, TLS, ingress and pod.
# Read-only, no credentials.
#   deploy/smoke.sh rawtoh.io
set -euo pipefail
domain=${1:?usage: smoke.sh <domain>}

# check <url> <expected status> <text expected in headers or body>; retried for ~1 min
check() {
  local out
  for _ in $(seq 12); do
    out=$(curl -sS -i -m 10 -w '\n%{http_code}' "$1" 2>&1) || true
    if [ "${out##*$'\n'}" = "$2" ] && [[ $out == *"$3"* ]]; then
      echo "ok   $1"
      return
    fi
    sleep "${SMOKE_DELAY:-5}"
  done
  echo "::warning::$1: expected $2 with '$3', got: $(tail -c 300 <<<"$out" | tr '\n' ' ')"
  return 1
}

check "https://www.$domain/" 200 '<title>Rawtoh'
check "https://www.$domain/fr/" 200 '<title>Rawtoh'
check "https://$domain/" 301 "https://www.$domain/"

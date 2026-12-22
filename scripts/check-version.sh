#!/usr/bin/env bash
# Check that every place holding the app version agrees, and that CHANGELOG.md has an entry for it.
#   scripts/check-version.sh 0.1.0     # or v0.1.0 (the release workflow passes the tag)
set -euo pipefail
cd "$(dirname "$0")/.."

want="${1:?usage: scripts/check-version.sh X.Y.Z}"
want="${want#v}"
fail=0

check() { # file, value found
  if [ "$2" = "$want" ]; then echo "ok   $1: $2"; else echo "FAIL $1: '$2' (expected $want)"; fail=1; fi
}

json_version() { sed -n 's/^ \{1,4\}"version": "\([^"]*\)".*/\1/p' "$1" | head -n1; }

check mobile/app.json             "$(json_version mobile/app.json)"
check mobile/package.json         "$(json_version mobile/package.json)"
check frontend/package.json       "$(json_version frontend/package.json)"
check mobile/src/config.ts        "$(sed -n 's/^export const APP_VERSION = "\([^"]*\)".*/\1/p' mobile/src/config.ts)"
check backend/app/main.py         "$(sed -n 's/.*FastAPI(title="UV Willak", version="\([^"]*\)".*/\1/p' backend/app/main.py)"

if grep -q "^## \[$want\]" CHANGELOG.md; then echo "ok   CHANGELOG.md has [$want]"; else echo "FAIL CHANGELOG.md has no '## [$want]' section"; fail=1; fi

exit "$fail"

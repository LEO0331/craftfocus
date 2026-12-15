#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export EXPO_PUBLIC_DATA_MODE="${EXPO_PUBLIC_DATA_MODE:-local}"
npm run verify:fast
npm run test:e2e
if [[ "${CRAFTFOCUS_DISPOSABLE_DB:-}" == "1" ]]; then
  npm run check:db
else
  echo "Database verification NOT RUN: configure a disposable PostgreSQL database and set CRAFTFOCUS_DISPOSABLE_DB=1."
  echo "This is a partial baseline, not equivalent to CI."
fi

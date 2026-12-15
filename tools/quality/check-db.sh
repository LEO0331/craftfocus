#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ "${CRAFTFOCUS_DISPOSABLE_DB:-}" == "1" ]] || { echo "Refusing to run destructive test fixtures without CRAFTFOCUS_DISPOSABLE_DB=1"; exit 1; }
case "${PGHOST:-}" in 127.0.0.1|localhost|::1) ;; *) echo "Database must be disposable and local"; exit 1;; esac
psql -v ON_ERROR_STOP=1 -f tests/database/bootstrap.sql
for migration in supabase/migrations/*.sql; do
  psql -v ON_ERROR_STOP=1 -f "$migration"
done
for test in review_regressions review_storage_quota account_deletion review_concurrency api_contract; do
  psql -v ON_ERROR_STOP=1 -f "tests/database/$test.sql"
done

node tools/quality/check-db-contract.mjs
CRAFTFOCUS_DB_CONTRACT=1 npm test -- tests/unit/economyDifferential.test.ts

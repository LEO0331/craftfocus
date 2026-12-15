# Agent readiness implementation

The existing locked application dependency graph remains unchanged. Supplemental tooling is isolated under tools/quality; generate and commit its lockfile after installing with network access. Do not treat an unverified optional check as a required passing check.

Branch protection must be configured in GitHub Settings > Rules > Rulesets (target main, require PR and the quality check, block deletion and force pushes). The connector does not expose an administration write action.

Run npm run verify:fast for typecheck, architecture, docs and coverage. Run npm run check:db only against a fresh disposable local database; it bootstraps fixtures and applies migrations. init.sh explicitly reports omitted database verification.

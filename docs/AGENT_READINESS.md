# Agent readiness implementation

The existing locked application dependency graph remains unchanged. Supplemental tooling is isolated under tools/quality and installed from its CI-generated lockfile using npm ci. Do not treat an unverified optional check as a required passing check.

Branch protection must be configured in GitHub Settings > Rules > Rulesets (target main, require PR and the quality check, block deletion and force pushes). The connector does not expose an administration write action.

Run npm run verify:fast for typecheck, architecture, docs and coverage. Run npm run check:db only against a fresh disposable local database; it bootstraps fixtures and applies migrations. init.sh explicitly reports omitted database verification.

## Additional tools and verification

- npm run quality:install; npm run quality:lint; npm run quality:format; npm run quality:deps; npm run quality:dead
- npm run quality:property runs fast-check with a replayable seed (CRAFTFOCUS_FUZZ_SEED). The normal test suite also includes a seeded economy model. Database verification executes a differential test using a fresh rollback-only PostgreSQL fixture; only shared completed-session and official-claim behavior is compared.
- npm run quality:mutation runs targeted Stryker command-runner mutation tests. Establish a measured baseline before setting a nonzero mutation gate.
- Advanced engineering checks workflow runs supplemental tools; dead-code output is initially diagnostic. The public-registry tooling lockfile from PR #25 advanced run 49449105946 has been committed.
- Visual: manually run Advanced engineering checks with generate_visual_baseline=true, inspect and commit the platform-specific screenshot from the artifact, then run comparison. The room and gallery goldens are actual Linux Chromium screenshots generated and inspected from runs 49449105946 and 49449637067. PRs compare committed images; only explicit manual dispatch may regenerate them.
- Online E2E: configure GitHub environment craftfocus-e2e with a disposable staging Supabase project (E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, E2E_EMAIL, E2E_PASSWORD secrets; CRAFTFOCUS_E2E_DISPOSABLE=true variable). Run the isolated workflow manually. Do not use production accounts.
- Schema contract: SQL checks run in CI. To compare generated RPC argument names, use a configured local Supabase CLI, generate types with `supabase gen types typescript --local > /tmp/craftfocus-generated.ts`, then run `node tools/quality/check-schema-types.mjs /tmp/craftfocus-generated.ts`. The legacy overloaded RPC may require removing the retired overload from the generated contract after review; this check intentionally fails on ambiguous generated signatures.
- Lighthouse budgets are initial conservative floors, not measured SLAs. Review actual CI results before making them required merge gates.
- Formal methods evaluation: focus session safety is a good bounded model candidate; use TLC on the sample model under formal/. This is a specification of the protocol, not proof of the application. Property and real concurrency tests remain the priority.

## Incremental enforcement

The proposed main ruleset is checked in at tools/quality/main-ruleset.json. An administrator can import it in GitHub Settings or use an appropriately authenticated gh CLI: `gh api --method POST repos/LEO0331/craftfocus/rulesets --input tools/quality/main-ruleset.json`. Review the required check name and administrator bypass policy before activating it. It has not been applied by MCP.

Database CI now compares callable critical RPC argument names from pg_proc to the TypeScript Database contract. This detects selected signature drift, not every schema change. Existing direct screen client imports are explicitly grandfathered, while new import paths and direct protected-table mutations are checked by the TypeScript AST. Formatter report/write commands are available; repository-wide reformatting is deliberately not included in this feature branch.

## Measured initial Lighthouse baseline

PR #25 run 49448588989 reported performance 0.52, accessibility 0.96, best practices 1.00 and SEO 1.00. The initial regression floor is performance 0.45 and 0.90 for other categories, with performance 0.60 retained as the next improvement target. The first proposed performance gate correctly failed. Review reports even on failure and tighten the floor after repeat measurements. These are lab scores, not production SLAs.

## Differential testing discovery

Run 49449105937 passed TypeScript, coverage, browser tests and the existing database tests, then failed the new differential test. The canonical official-claim RPC had ambiguous PL/pgSQL references to its RETURNS TABLE variables. The additive migration 20261215024600 qualifies wallet columns and names the inventory primary-key constraint, preserving the 25-seed cost, authorization and transaction. The corrected migration passed the full disposable database suite, selected RPC contract comparison and differential regression in run 49449636985. It has not been applied to any hosted project. Supabase CLI was unavailable in the MCP environment; the migration follows the repository's existing timestamp convention.

## Verified results before final baseline commit

Run 49449636985 (65cfec7): type checking, architecture/doc checks, 127 Vitest tests, 7 browser tests, all disposable database regression/quota/deletion/concurrency checks, RPC contract comparison and the separate differential test passed. Selected coverage: 93.75% statements, 89.24% branches, 93.22% functions, 96.35% lines. Deployment was skipped on the PR.
Run 49449637067: locked supplemental dependency installation, ESLint, dependency-cruiser, fast-check (3 properties), room golden comparison and gallery golden generation passed. Knip reports remaining diagnostic findings; two unused modules were removed. Initial Stryker CLI smoke invocation rejected an unsupported nested flag, replaced with dedicated smoke configuration; final mutation score is not yet verified.
Run 49449636997: Lighthouse floors passed.

The repository now includes Focus and Economy bounded TLA+ specifications and a separate TLC workflow pinned to v1.7.4. These abstract finite models check safety and conservation, not refinement against deployed code. The model-check run remains to be verified.

Supabase MCP project discovery reports the existing CraftFocus project inactive and no separate CraftFocus staging project. Staging setup, credentials and hosted migration remain external prerequisites. The manual online workflow explicitly refuses the known existing project.

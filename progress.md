# Session Progress Log

## Current State

**Last Updated:** 2027-01-01 Asia/Taipei
**Active Feature:** feat-023 - Dependabot PR #31 CI recovery
**Last Completed Feature:** feat-021 - Dependabot glob alerts 47 and 48

## 2027-01-01 Dependabot PR #31 CI recovery (feat-023)

- Both Pages and Lighthouse CI failed at `npm ci` on PR #31: PR #29 had upgraded Expo alone to SDK 58 while the app, peer dependencies, and compatibility patches still target SDK 54. The last green Pages and Lighthouse runs were 52413945579 and 52413945772 at d76d4a7.
- Restore the SDK 54 manifest and lockfile graph from d76d4a7, keeping the intervening ua-parser-js 1.0.42 update and PR #31's @isaacs/nonrecursive-glob-match 1.1.15. Preserve the preceding vite and node-forge updates. Override tar to 8.2.4 and update the existing exact Expo CLI tar compatibility check rather than reintroducing the older tar version.
- Regenerated the lockfile with npm; clean install including postinstall compatibility patches and the tar create/extract test passed locally on Node 22.24.0 (CI major) and Node 24. npm audit does not report tar, ua-parser-js, or @isaacs/nonrecursive-glob-match; other advisories remain (including js-yaml and ws) and are outside this PR's scoped recovery.
- The MCP workspace only contains the manifest, lockfile, and two compatibility scripts, not the full app checkout. Full architecture/docs/type/coverage, browser, database, and Lighthouse verification must run on GitHub Actions for this PR; no application, database, or workflow changes were made.

## 2026-12-01 Dependabot glob alerts 47 and 48 (feat-021)

- Read both exact alerts through the authenticated GitHub Dependabot API using the repository's existing credential helper (credential stayed in memory). Alert 47 is GHSA-3g3m-2fjr-6pw4; alert 48 is GHSA-qxr8-q827-836c. Both were open on the default branch during inspection.
- Added only `glob@^13.0.0: ^14.0.6` to npm overrides. The lockfile installs glob 14.0.7 for Expo's modern consumers, beyond both vulnerable ranges. Legacy glob 7.2.3 consumers keep their callable/callback APIs. Expo SDK, native package versions, app, database, and reward behavior are unchanged.
- Added four bounded subprocess regressions: canceled traversal stops reading, amplified ignore patterns receive the pattern expansion budget, real Expo CLI first-match/async helpers still work, and Metro package discovery ignores vendor/invalid packages. The legacy callback consumer is covered too.
- Clean `npm ci` including existing postinstall compatibility patches passed. TypeScript and 31 unit files / 123 tests passed. `EXPO_PUBLIC_DATA_MODE=local PORT=4200 npm run test:e2e` passed its 21-route export and browser suite (7 passed / 5 online-auth skips). Expo native config introspection and iOS/Android exports passed. Native bundle hashes match the prior audio export, consistent with this build-tool-only update.
- Live npm audit no longer reports glob. Four moderate affected dependency nodes remain, propagating from the separate minimatch advisory in Expo CLI/fingerprint. No high/critical findings. These separate direct minimatch consumers are outside the requested two-alert fix.
- GitHub's alert 48 had just been published and was absent from the first npm audit response, so verification also checks its exact GitHub vulnerable range. The current glob version is beyond 14.0.5. Neither alert was manually dismissed; default-branch merge and subsequent GitHub analysis are needed for closure.
- Physical-device, authenticated Supabase, Lighthouse, and database checks were skipped because no native application logic, backend, or UI changed. Generated exports/audit files are removed before commit. Pre-existing feat-012 recovery edits remain excluded.

## 2026-12-01 Site-wide ambient audio (feat-020)

- Added a root-mounted, optional player with English/Traditional Chinese controls, white noise, brown noise, and the CC0 recording **Lofi Hip Hop Loop** by omfgdude (file metadata Taylor Harris).
- Sound starts only after Play, survives route changes, pauses on hidden/pagehide/native AppState, and stays paused after return. Saved sound/volume never restore playback. Resume preserves the current track position.
- Web uses the browser media element for play-rejection/media-error handling; native uses SDK-compatible expo-audio. Canceled/stale setup cannot start sound later. Failed/stalled playback offers Retry.
- Original synthesized noise and the complete compressed lo-fi recording total 1.22 MiB. Source/license declarations, download date, conversion notes, and hashes are in `assets/audio/license-evidence.json` and `docs/AUDIO_CREDITS.md`.
- Audio loads only on Play. MP3s bypass service-worker caching; exported URLs retain `/craftfocus`. Native configuration removes microphone recording permission. Focus, rewards, auth, and database behavior are unchanged.
- Baseline: TypeScript and 107 existing tests passed. Integration: TypeScript, 119 tests (30 files), local-mode 21-route web export, and iOS/Android exports passed. Native config introspection confirms no iOS microphone usage description and an Android RECORD_AUDIO removal directive.
- Full local browser verification: `EXPO_PUBLIC_DATA_MODE=local PORT=4199 npm run test:e2e` passed (7 passed / 5 online-auth skips). Real MP3 checks cover all three sounds, lazy loading, one player, advancing playback time, navigation continuity, pause/resume at the same position, saved volume/selection with silent reload, and failed-download retry. Desktop 1280px and supported mobile 360px screenshots passed visual review; native toolbar safe-area padding and sound-choice radio semantics were added in review.
- Sandbox-created preview servers were unreachable from elevated Chromium. Running the test runner and its server elevated resolved the environment issue. Focused browser tests also passed (2/2). No Lighthouse or database checks were rerun: this change is an opt-in frontend player, and the existing database/reward logic is untouched.
- Verification follows `init.sh`'s commands individually on Windows. An early web export ran before the new component existed and failed resolution; the complete integrated export subsequently passed. A canceled concurrent test export cleared `dist`; the lead rebuilt it before browser checks.
- Limits: physical iOS/Android listening and Safari verification remain unavailable. MP3 loop gaps can vary by platform. No offline-download support or live Supabase verification is required for this frontend-only feature.
- Outside-scope finding: `app/+html.tsx` already enforces a 360px minimum width on body/root, causing horizontal clipping at 320px. Audio layout is verified at the supported 360px minimum; a global narrow-screen fix is deferred.
- Pre-existing deployment-recovery edits in `feature_list.json` and `progress.md` are preserved and excluded from this feature commit.

## 2026-11-25 Security audit follow-up

- Based on main `261af12`, explicitly revoked admin helper execution from client roles, removed direct client craft deletion and comment updates, and stamped new comments on the server.
- Restricted Storage enumeration to the uploader and new custom image URLs to their project/owner path. Existing untrusted image URLs use the current display fallback. Official and known seeded artwork remain supported.
- Added a per-account craft-image ceiling of 512 MiB or 1,000 objects, including final Storage writes and replacements. Failed, definitively rolled-back publications attempt file cleanup. Ambiguous network outcomes retain files to protect a possibly committed listing.
- Added an authenticated account-deletion Edge Function that removes owned files through the Storage API in retryable batches before deleting the account. The database guards against deletion while owned objects remain. Deploy pending migrations and `delete-my-account` before releasing the Supabase-mode client, following docs/SUPABASE_DEPLOYMENT_RECOVERY.md.
- Removed unused Lighthouse PR write permission and checkout credentials, and bounded CI job durations. Updated the deployment schema contract to `2026-11-18.1`.
- Verified clean npm install, TypeScript, 107 unit tests, coverage gate, Deno function typecheck, and local Pages browser flows during this change. The November 25 final rerun passed all 32 migrations, SQL regressions, concurrency tests, Storage quota checks and account-deletion checks on disposable PostgreSQL 18, plus TypeScript and 107 unit tests.
- The final Local Demo Pages export and all five Chromium browser flows passed. Five online/mode-gated specs skipped. Workflow YAML parsed and `git diff --check` passed. Lighthouse and native device runs were skipped because this pass targets authorization and the existing local browser flows cover the shared UI.
- Hosted Supabase was inactive during the audit. Hosted RLS, Storage service integration, Edge deployment and native device execution remain unverified. Account deletion retains its existing cascading removal of authored listings and dependent acquisitions. Preserving those acquisitions after deleting their author requires a separate ownership/retention decision.
- npm's three underlying toolchain advisories remain. Picomatch has no published fix at the November 18 review. Glob and minimatch fixes exceed Expo 54's declared major ranges. Dependency versions are retained, with bounded CI runtimes, to preserve the supported toolchain. See docs/DEPENDENCY_SECURITY_REVIEW.md.

Next step after pushing the branch is to apply the migrations and deploy the authenticated Edge Function on the active Supabase project before releasing the online client.

## 2026-11-10 Pages CI runner compatibility

- Pinned the Pages quality job to Ubuntu 24.04. Playwright 1.59.1 has a Chromium dependency map for that runner, and the PR's Ubuntu 26.04 run failed during dependency installation.
- Verified the workflow YAML and the locked Playwright dependency map locally. Hosted CI exercises the actual Linux install. Full local application checks were skipped for this runner-only change.

## 2026-11-09 IndexedDB Local Demo Mode

- Added a web-only local player identity and IndexedDB v2 persistence for focus, wallet, inventory, room placement, companions, private crafts, and gallery. Bundled catalogs remain the source of item and anchor definitions.
- Focus finalization and official claims commit their related records together. Refresh never resumes an active timer. Local room and gallery placement require an empty destination.
- Added bilingual backup, restore, and reset controls. The v1 JSON format includes image blobs as base64 and is limited to 64 MiB. Local profiles use the default avatar. Social features and online claim history require Supabase Mode.
- Set Pages and Lighthouse builds to local mode, added a Pages 404 shell for dynamic craft URLs, and made the scheduled Supabase health check opt-in.

Verification:

- TypeScript and Vitest passed, 27 files and 101 tests. The expanded coverage gate passed with 96.29% lines and 89.55% branches overall. The local persistence modules measured 95.92% lines and 88.54% branches.
- A credential-free Pages export and all five local Chrome Playwright tests passed. The tests covered reload and visibility handling, claims and room placement, image and gallery backup round trip, keyboard and mobile behavior, blocked storage, and zero Supabase requests.
- Explicit Supabase-mode Expo export succeeded for web, iOS, and Android. Native device execution and authenticated live Supabase tests were outside this pass.
- Sequential mode-switch verification passed with a clean Metro cache for each export. Three Supabase-mode auth smoke tests passed with seven mode or credential skips. Five local checks passed with five online skips.
- Local deployment preflight passed without credentials. Disposable PostgreSQL 18.3 passed all 28 migrations and the existing regression and concurrency suites.
- Lighthouse mobile scored 71 performance, 96 accessibility, 100 best practices, and 100 SEO. It flagged existing contrast issues in the Home badge and inactive tabs. Windows Chrome temp cleanup reported EPERM after both reports were written.

Next step: review the feature branch and CI before publishing to Pages. Local progress is browser-specific and client-controlled. The live Supabase project was outside verification.

## 2026-11-02 Applicable Dependency Security Updates

PR #11 follow-up: merged origin/main at 0989e30 after the seven individual Dependabot updates landed. Only package-lock.json conflicted, on Rolldown/oxc transitive versions. Retained the already tested PR lockfile (Rolldown 1.2.16), which includes every merged security package version and the additional Vitest 4.1.12 fix. Post-merge clean npm ci/postinstall, TypeScript, 77 unit tests, exact preservation of all seven merged security package versions, and git diff --check passed. Audit remains 28 moderate / 1 low with zero high/critical. Package files are byte-identical to the previously tested PR head, so web export/browser tests were not repeated. No application changes.

- Reviewed installed consumers and live npm/GitHub advisory data. Updated the runtime URI decoder to 0.5.1; updated compatible Expo/React Native tooling dependencies (compression, node-forge, shell-quote, source-map-js, undici) and Vitest/coverage/mocker 4.1.12 with Vite 8.3.5. Existing Expo compatibility patches remain intact.
- Audit reduced from 41 affected nodes (1 critical / 9 high / 30 moderate / 1 low) to 29 (28 moderate / 1 low). Remaining root advisories are build-time glob, minimatch and deepmerge; see docs/DEPENDENCY_SECURITY_REVIEW.md for exposure and reasons to retain rather than force incompatible major versions. No application-user-controlled input path was found for these packages.
- GitHub's authenticated alert list was inaccessible: the connector lacks Dependabot APIs and browser automation stopped because it could not establish the URL reliably. No remote alert IDs were enumerated, dismissed or claimed closed. Changes remain local and uncommitted.

Verification: clean npm ci and guarded postinstall passed; repeated patch execution passed; TypeScript passed; 23 unit files / 77 tests passed before and after clean installation. A child process decoded a malformed query with 32,000 distinct encoded runs within a 5-second timeout. Playwright's web export/server and 3 browser smoke flows passed; 2 authenticated tests skipped. Expo install --check passed against its offline local dependency map (online validation unavailable). git diff --check passed. The clean-install unit rerun initially hit sandbox EPERM temporary-file rename errors; the same command passed outside the sandbox. Vite emits an informational future native-config-loader warning; current config and tests work.

Limits / next step: no native-device build, authenticated backend test, production deploy or GitHub closure verification. Database and Lighthouse checks were skipped because schema/application behavior was unchanged. Publish/review the local changes, then verify Dependabot's rescan. Coordinate remaining major toolchain updates with an Expo/React Native upgrade; deepmerge currently has no published fix.

## 2026-10-08 Daily Supabase Database Health Check

- Added `.github/workflows/supabase-health.yml`: daily at 01:17 UTC / 09:17 Asia/Taipei, plus manual dispatch. Three bounded public `item_catalog` reads generate database activity without writes or migrations.
- Reused `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` repository secrets. No new credentials, dependencies, checkout, or installation; GitHub token permissions are empty. Each request has connection/request timeouts and transient retries. HTTP errors and non-array/unbounded responses fail the job; an empty catalog passes. Keys and response rows are not logged.
- README documents setup/manual execution, default-branch activation, failure notifications, Supabase recovery, and GitHub's 60-day public-repository inactivity limit. Supabase describes a few daily database requests as typically sufficient, not a guarantee against pausing.

Verification: YAML parsing and trigger/permissions assertions passed; Bash syntax passed; 10 mocked workflow execution scenarios passed (row/empty success, trailing slash, missing URL/key, invalid host, HTTP error, unexpected/invalid JSON, oversized response). `npx tsc --noEmit` passed; `npm test` passed (23 files / 77 tests). Initial sandbox runs blocked Git Bash initialization and Vitest temporary-file renames; reruns outside the sandbox passed. Temporary validation script removed. `git diff --check` passed. No separate lint command is configured.

Limits / next step: changes are local and live GitHub/Supabase execution was not performed. Put the workflow on the default branch, then manually run **Daily Supabase Database Health** to verify the configured secrets and backend. Full web export/E2E/Lighthouse and database migration checks were skipped because no application, schema, or Pages deployment behavior changed. The check cannot resume an already paused project, and GitHub schedules may be delayed/dropped or disabled after 60 days without repository activity.

## 2026-10-02 Paused Supabase Project Recovery

- The authenticated Supabase dashboard established that `dotbjffrepidvlmokhgl` was paused, not deleted. Its database, backups, and storage were retained.
- Resumed the existing CraftFocus project. After startup, the dashboard reports **Healthy** and the original hostname resolves again. No project replacement, migration replay, credential rotation, auth setting change, or paid upgrade was needed.
- Verified `npm run verify:deployment-env` against the original project using the app's existing public publishable key: Auth health and schema contract both passed. No private credential was saved in the repository.
- Retried failed jobs in Pages run `36961278649`; attempt 2 completed successfully, with both quality and deploy jobs passing.
- Updated the recovery runbook to check for paused state before considering a replacement backend. Updated feature state and handoff context.

Verification: Supabase dashboard Healthy; DNS resolution restored; Auth and deployment-contract preflight passed; GitHub Pages deployment succeeded at https://github.com/LEO0331/craftfocus/actions/runs/36961278649. `git diff --check` passed. Repository changes are documentation/state only, so application tests were not repeated; the successful workflow quality job covers the unchanged application. Screenshot evidence: session visualization `supabase-restored.jpg`.

Remaining limits: no real-user signup or authenticated E2E account was used in this recovery. If Supabase pauses the project again, resume it through the dashboard and rerun the failed deployment; do not bypass the preflight. Lighthouse was not changed.

## 2026-10-02 Additional Dependabot Failures

- Read the actual GitHub logs for runs `36959993114` and `36959996262`: both are Dependabot `security_update_not_possible` failures, unrelated to Lighthouse. Their minimum fixed versions are `decode-uri-component@0.5.0` and `image-size@2.0.3`.
- Fast-forwarded to remote `658e8b4` before editing, preserving intervening dependency updates.
- Added npm overrides resolving URI decoder 0.5.0 and image-size 2.0.4. Removed the now-unused transitive `queue` package from the lockfile.
- Added `tools/patch-security-dependencies.cjs` as an idempotent postinstall script. It unwraps the decoder's ESM default in query-string and changes Metro's file-backed dimension lookup to pass an asynchronously read buffer. image-size's existing default export remains compatible. Unexpected consumer source changes fail installation for review instead of silently skipping a required patch.
- Added real-consumer regression tests for encoded/malformed query parsing and Metro dimensions from both buffers and files. Remove the patches only when upstream consumers support these patched dependency APIs. Running npm with `--ignore-scripts` requires running the compatibility script manually before builds/tests.

Verification: clean `npm ci` applied both patches; TypeScript passed; 23 unit files / 77 tests passed; consumer and Xcode regressions passed on Node 20.20.2; repeated patch execution passed; `node --check` passed; Expo compatibility passed; Playwright's web export/server completed and 3 browser smoke tests passed (2 credential-gated skips); `git diff --check` passed. npm audit reports neither target package and now lists 4 unrelated high advisories. Lighthouse was left unchanged as requested.

Limits: native device builds and authenticated backend flows were not tested. Historical failed Dependabot jobs stay failed; the updated remote dependency graph must be scanned again by GitHub. No database/auth/deployment workflow changes were made.

Remote verification: pushed fix `bf8de77`; GitHub Actions run `36960918586` passed its entire quality job (install, TypeScript, unit/browser tests, fresh database migrations, regressions, and concurrency). GitHub's open Dependabot alerts now contain only `node-forge`, confirming both reported package alerts have cleared. Deployment is separately blocked at the Supabase preflight: the last documented project hostname `dotbjffrepidvlmokhgl.supabase.co` returns DNS NXDOMAIN and Auth cannot be reached. Backend restoration requires access to the Supabase project or a replacement project configuration; the preflight remains enabled. Lighthouse remains outside this request's scope.

## 2026-10-02 Dependabot UUID Security Update

- The supplied Dependabot log fails with `security_update_not_possible`: `xcode@3.0.1` requires `uuid@^7.0.3`, while the advisory requires UUID 14 or newer and Dependabot identifies 14.0.2 as the latest release.
- Added the root npm override `uuid: ^14.0.2` and regenerated only the UUID lockfile entry. No direct dependency or Expo SDK upgrade was needed.
- Added `tests/unit/xcodeCompatibility.test.ts` to exercise the actual CommonJS Xcode consumer and verify unique, correctly formatted project identifiers. It passed before and after the upgrade, and under Node 20.20.2 as used by CI.
- UUID 14 is ESM-only; use the existing React Native toolchain requirement of Node >=20.19.4 so CommonJS can load it. Do not remove the compatibility test while the override is needed. References: https://github.com/uuidjs/uuid and https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#overrides.

Verification: `npx tsc --noEmit` passed; `npm test` passed (22 files / 74 tests); `npx expo install --check` passed; `npm run e2e:build` exported 21 routes under `/craftfocus`; `PORT=4217 npm run test:e2e` passed 3 smoke tests and skipped 2 credential-gated tests; `npm ls uuid` confirms only 14.0.2; `npm audit --json` contains no UUID finding; `git diff --check` passed. The equivalent commands from `init.sh` ran individually in PowerShell. No separate lint command is configured.

Remaining limits: npm audit still reports 13 unrelated advisories (6 high / 7 moderate). Authenticated Supabase E2E was skipped because backend configuration and credentials are absent. A native iOS build was not run on Windows; the Xcode dependency path was tested directly. Changes are local; GitHub Dependabot will re-evaluate after they reach the remote branch.

## 2026-09-14 Review Finding Remediation

- Published `docs/ACCEPTANCE_REVIEW_SUMMARY_ZH-TW.md` as an evidence-based public summary of the deep acceptance review, resolved HIGH findings, trust boundaries, test results, and remaining operational limits.
- Replaced unbounded feed downloads of every like/comment row with the bounded `get_craft_post_engagement` RPC (maximum 100 post IDs) and supporting indexes.
- Added database-enforced title, description, and comment length constraints plus an atomic per-account quota of 100 comments per UTC hour.
- Added a remote `deployment_contract_version` check so GitHub Pages cannot publish against a Supabase project missing the required migration.
- Expanded the deploy workflow to gate releases on TypeScript, unit tests, browser smoke, a fresh migration application, database regressions, and concurrency tests. Pull requests run quality checks without deploying.
- Updated English/Traditional Chinese gameplay rules, API review notes, deployment recovery steps, generated database types, and regression coverage.

Evidence: `npx tsc --noEmit` passed; `npm test` passed (21 files / 73 tests); local browser smoke passed (3 tests / 2 authenticated tests skipped); production dependency audit found 0 vulnerabilities; `git diff --check` passed. The corrected migration was applied successfully to production Supabase. GitHub Actions run #87 passed its quality job, including fresh PostgreSQL migrations/regressions/concurrency, then passed the remote schema-contract check and deployed commit `29f628d` to GitHub Pages.

## 2026-09-14 Documentation and Agent Guidance Refresh

- Audited every Markdown document in `docs/` against the current service and migration code.
- Updated English and Traditional Chinese architecture references from retired client-side claim fallbacks to the server-authoritative RPC flow, including the server-owned focus-session contract.
- Updated the E2E report to the current local result: three browser smoke tests passed and two credential-gated tests skipped.
- Preserved historical backend/API review dates while adding current-status notes where later recovery work changed their operational context.
- Added GPT-6 Astra operating guidance to `AGENTS.md`, based on current official OpenAI model guidance: clear instruction precedence, purposeful autonomy, bounded delegation, evidence-led updates, and proportional verification.

Verification: local Markdown links and the changed service/migration references were checked; `git diff --check` passed. This was documentation-only work, so no application build or test suite was required.

## What's Done

- README and docs were refreshed for current CraftFocus V2/PWA/login-preview behavior.
- Minimal agent harness files were generated and tailored for this project:
  - `AGENTS.md`
  - `feature_list.json`
  - `progress.md`
  - `init.sh`
  - `session-handoff.md`
- Harness scope documents project rules, canonical areas, verification commands, scope boundaries, and done criteria.
- Harness validation reached 100/100.

## What's In Progress

- No active feature.

## What's Next

1. For production QA, start `feat-005` and run deployed authenticated E2E with env-provided credentials.
2. For feature work, add or select one `feature_list.json` item and keep scope limited to that item.
3. Run `./init.sh` for full baseline verification when changing code paths.

## Blockers / Risks

- Full authenticated Supabase E2E requires valid backend env and credentials.
- Lighthouse can fail for local browser/server reasons; capture exact failure if used.

## Decisions Made

- Keep harness files at repo root for discoverability by Codex/Claude-style agents.
- Use one active feature in `feature_list.json` unless future work requires explicit multi-agent ownership boundaries.
- Keep `./init.sh` as the full verification path; allow smaller targeted checks for docs-only changes when documented.

## Files Modified This Session

- `README.md` - refreshed public project documentation.
- `docs/ARCHITECTURE_DEEP_DIVE_EN.md` - updated architecture notes.
- `docs/ARCHITECTURE_DEEP_DIVE_ZH-TW.md` - updated Traditional Chinese architecture notes.
- `docs/E2E_REPORT.md` - updated E2E scope and commands.
- `AGENTS.md` - added project agent harness instructions.
- `feature_list.json` - added feature state tracker.
- `progress.md` - added session continuity log.
- `session-handoff.md` - added restart handoff.
- `init.sh` - added full verification script.

## Evidence of Completion

- Harness validation: `node /Users/Leo/.agents/skills/harness-creator/scripts/validate-harness.mjs --target /Users/Leo/Documents/craftfocus` -> `Overall: 100/100`.
- Unit tests: `npm test` -> `10` test files passed, `32` tests passed.
- Docs link check: custom Node local-link check -> all README/docs links resolved before harness creation.

## Notes for Next Session

Start by reading `AGENTS.md`, then `feature_list.json`, then this file. Do not rely on chat history for feature state.

## 2026-09-07/08 Whole-Project Review

- Made focus rewards server-authoritative, elapsed-time checked, concurrency safe, and idempotent. The UI preserves failed finishes for retry.
- Fixed room replacement item loss and concurrent removal refunds.
- Closed forged official listings, friendship/exchange consent bypasses, and companion ownership/selection bypasses with additive migrations.
- Added working web alerts/confirmations and removed the production focus-completion shortcut.
- Bounded extreme-aspect-ratio pixel previews and hardened the static preview server against traversal and unrelated-port reuse.
- Made the Lighthouse command cross-platform and fixed reported login autocomplete and preview contrast failures.
- Applied compatible dependency patches; the remaining audit findings require an Expo SDK major upgrade.
- Added deployment hardening: one-minute minimum abandonment reward, immutable/atomic daily upload accounting, and quarantine plus explicit provenance for historical catalog rows.
- Aligned Async Storage and Secure Store with Expo SDK 54 and enabled the Secure Store config plugin.

Evidence:

- `npx tsc --noEmit` passed.
- `npm test` passed: 16 files / 56 tests.
- `npm run e2e:build` passed: 21 static routes under `/craftfocus`.
- `PORT=4194 npm run test:e2e` passed: 2 smoke tests / 2 credential-gated tests skipped.
- All migrations applied from scratch to disposable PostgreSQL 18; database regression and two-client concurrency scripts passed, including concurrent upload quota enforcement.
- `npx expo-doctor` passed all 18 checks; `npx expo install --check` reports dependencies compatible with SDK 54.
- `PORT=4191 npm run lighthouse:web` completed and wrote JSON/HTML reports: performance 67, accessibility 100, best practices 100, SEO 100.
- `npm audit`: 0 critical, 8 high, 17 moderate; all remaining fixes proposed by npm require a breaking Expo SDK upgrade.

Remaining risks:

- Hosted Supabase/PostgREST and authenticated deployed E2E still require project configuration and credentials.
- Quarantined catalog rows must be reviewed before legitimate historical rows are reactivated with `official_source = true`.
- Server elapsed time cannot prove that a user remained focused during the session.

## 2026-09-08 Production Signup Diagnosis

- Confirmed `https://leo0331.github.io/craftfocus/auth/signup` and its JavaScript bundle return HTTP 200.
- Confirmed the deployed bundle uses `https://zhiuvtldfgbqmydgrksh.supabase.co`.
- That Supabase hostname returns DNS NXDOMAIN, which causes the browser's `Failed to fetch` signup error.
- No replacement Supabase URL or public key is configured in the local workspace.
- Added localized backend-unavailable errors and a deployment preflight that refuses to publish when Supabase Auth is missing or unreachable.
- Added `docs/SUPABASE_DEPLOYMENT_RECOVERY.md` with the remaining recovery procedure.

Evidence:

- `npx tsc --noEmit` passed.
- `npm test` passed: 18 files / 63 tests.
- `npm run e2e:build` passed: 21 static routes.
- `PORT=4195 npm run test:e2e` passed: 2 smoke tests / 2 credential-gated tests skipped.

Recovery completed:

- Project `dotbjffrepidvlmokhgl` is healthy and all 25 migrations were applied successfully in one transaction. Critical REST tables return HTTP 200.
- Saved Supabase Auth Site URL and redirect URL as `https://leo0331.github.io/craftfocus/`.
- Replaced both GitHub Actions Supabase secrets and completed Pages deployment #72 successfully.
- Verified the live HTTP 200 bundle contains the new project URL and no reference to the deleted project.
- Verified Auth health HTTP 200, email signup enabled, signup enabled globally, and normal signup validation responses.
- Diagnosed the subsequent `Database error saving new user` from PostgreSQL logs: the new-user trigger granted `plant`, but `item_catalog` did not contain that manually seeded row.
- Added and deployed `20260908120000_seed_required_item_catalog.sql`, then applied the catalog repair to the hosted project.
- Ran a hosted signup-trigger simulation inside `BEGIN`/`ROLLBACK`; profile, room, wallet, starter plant, and cat creation all passed without leaving a test account.
- GitHub Pages deployment #74 for commit `02e2380` completed successfully.
- Reapplied all migrations from scratch in disposable PostgreSQL 18 and passed the complete database regression suite with the required-item assertion enabled.
- Diagnosed `email rate limit exceeded` as Supabase's built-in mailer quota of two messages per hour.
- Disabled **Confirm email** until production SMTP is configured, avoiding the built-in mailer for signup.
- Updated signup to route auto-confirmed sessions directly into the app and added localized mail-quota guidance.
- Deployment #76 for commit `1b90aa8` passed; live verification confirmed `AUTO_CONFIRM=true`, signup enabled, the new bundle active, and the starter plant present.

## 2026-09-09 Isometric Room Redesign

- Added a continuous diamond floor, subtle tile grid, floor shadow, and warm bedroom palette.
- Removed built-in floor furniture collisions so player-owned items define the editable room contents.
- Kept theme character in wall fixtures while separating gym equipment from placement anchors.
- Reduced empty-anchor size and contrast, enlarged placed sprites, and redistributed bedroom placement zones.
- Framed the collectible gallery and widened desktop scene/gallery proportions while retaining the stacked mobile layout.

Evidence:

- Visual-verdict: 92 / pass after bedroom desktop, bedroom 390px mobile, and gym desktop renders.
- `npx tsc --noEmit` passed.
- `npm test` passed: 18 files / 64 tests.
- `npm run e2e:build` passed: 21 static routes.

## 2026-09-10 Pixel Preview and Flow Polish

- Increased generated preview resolution from 48px to 96px while keeping the output bounded at 384px.
- Increased persistent collectible fallback from 8×8 with 8 colors to 16×16 with up to 12 colors; the database accepts both legacy and new grids.
- Replaced the oversized single preview with labeled original/generated comparison frames and explicit generation/publishing status.
- Prevented own and friend rooms from rendering a default bedroom before persisted room data arrives.
- Added stale-request protection and retry feedback for friend rooms and listing details.
- Made room-type switching optimistic with rollback, blocked duplicate detail actions, disabled empty comments, and made successful publishing replace the completed form in history.
- Added auth forward/back and publish/detail/creator-room/back flow coverage.

Evidence:

- Visual-verdict: 91 / pass on the real upload screen after image selection and generation.
- `npx tsc --noEmit` passed.
- `npm test` passed: 19 files / 66 tests.
- `PORT=4201 npm run test:e2e` passed: 3 smoke flows / 2 credential-gated flows skipped.
- All migrations and database regressions passed from scratch in disposable PostgreSQL 18.
- Hosted `v23_is_valid_pixel_grid` migration applied successfully.

## 2026-09-11 Cozy Room and Themed Collectibles

- Continued the cozy isometric scene with original artwork informed by the cutaway composition and readable silhouettes of Unpacking (https://www.unpackinggame.com/) and Cozy Room Decorator (https://store.steampowered.com/app/2615130/Cozy_Room_Decorator/). No game assets were copied.
- Added original 16x16 miniatures for 12 existing furniture IDs, with warm bedroom and sage/teal gym palettes. Larger inventory cards, catalog thumbnails, room sprites, and owner/visitor gallery frames share theme colors.
- Reused PixelSprite's renderer and inventory IDs; custom artwork remains intact. No dependencies or database changes.
- Preserved placement IDs while separating small-screen touch targets. Verified every placement target, show/hide spots, day/evening, and empty visitor rooms at 1200, 390, and 320 pixels using real room/gallery components in a local browser fixture.
- Corrected an existing randomized test's whitespace assumption: search trims edges while the text sanitizer collapses interior whitespace. Production validation is unchanged.

Verification: TypeScript passed; 21 unit files / 71 tests passed; 21-route web export passed; browser smoke passed (3 tests, 2 credential-gated skips). Visual review passed at 92, recorded in .omx/state/cozy-room/ralph-progress.json. No standalone lint command is configured; git diff --check passed.

Remaining limits: local Supabase configuration is absent, so authenticated live flows were not reverified; native-device visual QA and production deployment were not performed in this pass. Browser fixture screenshots are in the session visualization directory (cozy-bedroom-1200-day.png and cozy-gym-390-evening.png).

## 2026-06-11 API Review Pass

- Applied Stripe-style API review to the internal Supabase service layer.
- Added shared API helpers for list limits and Supabase error formatting.
- Added idempotent `setPostLike(postId, userId, liked)` and switched craft detail UI away from retry-unsafe toggle behavior.
- Added explicit limits to room, gallery, friendship, comment, and craft-feed reads.
- Added `docs/API_DESIGN_REVIEW.md` and linked it from README.

Evidence:

- `npx tsc --noEmit` passed.
- `npm test` passed: 11 files / 36 tests.
- `npm run e2e:build` passed after API review changes.
- `npm run test:e2e` passed: 2 passed / 2 skipped credential-gated specs.
- README/API doc links resolved.


## Agent-readiness engineering branch (2026-12-15)

Implemented initial executable verification, focus state types, deterministic fuzzing, and operational event seam. GitHub MCP edits only; no local package installation or test execution available. Review CI on the branch before merging. Repository branch protection requires administrator configuration.


- PR #25 CI generated the tooling lockfile and real room visual baseline. Core checks: 127 tests passed, 7 browser tests passed; separate differential test exposed an official-claim RPC column ambiguity. Added an additive fix and retained the failing test as the regression gate. Hosted database unchanged.

- PR #25 run 49449636985: all core checks and corrected differential test passed. Room comparison and actual gallery golden generation passed in 49449637067; locked tools and fast-check passed. Final commit adds reviewed gallery golden, fixes Stryker smoke config, removes temporary artifact emitter, and adds bounded economy model. Main/hosted Supabase unchanged. Staging project unavailable, admin branch protection not applied.

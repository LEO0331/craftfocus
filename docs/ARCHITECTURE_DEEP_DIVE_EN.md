# CraftFocus Architecture Deep Dive

## 1) System Design Overview

### Web Local Demo Mode

Pages exports with `EXPO_PUBLIC_DATA_MODE=local`. On web this selects a single
local identity and IndexedDB service paths. The existing screens and Expo Router
routes share the same focus reward definitions, catalogs, anchors, and UI. Social
actions require Supabase Mode, which also continues to serve iOS and Android.
Selecting Supabase Mode keeps authentication and the server RPCs authoritative,
including when the backend reports an error.

The `craftfocus-local-demo` database currently uses schema version 2. Its stores are
`profile`, `sessions`, `wallet`, `inventory`, `room`, `placements`, `animals`,
`crafts`, and `gallery`. Version 1 created and seeded the stores. Version 2 adds
indexes for session status and unique room anchors. Catalog definitions are
bundled. Crafts can contain validated image blobs. The schema version is
independent of the backup version.

Session finalization checks the stable session ID and commits the status and
reward together with the wallet balance. A refresh cannot resume an
interrupted session. Starting another session closes any stale active run
without a reward. Official claims deduct seeds and increase owned inventory
in a single transaction.
Placements check ownership, the room theme, and the available anchor or gallery
cell before committing.

Profile's **Export backup**, **Import backup**, and **Reset demo data** controls
operate on this database. A version 1 backup is JSON with format identifier
`craftfocus-local-demo`, record groups, and base64-encoded images with their MIME
types. Import validates a backup up to 64 MiB, with up to 10 MiB per image,
before replacing progress in a single transaction. An active session in a
backup is restored as interrupted with zero rewards.

The browser controls its clock and IndexedDB. Local balances, history, and
backups are suitable for personal demo progress. Online claims and rewards
remain governed by the Supabase database and RPCs.

### Product scope (current V2.3)
- Cross-platform focus + social craft app built from one Expo codebase.
- Core gameplay loop: complete focus sessions -> earn seeds -> claim official/custom listings -> decorate room and gallery.
- Social loop: publish custom craft listings, likes/comments, friends, visit friend rooms.

### High-level architecture
- Frontend: Expo React Native + TypeScript + Expo Router.
- Runtime targets: iOS / Android / Web (GitHub Pages as web channel).
- Backend: Supabase (Postgres + Auth + Storage + RLS + RPC).
- Supabase Mode data authority: Postgres + RPC for transaction-sensitive operations.
- Transaction-sensitive actions use the current server-authoritative RPC contract; clients do not mutate wallets or inventory as a fallback.
- Startup UX: static/exported web pages render a branded loading shell and login game-flow preview before full data interactions complete.

### Key bounded contexts
1. Auth/Profile
- Supabase Auth session persistence (web localStorage, native SecureStore).
- Profile includes display identity + active animal.

2. Focus economy
- `start_focus_session` creates a server-owned run; `award_seeds_for_session` finalizes that run by session ID.
- Seeds are wallet-backed (`user_wallets`) and unlock progression.
- Visibility policy is strict: leaving the focus route, hiding the browser tab, or backgrounding the app auto-stops the session as `given_up`.

3. Inventory + room placement
- Official inventory claims increase `user_inventory.quantity`.
- 2.5D isometric room uses anchor-based placement (`room_placements`).
- Custom collectible gallery uses fixed 5x5 cell placement (`custom_gallery_placements`).

4. Craft marketplace/feed (seed claim model)
- `craft_posts` is listing/feed source.
- Claim records in `listing_claims`; grants go to `user_inventory` or `custom_collectibles`.

5. Companion system
- Animal catalog + user unlocks + active animal selection.
- ASCII companion rendering in header/focus for lightweight cross-platform animation.

6. Onboarding/marketing surface
- Login page includes a lightweight animated game-loop preview built with React Native views and `Animated`.
- No video or large marketing asset is loaded on first paint.

### Deployment topology
- Web static export deployed to GitHub Pages `/craftfocus`.
- The export copies the app shell to `404.html` so Expo Router can resolve
  browser-local craft URLs that do not have prebuilt HTML. A direct request
  for such a URL receives the shell with an HTTP 404 status.
  [GitHub Pages custom 404 documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site)
- Supabase hosted backend (free tier constraints).
- PWA layer is a secondary channel. Cached routes use IndexedDB for local demo data. Supabase data actions require a connection.

### Ambient audio

The root layout mounts one ambient player outside route screens. Selection and
volume live in AsyncStorage under `craftfocus.audio.preferences`; playback state
is never restored. Sound requires Play, survives internal navigation, pauses on
web visibility/pagehide or native AppState changes, and requires Play after return.
The player never starts, stops, or awards a focus session.

Web uses an HTML audio element so rejected play promises and media errors can be
shown with Retry. Native uses the SDK-compatible `expo-audio` player without
recording permissions or background playback. Bundled assets resolve through
Expo's asset system, preserving `/craftfocus`. Only a selected sound is loaded
after Play. MP3 requests bypass the service worker, avoiding partial-response
caching; offline audio downloads are outside the first release.

Audio source and license evidence are recorded in [Audio credits](AUDIO_CREDITS.md).

---

## 2) Why This Architecture vs Alternatives (Decision + Trade-off)

## D1. Single Expo codebase (RN + Expo Router)
**Chosen**
- One codebase for iOS/Android/Web.

**Why this instead of separate web + native apps**
- Faster MVP iteration and lower maintenance load.
- Shared business logic (focus rewards, claims, i18n, validation).

**Trade-offs**
- Web polish can need extra responsive passes.
- Some browser UX patterns require React Native Web-specific adaptation.

**Alternative considered**
- Next.js web + separate native app.

**Why not now**
- Higher engineering overhead, duplicate logic, slower feature velocity.

## D2. Supabase-first backend (Auth + Postgres + RLS + RPC)
**Chosen**
- Managed Postgres with built-in auth/storage/RLS.

**Why this instead of custom Node backend**
- Near-zero infra cost and fast delivery.
- Strong row-level authorization close to data.
- SQL migrations are explicit and auditable.

**Trade-offs**
- Need careful migration discipline and RPC signature stability.
- Complex workflows are expressed in PL/pgSQL, which some frontend teams are less comfortable with.

**Alternative considered**
- Custom API server (Express/Nest) + ORM.

**Why not now**
- More hosting/ops/security surface and slower MVP path.

## D3. RPC for transaction-critical actions
**Chosen**
- RPC for wallet deduction + grant operations (seed claims, focus reward writes).

**Why this instead of pure client multi-step writes**
- Better atomicity and reduced race-condition risk.
- Security and invariants enforced server-side.

**Trade-offs**
- RPC overload/signature mismatch can surface as PostgREST 400 if migrations drift.
- Requires tight DB/client version alignment.

**Alternative considered**
- Client orchestrated transactions.

**Why not now**
- More failure windows and rollback complexity in client.

## D4. Server-authoritative claim and reward flows
**Chosen**
- Official claims, listing claims, room placement, and focus rewards use versioned, server-authoritative RPCs.

**Why this instead of client fallback**
- Prevents the client from partially changing wallet or inventory state when a request fails.
- Keeps authorization, idempotency, and concurrency control in the database transaction.

**Trade-offs**
- Client and deployed schema must be released together.
- A failed RPC needs clear user feedback and a retry after the backend is healthy.

**Alternative considered**
- Client-orchestrated fallback writes.

**Why not now**
- They weaken the server authority boundary and can create inconsistent economic state.

## D5. Wallet as canonical seed source (`user_wallets`)
**Chosen**
- Dedicated wallet table keyed by user.

**Why this instead of deriving from focus session sums**
- O(1) balance reads.
- Supports non-focus economy events (claims, promotions, admin grants).

**Trade-offs**
- Need strong consistency safeguards (upserts, conflict handling, transactional updates).

**Alternative considered**
- Materialized/derived balance from event ledger only.

**Why not now**
- Simpler operationally for MVP to keep direct wallet state + audited action rows.

## D6. Anchor-based isometric room, not free drag-drop
**Chosen**
- Room placements snap to predefined anchors inside a 2.5D isometric scene.

**Why this instead of fully free XY furniture editor**
- Cross-platform reliability and deterministic rendering.
- Easier collision rules and persistence model.
- The rendered room can be art-directed without introducing a full canvas/physics editor.

**Trade-offs**
- Less creative freedom than free-form placement.

**Alternative considered**
- Continuous drag-drop with collision engine.

**Why not now**
- Larger complexity for geometry, overlap resolution, and mobile touch behavior.

## D7. Separate 5x5 custom collectible gallery
**Chosen**
- Custom claims placed in a dedicated 5x5 board.

**Why this instead of mixing all custom items into room anchors**
- Keeps room furniture logic stable.
- Distinct showcase experience for user-generated collectibles.

**Trade-offs**
- Two placement systems to maintain.

**Alternative considered**
- Unified room system for all item types.

**Why not now**
- Would require asset/footprint normalization for arbitrary user-uploaded art.

## D8. ASCII companion for active status/focus animation
**Chosen**
- Lightweight ASCII companion surfaces.

**Why this instead of high-fidelity sprite animation everywhere**
- Very low render/storage cost, consistent on web/native.
- Clear personality feedback in headers/focus view.

**Trade-offs**
- Lower visual richness than full sprite animation.

**Alternative considered**
- Sprite sheets/Lottie/video animations.

**Why not now**
- Increased asset weight/perf constraints and more complex animation pipeline.

## D9. Safe deprecate of legacy model
**Chosen**
- Keep legacy tables physically; shift app usage to V2 canonical entities.

**Why this instead of destructive drops**
- Lower migration risk and easier rollback.

**Trade-offs**
- Schema carries legacy footprint longer.

**Alternative considered**
- Immediate hard drop and rewrite.

**Why not now**
- Higher production risk for active users/data.

## D10. PWA as secondary web channel
**Chosen**
- Static shell caching only; no offline write sync.

**Why this instead of full offline-first sync architecture**
- Installability benefits with minimal risk.
- Avoids data conflicts and stale auth-sensitive content.

**Trade-offs**
- Core social/economy actions still require network.

**Alternative considered**
- Offline queue + replay sync.

**Why not now**
- High complexity for conflict handling and wallet/claim correctness.

## D11. Lightweight marketing animation on login
**Chosen**
- Login uses a React Native view/text animation showing focus -> seeds -> room -> friends.

**Why this instead of video/Lottie/large sprite sheets**
- Keeps first-load weight low on GitHub Pages.
- Works consistently on web/native through existing RN primitives.
- Marketing value is gained without adding asset hosting or animation dependencies.

**Trade-offs**
- Less cinematic than rendered video.
- Motion vocabulary is intentionally simple.

**Alternative considered**
- MP4/WebM hero video or Lottie animation.

**Why not now**
- More bytes on first load, more cross-platform handling, and higher risk of slowing the unauthenticated landing path.

## D12. Branded loading shell during startup
**Chosen**
- App shows a branded CraftFocus loading shell while fonts/auth boot.

**Why this instead of returning `null` or only a spinner**
- Prevents the GitHub Pages first load from appearing broken or blank.
- Gives users a stable app identity while Supabase/session bootstraps.

**Trade-offs**
- A slow backend can still delay authenticated data, but the page no longer looks empty.

**Alternative considered**
- Wait indefinitely for auth session resolution before rendering any route.

**Why not now**
- Bad perceived performance and poor failure mode when network/auth is slow.

---

## 3) Canonical V2 Data Model (Interview-friendly)

## Core tables
- Identity: `profiles`, `user_animals`, `animal_catalog`
- Economy: `user_wallets`, `focus_sessions`
- Item ownership: `user_inventory`, `listing_claims`, `custom_collectibles`
- Placement: `rooms`, `room_placements`, `custom_gallery_placements`
- Social feed: `craft_posts`, `likes`, `comments`, `friendships`

## Core invariants
- Seed spend must not grant without deduction.
- Official claim -> increments inventory quantity.
- Custom claim -> collectible row exists.
- One user claim per listing (`listing_claims` unique).
- Gallery cell uniqueness and ownership checks.

## Security posture
- RLS on user-owned data.
- Security-definer RPC for critical state transitions.
- Storage policies scoped by ownership prefix.

---

## 4) Architecture Deep-Dive Interview Question Bank (English)

### A. Product/Architecture Narrative
1. “Walk me through CraftFocus architecture in 2 minutes.”
- Strong answer: one-codebase cross-platform app, Supabase backend, seed economy with transactional claims, isometric room + collectible gallery, social feed.

2. “Why was Expo chosen for this product?”
- Strong answer: speed, shared UI/business logic, easier MVP staffing/cost.

3. “Why is Supabase a fit for early-stage product?”
- Strong answer: Auth/RLS/Postgres/Storage bundled, low ops, faster delivery.

### B. Data & Consistency
4. “How do you guarantee seeds are not lost/duplicated during claims?”
- Strong answer: server-authoritative RPCs perform the transaction; constraints provide idempotency and the client refreshes state after success.

5. “How do you avoid duplicate claims?”
- Strong answer: unique `(user_id, listing_id)` + client precheck + backend enforcement.

6. “How do you handle wallet race/conflicts?”
- Strong answer: server-side updates and conflict-aware create (`23505` handling).

### C. Security
7. “What does RLS protect here?”
- Strong answer: user-owned rows, claim visibility boundaries, owner-only mutations.

8. “Why not allow a client fallback to write economic state?”
- Strong answer: direct client fallbacks are intentionally removed for economic state; the client surfaces the error and retries the authoritative RPC only.

9. “Why avoid storing sensitive secrets in app bundle?”
- Strong answer: only publish anon key; service role stays server-side.

### D. UX + Gameplay
10. “Why strict focus auto-stop on visibility loss?”
- Strong answer: aligns product promise (focus), reduces exploitability, simple deterministic rule.

11. “Why separate room and collectible gallery?”
- Strong answer: preserves room placement simplicity while enabling UGC showcase.

12. “Why ASCII companion?”
- Strong answer: low cost, clear feedback loop, platform-safe animation.

### E. Scalability / Future Evolution
13. “How would you evolve to marketplace/payments later?”
- Strong answer: keep listing domain, add order/payment entities + server-side payment verification; keep claim flow isolated for easy extension.

14. “How would you move media storage off Supabase?”
- Strong answer: keep `storage.ts` abstraction and switch adapter to R2/S3 while preserving app APIs.

15. “How do you prevent schema drift from breaking RPC calls?”
- Strong answer: deploy additive migrations before the client, keep RPC contracts versioned where needed, and verify the deployed build against the configured backend.

### F. Reliability / Delivery
16. “How do you prevent schema drift from breaking web claims?”
- Strong answer: migration discipline, CI smoke tests, idempotent/sequenced `supabase db push`, explicit function versioning (`_v2`).

17. “How did you keep release risk low with many redesigns?”
- Strong answer: safe-deprecate strategy, additive migrations, focused e2e and regression checks.

### G. Resume-level “why this over alternatives”
18. “What was your biggest design trade-off?”
- Strong answer: cross-platform delivery speed versus keeping economic and social mutations fully server-authoritative.

19. “What did you intentionally not build?”
- Strong answer: full chat, payments, heavy AI generation, real-time multiplayer; explained by cost and MVP focus.

20. “If given one month, what’s your first architectural hardening?”
- Strong answer: add deployed backend contract tests and observability around RPC failures and migration state.

---

## 5) Resume Story Framing Template

Use this format in interviews:
1. Problem
- We needed a low-cost cross-platform social focus MVP with economic actions and user-generated content.

2. Constraints
- Free-tier backend, no expensive AI generation, small team velocity, web + mobile parity.

3. Architecture choice
- Expo single codebase + Supabase RLS/RPC + additive migrations.

4. Hard problem solved
- Claim reliability through additive migrations, server-authoritative RPCs, and database constraints.

5. Outcome
- End-to-end flow from focus -> seeds -> claims -> room/gallery display with social feed.

6. Next step
- Add stronger deployed contract testing and observability without weakening server authority.

---

## 6) “Why this method instead of others” quick-answer table

| Topic | Chosen method | Main reason | Alternative | Trade-off accepted |
|---|---|---|---|---|
| Cross-platform | Expo RN + Router | single codebase speed | split web/native stacks | less web-native customization |
| Backend | Supabase | low ops + RLS | custom API server | SQL/RPC operational discipline |
| Claims | Server-authoritative RPCs | atomic authorization and state changes | client fallback writes | requires coordinated migration/client releases |
| Room placement | Anchor snap | deterministic UX | free drag-drop | lower placement freedom |
| Companion | ASCII loops | tiny payload + compatibility | heavy sprite animation | lower visual detail |
| Migration strategy | Safe deprecate | low-risk rollout | destructive cleanup | legacy schema footprint |
| Offline | PWA shell only | minimal risk installability | offline write sync | online required for core actions |


---

## 7) Data Structure Choices (Why + Alternative + Trade-off)

| Area | Chosen data structure | Why chosen | Alternative(s) | Trade-off |
|---|---|---|---|---|
| Wallet balance | `user_wallets` keyed by `user_id` | O(1) balance read, simple mutation path | Event ledger only (sum at read), materialized view | Need strict write consistency and race handling |
| Official inventory | `user_inventory(user_id, item_id) -> quantity` (composite PK) | Compact quantity model, easy increment/decrement | One row per owned item instance | Less per-instance metadata flexibility |
| Room placements | `room_placements(room_id, anchor_id)` unique + `item_id` | Deterministic anchor rendering and simple collision control | Free XY coordinates + overlap engine | Lower placement freedom |
| Custom gallery placements | `custom_gallery_placements(user_id, listing_id)` + unique cell `(user_id, cell_x, cell_y)` | Guarantees one collectible one location and one item per cell | JSON blob layout per user profile | Harder to query/validate in JSON, weaker constraints |
| Claim dedup | `listing_claims` unique `(user_id, listing_id)` | DB-level idempotency | Client-side “already claimed” check only | Requires migration discipline and proper unique index maintenance |
| Author lookup in feed | In-memory `Map<userId, profile>` after batch fetch | Reduces repeated profile scans in render mapping | N+1 profile queries per card | Slightly more merge logic client-side |
| Room anchors | Constant arrays in `roomLayout.ts` with typed anchor objects | Fast deterministic UI and easy per-room-type variants | DB-driven dynamic anchors | Less runtime configurability; requires release for layout changes |
| ASCII companion frames | Constant dictionary object `species -> activity -> [frames]` | Tiny payload, cross-platform deterministic animation | Sprite sheet / video / lottie assets | Simpler visuals, less art richness |

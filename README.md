# CraftFocus

![Build](https://img.shields.io/badge/build-GitHub%20Actions-blue) ![Lighthouse](https://img.shields.io/badge/Lighthouse-reporting-blueviolet) ![Coverage](https://img.shields.io/badge/coverage-85%25%2B-brightgreen)

CraftFocus is a cozy focus-and-social craft app where protected time becomes seeds, room decorations, custom collectibles, and friend-room visits.

One Expo React Native + TypeScript codebase runs on **iOS, Android, and Web**.

[繁體中文 README](./README-zh.md)

## Local Demo Mode

The public web build opens directly with a browser-local profile. You can run
focus sessions, earn and spend seeds, decorate your room, choose animal
companions, and save your own pixel crafts for the 5×5 gallery. Friend requests,
public discovery, room visits, shared publishing, exchanges, likes, and comments
require Supabase Mode.

IndexedDB saves your profile, focus history, wallet, inventory, room, companion
unlocks, gallery, crafts, and image blobs in the current browser. Progress is
specific to the browser profile and site origin. Clearing site data may erase
it, and private browsing may discard it when you close the browser. In Profile,
export a JSON backup to keep a copy. Importing a backup replaces your current
demo progress after confirmation. The reset action clears this demo's progress.

![CraftFocus How It Works](./assets/images/how-it-works.svg)

## For Players

CraftFocus is built around a simple loop:

1. Start a focus session.
2. Stay in the focus view until the timer ends.
3. Earn seeds.
4. Claim official room items or player-made pixel crafts.
5. Decorate your room and collectible gallery.
6. Visit friends and interact with their crafts.

In Supabase Mode, the login screen includes a lightweight animated preview of this loop.

## What You Can Do

- Run `25 / 45 / 60` minute focus sessions and earn seeds.
- Auto-stop focus if the user leaves the focus screen, browser tab, or app foreground.
- Claim official inventory items with seeds.
- Upload custom craft listings with generated pixel previews.
- Claim custom craft listings and place them in a 5x5 collectible gallery.
- Decorate a 2.5D room using predefined placement anchors.
- Switch room themes between `Bedroom` and `Gym`.
- Like, comment, add friends, and visit public friend rooms.
- Unlock animal companions and choose the active companion from Profile.
- Track official and custom claim history in **My Claims**.

## Quick Tour

### Ambient sound

Use the **Sound** control to play white noise, brown noise, or lo-fi music while
browsing. Playback starts only after pressing Play and continues between screens.
Switching tabs or apps pauses sound; press Play to resume when you return.
The app remembers the selected sound and volume, but new visits start silent.
Audio loads on demand and is independent of focus timers and rewards.

The included recordings are self-hosted. See [Audio credits](docs/AUDIO_CREDITS.md)
for sources, licenses, and attribution. Offline audio downloads are not included.

| Login | Home |
|---|---|
| ![Login](./docs/e2e/01-login.png) | ![Home](./docs/e2e/02-home.png) |

| Focus Complete | Room |
|---|---|
| ![Focus Complete](./docs/e2e/03-focus-complete.png) | ![Room](./docs/e2e/04-room.png) |

| Friends | My Claims |
|---|---|
| ![Friends](./docs/e2e/06-friends.png) | ![My Claims](./docs/e2e/07-exchanges.png) |

## Product Scope

Included:

- Supabase email/password auth
- Supabase Postgres, RLS, RPC, and Storage
- Seed wallet economy
- Focus timer and rewards
- Official inventory exchange
- Custom craft listing and claim flow
- Pixel preview abstraction and palette/grid fallback renderer
- Room placement and collectible gallery
- PWA installability for web users
- i18n for English and Traditional Chinese

Intentionally excluded from MVP:

- Real-money marketplace
- Stripe/payments
- Full chat
- Realtime multiplayer
- Video uploads
- Expensive AI image generation
- Offline Supabase data sync

## Current Gameplay Rules

- Completed `25` minute focus session: `25` seeds.
- Completed `45` minute focus session: `50` seeds.
- Completed `60` minute focus session: `75` seeds.
- Manual stop or visibility auto-stop after at least one minute: `5` seeds; shorter sessions earn `0`.
- Focus sessions auto-stop immediately when the focus view is left.
- Creating custom craft listings does **not** cost seeds.
- Custom craft publishing is limited to `10` new listings per user per day.
- Custom craft title limit: `20` characters.
- Custom craft description limit: `60` characters.
- Custom craft seed cost range: `1-100`.
- Comment length limit: `240` characters.
- Each account can publish at most `100` comments per UTC hour.

## V2 Canonical Model

CraftFocus V2 uses these canonical gameplay tables:

- `profiles`
- `user_wallets`
- `focus_sessions`
- `animal_catalog`
- `user_animals`
- `item_catalog`
- `user_inventory`
- `rooms`
- `room_placements`
- `craft_posts`
- `listing_claims`
- `custom_collectibles`
- `custom_gallery_placements`
- `likes`
- `comments`
- `friendships`

Legacy tables such as `user_items`, `room_items`, and `exchange_requests` are retained for safe backward compatibility but no longer drive the main V2 UI flows.

## Architecture

- **Frontend:** Expo React Native, TypeScript, Expo Router, React Native Web.
- **State:** Lightweight hooks and context backed by IndexedDB in Local Demo Mode and Supabase in Supabase Mode.
- **Backend:** Supabase Auth, Postgres, Storage, RLS, and RPC.
- **Web hosting:** GitHub Pages static export under `/craftfocus`.
- **PWA:** Static shell caching only; no offline write sync.
- **Images:** Supabase Storage for uploaded craft images; local/browser pixel conversion where supported; palette/grid fallback renderer for custom pixel display.

### Supabase player flow

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant App as CraftFocus app
    participant Auth as Supabase Auth
    participant API as Supabase API / RLS
    participant DB as Postgres + RPC
    participant Storage as Supabase Storage

    Player->>App: Sign up or log in
    App->>Auth: Email/password request
    Auth-->>App: Session and user ID
    App->>API: Load profile, wallet, room, and inventory
    API->>DB: Read rows allowed for this user
    DB-->>API: Current player state
    API-->>App: Render home, focus, and room

    Player->>App: Complete a focus session
    App->>API: Finalize focus session
    API->>DB: Reward RPC validates session and credits seeds
    DB-->>API: Updated wallet and session
    API-->>App: Show earned seeds

    Player->>App: Publish or claim a craft
    opt Publishing an image
        App->>Storage: Upload owner-scoped image
        Storage-->>App: Public image URL
    end
    App->>API: Create listing or claim item
    API->>DB: RLS-protected write or claim RPC
    DB-->>API: Updated listing, inventory, or gallery
    API-->>App: Refresh crafts and room
```

More detail:

- [Architecture Deep Dive (English)](./docs/ARCHITECTURE_DEEP_DIVE_EN.md)
- [架構深度解析（繁體中文）](./docs/ARCHITECTURE_DEEP_DIVE_ZH-TW.md)
- [API Design Review](./docs/API_DESIGN_REVIEW.md)
- [Acceptance Review Summary (Traditional Chinese)](./docs/ACCEPTANCE_REVIEW_SUMMARY_ZH-TW.md)
- [E2E Test Report](./docs/E2E_REPORT.md)

## Quick Start

### 1) Install

```bash
npm install
```

### 2) Start the web demo

Set the mode in `.env.local`, then run `npx expo start --web`.

```dotenv
EXPO_PUBLIC_DATA_MODE=local
```

The browser needs IndexedDB access. Native iOS and Android continue to use the
Supabase path.
When switching modes in development, stop Expo and run `npx expo start --web --clear`
to rebuild the bundle with the new setting.

### 3) Run with Supabase

For a configured Supabase project, set these values in `.env.local` and restart
Expo:

```bash
EXPO_PUBLIC_DATA_MODE=supabase
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Only use the public anon key in frontend code. Never commit service-role keys.

```bash
npx expo start
npx expo start --web
npx expo start --ios
npx expo start --android
```

## Supabase Setup

### Apply migrations

```bash
supabase db push
```

If Supabase reports local migrations that should be inserted before the remote latest migration, review the migration history and run:

```bash
supabase db push --include-all
```

Only do this when those migration files are expected for the linked project.

### Seed official items

Use the Supabase SQL Editor or CLI query to run:

```sql
-- paste the contents of supabase/seed_item_catalog.sql
```

### Optional demo/showcase seeds

Use only for development/demo projects:

```sql
-- edit demo_user_id inside supabase/seed_v2_showcase.sql first
-- then run the file contents in Supabase SQL Editor
```

### Required Auth Settings

In Supabase Dashboard:

- Enable Email/Password provider.
- Keep **Confirm email** disabled while using Supabase's built-in test mailer. Re-enable it only after configuring production SMTP.
- Add local redirect URL, for example `http://localhost:8081` or your Expo dev URL.
- Add production site URL: `https://<github-username>.github.io/craftfocus/`.
- Add production redirect URL: `https://<github-username>.github.io/craftfocus/`.

## Storage Policy

Current default for social feed images:

- Bucket: `craft-images`.
- Read: public, so feed/profile images can render without signed URLs.
- Write/update/delete: authenticated owner prefix only (`<auth.uid()>/...`).
- Upload constraints: max `10MB`, MIME allowlist (`jpeg/png/webp`), signature validation.

## Testing

### Unit and Coverage

```bash
npm test
npm run test:coverage
```

### Web E2E

```bash
npm run e2e:build
npm run test:e2e
```

Credential-gated E2E specs skip automatically when credentials are not provided.
Set `EXPO_PUBLIC_DATA_MODE=local` in the shell to select the local browser suite
and export a credential-free build.

To run authenticated E2E against a deployed app:

```bash
E2E_BASE_URL=https://<github-username>.github.io/craftfocus \
E2E_EMAIL=you@example.com \
E2E_PASSWORD=your_password \
npm run test:e2e
```

### Lighthouse

```bash
npm run lighthouse:web
```

The Lighthouse workflow is useful for checking performance, accessibility, best-practices, and SEO on the static web export.

## Deployment

Web deployment uses GitHub Pages via GitHub Actions.

Expected public URL:

```text
https://<github-username>.github.io/craftfocus/
```

The Pages workflow sets `EXPO_PUBLIC_DATA_MODE=local` for its browser checks and
static export. It publishes `dist/` under `/craftfocus` and requires no Supabase
secrets. It still runs TypeScript, unit tests, browser tests, and migration,
regression, and concurrency checks against a disposable Postgres service.
To preview the same export, set the mode in your shell, run
`npm run verify:deployment-env`, then run `npm run e2e:serve` and open
`http://127.0.0.1:4173/craftfocus/`.

To publish a Supabase build again, follow the online deployment checklist in the
[Supabase deployment recovery runbook](./docs/SUPABASE_DEPLOYMENT_RECOVERY.md).

### Daily database health check

Scheduled database checks are opt-in. To enable them for an active Supabase
project, configure the two Supabase repository secrets and set the Actions
repository variable `SUPABASE_HEALTH_ENABLED` to `true`. The schedule is
**09:17 Asia/Taipei** (01:17 UTC). A manual run from **Actions → Daily Supabase
Database Health → Run workflow** performs the same three read-only catalog
checks on demand.

## PWA Support

CraftFocus web is installable as a secondary channel:

- `manifest.webmanifest` provides install metadata.
- `service-worker.js` caches the static shell and assets.
- Browser-native install prompts are used; there is no custom install modal.

Offline behavior:

- Previously loaded static shell/routes can open offline.
- Local Demo Mode writes progress to IndexedDB in the browser.
- Supabase-backed actions still require network, including login, wallet updates, claims, uploads, comments, and friend actions.

Install paths:

- Chrome/Edge desktop or Android: use the browser install action.
- Safari iOS: Share -> Add to Home Screen.

## Privacy & Security

- Do not commit private credentials, service-role keys, personal test passwords, or Supabase `.temp` metadata.
- Use `.env` locally and GitHub Secrets in CI/deployment.
- Frontend code should only receive `EXPO_PUBLIC_*` public values.
- RLS and RPC functions enforce the important data boundaries; keep migrations reviewed.

## License

See [LICENSE](./LICENSE).

# Deploying ContactsX

## Live facts (verify before changing)

- **Host:** Egghead `192.168.1.108`, Docker container `contactsx`
  (`--restart unless-stopped --user 1000:1000`), image `contactsx:egghead<stamp>`.
  One container runs three processes via `docker/entrypoint.sh`:
  - API `node apps/api/dist/index.js` on `:3311`
  - web SSR `srvx --prod` on `127.0.0.1:3317`
  - same-origin splitter `node docker/proxy.mjs` on `:3310` (`/api/*` → API,
    everything else → web). The tunnel ingress only reaches `:3310`.
- **Data:** `/mnt/user/appdata/contactsx/data` → `/data` (SQLite
  `contactsx.db`; photos are stored as BLOBs in `contact_photos`).
- **Env:** `/mnt/user/appdata/contactsx/contactsx.env` (0600) —
  `CONTACTSX_DATA_DIR=/data`, `CONTACTSX_HOST=0.0.0.0`, `CONTACTSX_PORT=3311`,
  `CONTACTSX_PUBLIC_URL=https://contacts.xeroneon.dev`,
  `CONTACTSX_ALLOW_SIGNUP=false`, `CONTACTSX_SESSION_TTL_DAYS=30`,
  `CONTACTSX_LOG_LEVEL=info`. Optional auth rate-limit knobs:
  `CONTACTSX_RATELIMIT_LOGIN_MAX` (default 10 / 15 min / account),
  `CONTACTSX_RATELIMIT_SIGNUP_MAX` (10 / hour / IP),
  `CONTACTSX_RATELIMIT_PASSWORD_MAX` (5 / 15 min / account).
- **Routing:** `docker/proxy.mjs` sends `/api/*`, `/carddav*` and
  `/.well-known/carddav` to the API (:3311); everything else to the web SSR
  (:3317). CardDAV/CSP headers are skipped for those API paths.
- **CardDAV:** live at `https://contacts.xeroneon.dev/carddav/` (Basic auth:
  account email + password or a device token as the password). Verified through
  Cloudflare with curl: OPTIONS, `/.well-known/carddav` 301, PROPFIND root →
  principal → addressbook home → default collection (depth 1 returned 192
  `.vcf`), REPORT addressbook-query/multiget, PUT 201/204, GET, DELETE 204.
- **Calendar feed:** `GET /api/v1/feed/calendar.ics?token=feed_…` (private
  capability URL, rotate via `POST /api/v1/calendar-feed/rotate`; web Settings
  and Android Settings show/copy it). Returns yearly all-day VEVENTs with a
  one-day VALARM.
- **Trash:** delete is a soft delete (`contacts.deleted_at`, additive
  migration); trash auto-purges after 30 days at API boot. Web sidebar Trash +
  Undo toast; Android v1.1 Settings → Trash.
- **Backups (M3.1):** `~/homelab/backup/offsite_backup.sh` has a
  `contactsx-data` stage after `mailx-data`: inside the container it runs
  better-sqlite3 `.backup()` to `/data/contactsx-backup.sqlite`, tars only that
  file and streams it to restic as `contactsx-data.tar` (tag
  `contactsx-data`). `check_backup_freshness.sh` alerts if no contactsx-data
  snapshot in 48h. Restore drill (2026-12-28, snapshot `15a91600`):
  `restic dump <id> contactsx-data.tar | tar -x` → `PRAGMA integrity_check` ok,
  192 contacts / 48 photos / 2 labels / 1 user / 192 FTS rows.
- **Tunnel:** consolidated `xeroneon-apps` ingress
  `contacts.xeroneon.dev → http://192.168.1.108:3310` + proxied CNAME
  `contacts → 52b80214-ce5d-498e-b877-f74cd46c2f3d.cfargotunnel.com`; restart
  `cloudflared-xeroneon-apps` on Egghead after ingress edits.
- **Public check:** `curl -s https://contacts.xeroneon.dev/api/v1/health` →
  `{"ok":true,"data":{"name":"contactsx","version":"0.1.0","status":"ok",...}}`.
  Cloudflare blocks Python-urllib's default UA with 403 code 1010 — use curl or a
  `curl/8` User-Agent.
- **Account bootstrap (done 2026-12-28):** user `xeroneon@xeroneon.dev` (admin).
  Password is in Vaultwarden `ContactsX (contacts.xeroneon.dev)` (Agent-Shared)
  and locally in `~/.hermes/secrets/contactsx-account.json` (0600).
  `CONTACTSX_ALLOW_SIGNUP=false` is set; the first-user bootstrap still works on
  an empty database if you ever start over.
- **Web PWA + Phase 1 (2026-12-29, image `contactsx:egghead20261228-1720`):**
  `/sw.js` served by the web app with `cache-control: no-cache, no-store,
  must-revalidate` (proxy also enforces this). Service worker caches the app
  shell, hashed assets, and network-first `/api/v1/contacts*` + `/auth/me`
  responses into `contactsx-shell-v1` / `contactsx-runtime-v1`; sign-out
  clears the runtime cache. Verified in a real browser: offline reload shows
  192 contacts from cache. Web also shipped sort (`?sort=name|first|last|company`),
  bulk actions (`POST /api/v1/contacts/bulk`: delete, restore, purge,
  label_add, label_remove), and label color editing.
- **Phase 2 (2026-12-29, image `contactsx:egghead20261228-1824`):** adds
  `api_tokens` (scoped `cxs_` tokens; `GET/POST /api/v1/tokens`,
  `DELETE /api/v1/tokens/:id`; read tokens blocked from mutations, all tokens
  blocked from `/auth/*`, `/tokens` and calendar-feed management),
  `POST /api/v1/contacts/quick` (`{email?, phone?, name?}` → idempotent
  find-or-create, returns `{contact, created}`), and mapped CSV import
  (`POST /api/v1/import` with `format: csv_mapped` + `mapping` header names;
  `POST /api/v1/import/preview` counts new/merged/labelsCreated/sample). Web
  Settings has API tokens create/revoke (token shown once); Import dialog has
  Custom CSV tab with auto-detected column mapping + Preview. Live MailX write
  token `MailX` exists (`tok_842555129576934116a66213`); token value in
  `~/.hermes/secrets/mailx-contactsx.json` (0600) and MailX env. Live browser
  verified Custom CSV preview (2 rows) and API tokens list.
- **Instant contact open / cache seeding (2026-12-29, image `contactsx:egghead20261229-1010`, commit `56860e0`):**
  `GET /api/v1/contacts?details=1` now includes `details: Contact[]` full
  records alongside summaries (contract schema optional `details`). Web asks
  for `details=1`, seeds every `['contact', id]` React Query entry from
  `listQuery.data.details` (skips newer cached `updatedAt`), sets detail
  `staleTime` 60s / events 30s, and prefetches detail+events on
  pointerenter/touchstart/focus; events no longer waterfall behind detail.
  Live browser: contact row click commits detail DOM in 11–16 ms with zero
  `/contacts/:id` calls; list response 185,292 B decoded / 22,585 B gzip;
  detail endpoint stays ~100–143 ms. Android v1.8.0 `listContacts` asks for
  `details=1`, seeds/persists up to 500 full details for all contacts offline
  (list snapshot strips details), `openContact` paints cached detail then
  refreshes silently with a request-id guard, and activity events are cached
  in memory. API tests cover `?details=1`; Android JVM tests 15/15. Docs:
  `docs/CACHE.md`. QA session cleanup keeps DB 192 contacts / 1 user.

- **Web Paper Signal parity (2026-12-29, web image `contactsx:egghead20261229-0722`, commits `9fdf456` + web paper commit):**
  Replaced `apps/web/src/styles/switchboard.css` with
  `apps/web/src/styles/paper-signal.css` and wired it in `__root.tsx`
  (`theme-color` `#f0efe8`, status bar `default`), manifest colours
  `#f0efe8`, SW caches `contactsx-shell-v3`/`contactsx-runtime-v3`. Web now
  matches MailX Paper Signal: paper `#f0efe8` canvas + fixed lime wedge +
  grain, transparent sidebar with ink chamfered active pill (lime edge),
  frosted paper topbar with ink underline search, Anton page heading, carbon
  ink directory slab (3px lime top rule, cut top-right) with selected row
  flipping to paper/ink/lime offset shadow, paper reader detail sheet with
  punched-hole gutter + lime label chips, frosted glass 22px modals (blur
  22px, opaque-enough paper gradient so dark slab doesn't bleed through),
  frosted paper auth card with ink/lime primary button, select arrows fixed
  (`background-size: 5px 5px`, do not use `background` shorthand after
  images), row transitions removed so selected state is instantly legible
  for screenshots. Live checks 1440×900 + 390×844: no horizontal overflow,
  selected row `rgb(240,239,232)`/ink, modals frosted 680×810 with 22px
  radius, editor/settings selects fixed, Gemini review 9.5/10 list, 8/10
  detail, 9.5/10 editor, 9/10 settings, 9/10 auth. QA owner session cleaned.
  Screenshots `docs/screenshots/paper-signal/web-*.png`.

- **Android Paper Signal theme (MailX parity, v1.7.0, 2026-12-29, commit `9fdf456`):**
  Replaced the dark Switchboard Android palette with MailX's exact Paper
  Signal system: `Tokens.kt` paper `#F2F0E8` / sheet `#FBFAF4` / dim `#E6E3D7`
  / ink `#0A0B09` / lime `#C8FF14` / danger `#C92F1C`, lightColorScheme,
  `CtCut`/`CtCutSmall` chamfered top-right+bottom-left cuts, `MainActivity`
  light system bars, window `#FFF2F0E8`. Login rewritten to MailX auth layout
  (LogoMark + Anton `CONTACTSX`, ink `FILE BOX / AUTH` ticket with lime
  square, paper `SIGN IN / ACCESS` sheet, uppercase mono labels, ink bg + lime
  label `SIGN IN` button — fixed explicit Text color because `LocalTextStyle`
  overrides button LocalContentColor). Contact list: Anton `CONTACTS` header,
  cut-square SELECT/refresh/settings controls, ink rule, cut search field,
  lime selected rows. Detail: ink header with lime `CONTACT / CARD`, paper
  record sheet + lime hard shadow, lime record sticker/seal accents, ink
  primary Email quick action with lime text + custom Canvas mail/phone/share
  glyphs (no emoji), lime record markers and MAIL/CALL/OPEN chips. Editor:
  ink header with lime Close/Star/Save. New Paper Signal Contact Card icon in
  `generate.py` + Compose `LogoMark` + web favicons/PWA PNGs, shared icon
  family with MailX. Verified on Mac emulator: login (SIGN IN lime label 287
  lime px in button), list, detail 9/10 vision, editor lime-on-ink header,
  0 app FATALs. Release **v1.7.0** id 237: asset `contactsx-native-v1.7.0.apk`
  8,585,578 B, SHA-256
  `a40ff184357ffbef410474cbded3694e0fa09d87baa3799cc2a8475b403e7d14`,
  versionCode 10700, cert unchanged, verified anonymously. Screenshots
  `docs/screenshots/paper-signal/{login,list,detail,editor}.png`. QA user/data
  cleaned after tests.

- **Android contact view redesign (v1.6.0, 2026-12-29, commit `6a0e58e`):**
  `ContactDetailScreen` rebuilt from nested section cards into a single cream
  index card: punched-hole drawBehind edge, mint hard shadow (`matchParentSize`
  offset box), card-header record serial + star/edit/delete (share moved to
  quick actions), left-aligned hero (86dp avatar/name/role/labels), mint Email
  / Call / Share vCard buttons (primary email/phone chosen, 46dp targets),
  flat ruled `RecordSection` headings with square accent marker, `ActionRow`
  with MAIL/CALL/OPEN chips, two-column `InfoGrid` for Work and Details,
  Notes block, Activity timeline with dot/divider. Added Android
  `ContactEventDto`/`ContactEventsData` + `ApiClient.getContactEvents`
  (`GET /api/v1/contacts/:id/events`) and per-screen `LaunchedEffect` load.
  Verified on Mac emulator AVD Medium_Phone_API_35 with rich QA contact
  (2 emails/phones/address/url/relation/2 dates/notes/activity) and Claude
  vision review 9/10; 0 app FATALs. Release **v1.6.0** id 235: asset
  `contactsx-native-v1.6.0.apk` 8,586,254 B, SHA-256
  `32493ef84e08d837d77d35362b19dc732e0740150731697296a74acfe457912f`,
  versionCode 10600, cert unchanged, verified anonymously. QA user/data
  cleaned (192 contacts, 0 trash, 2 labels, 1 user, 0 events, 2 sessions).

- **Switchboard design redesign (2026-12-29, web image `contactsx:egghead20261228-2131`, commit `87e8e95`):**
  Graphic Realism design process: 3 interactive concept mockups (Switchboard /
  Index Card / Blueprint Grid) reviewed with Gemini 3 Flash + Claude Sonnet 4.5,
  refined to 9.3/9.2, then shipped. Web: `apps/web/src/styles/switchboard.css`
  (loaded after app.css), self-hosted Archivo/Anton/IBM Plex Mono, new
  tokens in `packages/ui/src/tokens.css`, new favicon/PWA PNGs, SW caches
  bumped to `contactsx-*-v2`, theme toggle removed, `initialsOf` skips
  punctuation. Android v1.5.0: fixed Switchboard palette + Archivo/Plex Mono
  fonts, new LogoMark/launcher/monochrome/status icon, Login/List/Detail/Edit/
  Settings/Trash/Merge reskinned with cream record cards, cut corners and
  monospace labels. Live web verified desktop 1440×900 + mobile 390×844
  (overflow 390, list/detail/editor/settings functional, mobile detail overlay
  fixed). Mockups: `~/.t3/scratch/contactsx-graphic-realism/`; screenshots:
  `~/.hermes/cache/scratch/contactsx-switchboard-web/`.

- **Android emulator smoke + v1.4.1 (2026-12-29):** Hermes Mac (`hermes peer
  run mac`) ran the signed APK on AVD `Medium_Phone_API_35` (540×1200). v1.4.0
  passed login/list/detail/editor fields/shared read-only/create/bulk
  select+label+trash/offline airplane-mode queue/sync with 0 crashes, and found:
  list not refreshed after create, offline list rows dead, offline save ~10–15s
  timeout hang, no feedback on uncached offline tap. Commit `c79ac55` fixed all:
  controller-scoped refresh after save/delete, persisted `OfflineDetailStore`
  (`contactsx-details.json`) cached on open/save/star/flush, `ConnectivityManager`
  check queueing immediately when offline, clear uncached-offline error. Release
  **android-v1.4.1** (id 231): `contactsx-native-v1.4.1.apk` 8,062,834 B,
  SHA-256 `1b18187bfeeea27e905b9bc94e1937c45c157dca43ee1a7bcfb9f8e53829e7ec`,
  versionCode 10401, 13 JVM tests. Retest passed 7/7: immediate list refresh
  after create/delete, cached Alpha opens offline, save transition ≈0.3s with
  `1 queued`, uncached Beta shows clear message, reconnect Refresh clears queue
  and syncs note, logcat FATAL count 0. Screenshots copied to
  `~/.hermes/cache/scratch/contactsx-emulator-v141/`. QA user/contacts/shared
  test label cleaned (192 contacts, 0 trash, 2 labels, 1 user, 0 events, 2 sessions).
- **Phase 3 (2026-12-29, image `contactsx:egghead20261228-1924`, commit `c8e154c`):**
  adds contact fields (`gender`, phonetic names, extra `dates`), `contact_events`
  audit trail (`GET /api/v1/contacts/:id/events`), shared labels (`visible:
  private|shared`; other users read shared-label contacts with `sharedBy`,
  read-only), admin user endpoints (`/api/v1/admin/users`, PATCH role/reset
  password, revoke sessions), usage counter `use_count` + `POST
  /api/v1/contacts/touch`. Web Settings has ADMIN — USERS; label edit has
  Shared checkbox; detail has ACTIVITY; editor has gender/phonetic/OTHER DATES.
  Live verified with a temporary QA user (shared read, isolation, admin 403,
  fields/dates, events, touch count) + browser smoke; QA cleaned (192 contacts,
  0 trash, 2 labels, 1 user, 1 token, 0 events, sessions browser + Pixel).
  MailX commit `efb6327` (image `mailx:egghead20261228-1926`) uses usage counts
  and `POST /api/v1/contacts/used`; live check incremented useCount to 2 and
  MailX autocomplete count to 2.
- **Android v1.4.0 (2026-12-29):** release `android-v1.4.0` (id 228), asset
  `contactsx-native-v1.4.0.apk` 8,062,802 B, SHA-256
  `56555791634ecbb46135e4c0a83ebe716b7b367c9478e7953cfcfbd385c0f933`,
  versionCode 10400, 13 JVM tests. Adds fields/dates editing, shared read-only
  contacts, bulk select/label/delete, offline edit queue with top-bar queued
  count.
- **Android v1.3.0 (2026-12-29):** release `android-v1.3.0` (id 227), asset
  `contactsx-native-v1.3.0.apk` 8,030,030 B, SHA-256
  `6dabdebe38dbb9dc747b1fd953863e17d0a37f03937eb31f2c4fb6d035c5b8a9`,
  versionCode 10300, 12 JVM tests. Settings → Import & export uses SAF
  OpenDocument/CreateDocument for vCard/Google CSV import and vCard/CSV export.
- **Android v1.2.0 (2026-12-29):** release `android-v1.2.0` (id 225), asset
  `contactsx-native-v1.2.0.apk` 8,013,646 B, SHA-256
  `f757fd4e9480883fb6e775421d3a4069ef7aedab63a61df02f67c20e894b72f3`,
  versionCode 10200, 11 JVM tests. Adds Settings sessions/revoke/change
  password, primary email/phone/address, merge duplicates, share-sheet capture,
  label rename/color.
- **Google migration (done 2026-12-28):** all 192 contacts imported from the
  Google account via People API → Google CSV, including 7 starred, 48 photos and
  the two labels that exist in Google (`ICE`, `Restored from Google - Pixel 2 XL`).

## Deploy / upgrade

```bash
~/homelab/deploys/egghead/contactsx/deploy.sh [tag]
```

Builds the image from `~/.t3/projects/contactsx` with the repo `Dockerfile`
(multi-stage node:24-bookworm, compiles better-sqlite3 inside), ships it via
`docker save | gzip | ssh … docker load`, and recreates `contactsx` with the env
file and `/data` bind. After a deploy: `docker logs --tail 30 contactsx`, verify
the public health endpoint and the served hashed JS asset.

**Env edits require recreating the container** (`docker restart` keeps the
original `--env-file` values). Re-run the deploy script after editing
`contactsx.env`, or `docker rm -f contactsx` + `docker run` with the same args.

## Self-host quick start

```bash
docker compose up -d --build
# open http://localhost:3310, create the first admin account, then set
# CONTACTSX_ALLOW_SIGNUP=false in .env and recreate.
```
